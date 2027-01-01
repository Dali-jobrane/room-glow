"""Shows the air conditioner remotes of a Tuya infrared hub as climate entities,

and the Bluetooth light strip that the Room Glow tablet app controls as a light.

It uses the account that the Tuya integration is already signed in to and stores nothing of its own.
"""

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ConfigEntryNotReady
from homeassistant.helpers.dispatcher import async_dispatcher_send

from .const import (
    DOMAIN,
    SERVICE_SPEED,
    SERVICE_STRIP,
    SIGNAL_SPEED,
    SIGNAL_STRIP,
)

PLATFORMS = [Platform.CLIMATE, Platform.LIGHT]


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up once Tuya is loaded."""
    if not hass.config_entries.async_loaded_entries("tuya"):
        raise ConfigEntryNotReady("The Tuya integration is not loaded yet")
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    @callback
    def strip_report(call: ServiceCall) -> None:
        async_dispatcher_send(hass, SIGNAL_STRIP, dict(call.data))

    @callback
    def strip_speed(call: ServiceCall) -> None:
        async_dispatcher_send(hass, SIGNAL_SPEED, call.data["speed"])

    hass.services.async_register(
        DOMAIN,
        SERVICE_STRIP,
        strip_report,
        schema=vol.Schema(
            {
                vol.Required("status"): vol.In(["ok", "lost", "none"]),
                vol.Optional("name"): vol.All(str, vol.Length(max=80)),
                vol.Optional("modes"): vol.All(
                    [vol.All(str, vol.Length(min=1, max=40))], vol.Length(max=300)
                ),
            }
        ),
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_SPEED,
        strip_speed,
        schema=vol.Schema(
            {vol.Required("speed"): vol.All(vol.Coerce(int), vol.Range(min=1, max=100))}
        ),
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload."""
    hass.services.async_remove(DOMAIN, SERVICE_STRIP)
    hass.services.async_remove(DOMAIN, SERVICE_SPEED)
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
