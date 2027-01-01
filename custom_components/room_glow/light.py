"""A Bluetooth light strip that the Room Glow tablet app controls on behalf of Home Assistant."""

from datetime import datetime, timedelta
import time
from typing import Any

from homeassistant.components.light import (
    ATTR_BRIGHTNESS,
    ATTR_EFFECT,
    ATTR_RGB_COLOR,
    ColorMode,
    LightEntity,
    LightEntityFeature,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.restore_state import RestoreEntity

from .const import DOMAIN, SIGNAL_SPEED, SIGNAL_STRIP

QUIET_AFTER = 15 * 60  # the tablet reports every 5 minutes


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: Any
) -> None:
    """Add the light once a tablet has said that it has a strip."""
    light: StripLight | None = None

    @callback
    def report(data: dict[str, Any]) -> None:
        nonlocal light
        status = data["status"]
        if status == "ok" and (modes := data.get("modes")):
            keep = {"strip": True, "modes": modes, "name": data.get("name", "")}
            if any(entry.data.get(key) != value for key, value in keep.items()):
                hass.config_entries.async_update_entry(
                    entry, data={**entry.data, **keep}
                )
        if light is None:
            if status != "ok":
                return
            light = StripLight(True, entry)
            async_add_entities([light])
            if not entry.data.get("strip"):
                hass.config_entries.async_update_entry(
                    entry, data={**entry.data, "strip": True}
                )
            return
        light.report(status)

    if entry.data.get("strip"):
        light = StripLight(False, entry)
        async_add_entities([light])
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_STRIP, report))


class StripLight(LightEntity, RestoreEntity):
    """The wanted look of the strip; the tablet follows it. The strip itself cannot answer."""

    _attr_has_entity_name = True
    _attr_name = None
    _attr_should_poll = False
    _attr_assumed_state = True
    _attr_unique_id = "bluetooth_strip"
    _attr_color_mode = ColorMode.RGB
    _attr_supported_color_modes = {ColorMode.RGB}
    _attr_supported_features = LightEntityFeature.EFFECT
    _attr_device_info = DeviceInfo(
        identifiers={(DOMAIN, "bluetooth_strip")}, name="RGB light"
    )

    def __init__(self, linked: bool, entry: ConfigEntry) -> None:
        """Start off; the last look is restored later."""
        self._seen = time.monotonic() if linked else None
        self._seq = 0
        self._entry = entry
        self._speed = 50
        self._attr_is_on = False
        self._attr_rgb_color = (255, 120, 60)
        self._attr_brightness = 255
        self._attr_effect = None

    @property
    def available(self) -> bool:
        """Available while the tablet keeps reporting the strip."""
        return self._seen is not None and time.monotonic() - self._seen < QUIET_AFTER

    @property
    def effect_list(self) -> list[str]:
        """Every moving mode that the model of the strip knows."""
        return self._entry.data.get("modes", [])

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """The number tells the tablet about a new command; the rest survives being off."""
        return {
            "strip_seq": self._seq,
            "speed": self._speed,
            "strip_model": self._entry.data.get("name", ""),
            "last_rgb": list(self._attr_rgb_color),
            "last_brightness": self._attr_brightness,
        }

    async def async_added_to_hass(self) -> None:
        """Restore the look and watch for a tablet that went silent."""
        await super().async_added_to_hass()
        if last := await self.async_get_last_state():
            self._attr_is_on = last.state == "on"
            rgb = last.attributes.get("last_rgb")
            if isinstance(rgb, (list, tuple)) and len(rgb) == 3:
                self._attr_rgb_color = tuple(int(x) for x in rgb)
            if isinstance(level := last.attributes.get("last_brightness"), (int, float)):
                self._attr_brightness = max(1, min(255, int(level)))
            if (effect := last.attributes.get(ATTR_EFFECT)) in self.effect_list:
                self._attr_effect = effect
            if isinstance(speed := last.attributes.get("speed"), int):
                self._speed = max(1, min(100, speed))

        @callback
        def look(_now: datetime) -> None:
            self.async_write_ha_state()

        self.async_on_remove(
            async_dispatcher_connect(self.hass, SIGNAL_SPEED, self._set_speed)
        )
        self.async_on_remove(
            async_track_time_interval(self.hass, look, timedelta(minutes=1))
        )

    @callback
    def report(self, status: str) -> None:
        """Take over what the tablet says about the connection."""
        self._seen = time.monotonic() if status == "ok" else None
        self.async_write_ha_state()

    @callback
    def _set_speed(self, speed: int) -> None:
        """Change how fast the moving mode runs."""
        self._speed = speed
        self._changed()

    @callback
    def _changed(self) -> None:
        # Time based, so the number also differs after a restart.
        self._seq = max(self._seq + 1, int(time.time() * 1000))
        self.async_write_ha_state()

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn on, with an optional color, brightness or effect."""
        self._attr_is_on = True
        if ATTR_RGB_COLOR in kwargs:
            self._attr_rgb_color = kwargs[ATTR_RGB_COLOR]
            self._attr_effect = None
        if ATTR_BRIGHTNESS in kwargs:
            self._attr_brightness = max(1, kwargs[ATTR_BRIGHTNESS])
        if ATTR_EFFECT in kwargs:
            effect = kwargs[ATTR_EFFECT]
            self._attr_effect = effect if effect in self.effect_list else None
        self._changed()

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn off."""
        self._attr_is_on = False
        self._changed()
