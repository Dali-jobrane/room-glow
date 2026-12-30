"""Climate entities for Tuya infrared air conditioner remotes."""

import asyncio
import logging
import time
from typing import Any

from homeassistant.components.climate import (
    ATTR_FAN_MODE,
    ATTR_HVAC_MODE,
    ClimateEntity,
    ClimateEntityFeature,
    HVACMode,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import ATTR_TEMPERATURE, UnitOfTemperature
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.restore_state import RestoreEntity

_LOGGER = logging.getLogger(__name__)

SIGNAL = "tuya_entry_update"  # the Tuya integration announces device reports with this
MODES = [HVACMode.COOL, HVACMode.HEAT, HVACMode.AUTO, HVACMode.FAN_ONLY, HVACMode.DRY]
FANS = ["auto", "low", "medium", "high"]
GAP = 0.6  # the cloud takes one command at a time, and the hub needs a moment for each
QUIET = 10  # seconds in which reports are echoes of our own commands


def _managers(hass: HomeAssistant) -> list[Any]:
    """Return the Tuya managers that are signed in now."""
    return [
        entry.runtime_data.manager
        for entry in hass.config_entries.async_loaded_entries("tuya")
    ]


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: Any
) -> None:
    """Add one entity for each air conditioner remote."""
    for manager in _managers(hass):
        found = [
            device
            for device in list(manager.device_map.values())
            if device.category == "infrared_ac"
        ]
        if not found:
            continue
        # Reports arrive only for devices that are marked as in use.
        for device in list(manager.device_map.values()):
            if device in found or device.category == "wnykq":
                device.set_up = True
        async_add_entities([RemoteClimate(device.id, device.name) for device in found])
        try:
            await hass.async_add_executor_job(manager.refresh_mq)
        except Exception:  # noqa: BLE001 - commands work without live reports
            _LOGGER.warning("Tuya live reports could not be refreshed", exc_info=True)


