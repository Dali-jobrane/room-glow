"""Shows the air conditioner remotes of a Tuya infrared hub as climate entities.

It uses the account that the Tuya integration is already signed in to and stores nothing of its own.
"""

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryNotReady

PLATFORMS = [Platform.CLIMATE]


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up once Tuya is loaded."""
    if not hass.config_entries.async_loaded_entries("tuya"):
        raise ConfigEntryNotReady("The Tuya integration is not loaded yet")
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
