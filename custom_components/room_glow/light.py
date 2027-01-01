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
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.restore_state import RestoreEntity

from .const import DOMAIN, FIRST_STRIP, SIGNAL_REMOVE, SIGNAL_SPEED, SIGNAL_STRIP

QUIET_AFTER = 15 * 60  # the tablet reports every 5 minutes


def saved_strips(entry: ConfigEntry) -> dict[str, dict[str, Any]]:
    """Return the strips that were reported before, by id."""
    if "strips" in entry.data:
        return dict(entry.data["strips"])
    if entry.data.get("strip"):  # versions before 1.4 knew one strip
        return {
            FIRST_STRIP: {
                "name": entry.data.get("name", ""),
                "modes": entry.data.get("modes", []),
                "label": "RGB light",
            }
        }
    return {}


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: Any
) -> None:
    """Add a light for every strip that a tablet has reported."""
    strips = saved_strips(entry)
    lights = {
        strip_id: StripLight(strip_id, info, False) for strip_id, info in strips.items()
    }

    @callback
    def save() -> None:
        hass.config_entries.async_update_entry(
            entry, data={"strips": {key: dict(info) for key, info in strips.items()}}
        )

    def new_label(strip_id: str) -> str:
        if strip_id == FIRST_STRIP:
            return "RGB light"
        used = {info["label"] for info in strips.values()}
        number = 2
        while f"RGB {number}" in used:
            number += 1
        return f"RGB {number}"

    @callback
    def report(data: dict[str, Any]) -> None:
        status = data["status"]
        strip_id = data.get("id") or FIRST_STRIP
        if strip_id not in strips:
            if status != "ok":
                return
            strips[strip_id] = {
                "name": data.get("name", ""),
                "modes": data.get("modes", []),
                "label": new_label(strip_id),
            }
            save()
            lights[strip_id] = StripLight(strip_id, strips[strip_id], True)
            async_add_entities([lights[strip_id]])
            return
        new = {key: data[key] for key in ("name", "modes") if data.get(key)}
        if any(strips[strip_id].get(key) != value for key, value in new.items()):
            strips[strip_id].update(new)
            save()
        lights[strip_id].report(status)

    @callback
    def remove(strip_id: str) -> None:
        if strips.pop(strip_id, None) is None:
            return
        lights.pop(strip_id)
        save()
        devices = dr.async_get(hass)
        if device := devices.async_get_device(identifiers={(DOMAIN, strip_id)}):
            devices.async_remove_device(device.id)  # its light goes with it

    async_add_entities(list(lights.values()))
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_STRIP, report))
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_REMOVE, remove))


class StripLight(LightEntity, RestoreEntity):
    """The wanted look of the strip; the tablet follows it. The strip itself cannot answer."""

    _attr_has_entity_name = True
    _attr_name = None
    _attr_should_poll = False
    _attr_assumed_state = True
    _attr_color_mode = ColorMode.RGB
    _attr_supported_color_modes = {ColorMode.RGB}
    _attr_supported_features = LightEntityFeature.EFFECT

    def __init__(self, strip_id: str, info: dict[str, Any], linked: bool) -> None:
        """Start off; the last look is restored later."""
        self._seen = time.monotonic() if linked else None
        self._seq = 0
        self._id = strip_id
        self._info = info
        self._attr_unique_id = strip_id
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, strip_id)}, name=info["label"]
        )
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
        return self._info.get("modes", [])

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """The number tells the tablet about a new command; the rest survives being off."""
        return {
            "strip_id": self._id,
            "strip_seq": self._seq,
            "speed": self._speed,
            "strip_model": self._info.get("name", ""),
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
    def _set_speed(self, data: dict[str, Any]) -> None:
        """Change how fast the moving mode runs; without an id it means every strip."""
        if data.get("id", self._id) != self._id:
            return
        self._speed = data["speed"]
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