class RemoteClimate(ClimateEntity, RestoreEntity):
    """An air conditioner behind an infrared remote; it cannot report back itself."""

    _attr_has_entity_name = True
    _attr_name = None
    _attr_should_poll = False
    _attr_assumed_state = True
    _attr_temperature_unit = UnitOfTemperature.CELSIUS
    _attr_target_temperature_step = 1
    _attr_min_temp = 16
    _attr_max_temp = 30
    _attr_fan_modes = FANS
    _attr_hvac_modes = [HVACMode.OFF, *MODES]
    _attr_supported_features = (
        ClimateEntityFeature.TARGET_TEMPERATURE
        | ClimateEntityFeature.FAN_MODE
        | ClimateEntityFeature.TURN_ON
        | ClimateEntityFeature.TURN_OFF
    )

    def __init__(self, device_id: str, name: str) -> None:
        """Start from a sensible guess; the last state is restored later."""
        self._id = device_id
        self._on = False
        self._mode = HVACMode.COOL
        self._attr_target_temperature = 24
        self._attr_fan_mode = "auto"
        self._attr_hvac_mode = HVACMode.OFF
        self._attr_unique_id = device_id
        self._attr_device_info = DeviceInfo(
            identifiers={("tuya", device_id)}, name=name
        )
        self._attr_extra_state_attributes = {"room_glow": True}
        self._lock = asyncio.Lock()
        self._pending_temp: int | None = None
        self._quiet_until = 0.0
        self._recheck: Any = None

    def _find(self) -> tuple[Any, Any] | None:
        for manager in _managers(self.hass):
            if device := manager.device_map.get(self._id):
                return manager, device
        return None

    @property
    def available(self) -> bool:
        """Available while the hub or the remote is online."""
        if not (found := self._find()):
            return False
        manager, device = found
        return device.online or any(
            other.online and other.category == "wnykq"
            for other in list(manager.device_map.values())
        )

    async def async_added_to_hass(self) -> None:
        """Restore, then listen for reports."""
        await super().async_added_to_hass()
        if last := await self.async_get_last_state():
            if last.state in MODES:
                self._mode = HVACMode(last.state)
                self._on = True
            elif (mode := last.attributes.get("last_mode")) in MODES:
                self._mode = HVACMode(mode)
            temp = last.attributes.get(ATTR_TEMPERATURE)
            if isinstance(temp, (int, float)) and 16 <= temp <= 30:
                self._attr_target_temperature = int(temp)
            if (fan := last.attributes.get(ATTR_FAN_MODE)) in FANS:
                self._attr_fan_mode = fan
        self._sync()
        if found := self._find():
            for other in list(found[0].device_map.values()):
                if other.id == self._id or other.category == "wnykq":
                    self.async_on_remove(
                        async_dispatcher_connect(
                            self.hass, f"{SIGNAL}_{other.id}", self._report
                        )
                    )

    @callback
    def _sync(self) -> None:
        self._attr_hvac_mode = self._mode if self._on else HVACMode.OFF
        self._attr_extra_state_attributes = {
            "room_glow": True,
            "last_mode": self._mode,
        }

    @callback
    def _report(self, *_: Any) -> None:
        """Take over what was pressed in the Tuya app."""
        found = self._find()
        if found and time.monotonic() > self._quiet_until:
            status = found[1].status or {}
            power = str(status.get("power", "")).lower()
            if power in ("1", "true"):
                self._on = True
            elif power in ("0", "false"):
                self._on = False
            mode, temp, wind = (
                self._number(status.get(key)) for key in ("mode", "temp", "wind")
            )
            if mode is not None and 0 <= mode < len(MODES):
                self._mode = MODES[mode]
            if temp is not None and 16 <= temp <= 30:
                self._attr_target_temperature = temp
            if wind is not None and 0 <= wind < len(FANS):
                self._attr_fan_mode = FANS[wind]
            self._sync()
        self.async_write_ha_state()

    @staticmethod
    def _number(value: Any) -> int | None:
        try:
            return int(value)
        except (TypeError, ValueError):
            return None

    async def _deliver(self, manager: Any, code: str, value: Any) -> None:
        """Send one command; try again when an idle connection was dropped.

        Every command names a fixed state, so sending it twice does no harm.
        """
        for wait in (0.3, 1, None):
            try:
                await self.hass.async_add_executor_job(
                    manager.send_commands, self._id, [{"code": code, "value": value}]
                )
            except OSError:  # includes the connection errors of requests
                if wait is None:
                    raise
                await asyncio.sleep(wait)
            else:
                return

    async def _send(self, *commands: tuple[str, Any]) -> None:
        """Send commands one by one, like pressing the buttons."""
        if not (found := self._find()):
            raise HomeAssistantError("The remote is no longer in your Tuya account")
        manager = found[0]
        for index, (code, value) in enumerate(commands):
            if index:
                await asyncio.sleep(GAP)
            self._quiet_until = time.monotonic() + QUIET
            try:
                await self._deliver(manager, code, value)
            except Exception as err:
                raise HomeAssistantError(
                    f"The air conditioner remote did not accept {code}: {err}"
                ) from err

        # Compare with what the hub reported once the echoes are over.
        if self._recheck:
            self._recheck()
        self._recheck = async_call_later(self.hass, QUIET + 1, self._after_quiet)

    @callback
    def _after_quiet(self, _now: Any) -> None:
        self._recheck = None
        self._report()

    async def async_will_remove_from_hass(self) -> None:
        """Stop the pending check."""
        if self._recheck:
            self._recheck()
            self._recheck = None

    async def async_turn_on(self) -> None:
        """Press power, then catch up with a temperature chosen while off."""
        async with self._lock:
            commands: list[tuple[str, Any]] = [("PowerOn", "PowerOn")]
            if self._pending_temp is not None:
                commands.append(("T", self._pending_temp))
            await self._send(*commands)
            self._pending_temp = None
            self._on = True
            self._sync()
            self.async_write_ha_state()

    async def async_turn_off(self) -> None:
        """Press power off."""
        async with self._lock:
            await self._send(("PowerOff", "PowerOff"))
            self._on = False
            self._sync()
            self.async_write_ha_state()

    async def async_set_hvac_mode(self, hvac_mode: HVACMode) -> None:
        """Choose a mode; off is its own button."""
        if hvac_mode == HVACMode.OFF:
            await self.async_turn_off()
            return
        async with self._lock:
            commands: list[tuple[str, Any]] = [("M", MODES.index(hvac_mode))]
            if not self._on:
                commands.insert(0, ("PowerOn", "PowerOn"))
            await self._send(*commands)
            self._mode = hvac_mode
            self._on = True
            self._sync()
            self.async_write_ha_state()

    async def async_set_temperature(self, **kwargs: Any) -> None:
        """Set the temperature. While off it is kept for the next start."""
        temp = int(round(kwargs[ATTR_TEMPERATURE]))
        if (mode := kwargs.get(ATTR_HVAC_MODE)) is not None:
            await self.async_set_hvac_mode(mode)
            if mode != HVACMode.OFF:
                await asyncio.sleep(GAP)
        async with self._lock:
            if self._on:
                await self._send(("T", temp))
            else:
                self._pending_temp = temp
            self._attr_target_temperature = temp
            self.async_write_ha_state()

    async def async_set_fan_mode(self, fan_mode: str) -> None:
        """Choose the fan speed. It only means something while running."""
        async with self._lock:
            if not self._on:
                raise HomeAssistantError("Turn the air conditioner on first")
            await self._send(("F", FANS.index(fan_mode)))
            self._attr_fan_mode = fan_mode
            self.async_write_ha_state()
