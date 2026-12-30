"""One-click setup."""

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN


class RoomGlowFlow(ConfigFlow, domain=DOMAIN):
    """Nothing to fill in: the Tuya integration already has the account."""

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Create the entry."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if not self.hass.config_entries.async_loaded_entries("tuya"):
            return self.async_abort(reason="no_tuya")
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title="Room Glow", data={})
