"""UI sensor mapping, without another Modbus connection."""
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector
from homeassistant.helpers import entity_registry as er

try:
    import probatio as vol
except ImportError:
    import voluptuous as vol

from .const import DOMAIN, POWER_FIELDS, ENERGY_FIELDS
from .calculations import validate_mapping


def schema(defaults):
    fields = {}
    for field in POWER_FIELDS + ENERGY_FIELDS + ("battery_soc",):
        key = vol.Required if field in ("solar_power", "grid_power") else vol.Optional
        kwargs = {"default": defaults[field]} if defaults.get(field) else {}
        device_class = "power" if field in POWER_FIELDS else "battery" if field == "battery_soc" else "energy"
        fields[key(field, **kwargs)] = selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", device_class=device_class))
    for field, options, default in (
        ("grid_sign", ["positive_export", "positive_import"], "positive_export"),
        ("battery_sign", ["positive_charge", "positive_discharge"], "positive_charge"),
    ):
        fields[vol.Required(field, default=defaults.get(field, default))] = selector.SelectSelector(selector.SelectSelectorConfig(options=options, translation_key=field, mode=selector.SelectSelectorMode.DROPDOWN))
    return vol.Schema(fields)


def validate(hass, config):
    errors = validate_mapping(config, {s.entity_id: s.as_dict() for s in hass.states.async_all("sensor")})
    registry = er.async_get(hass)
    for field in POWER_FIELDS + ENERGY_FIELDS + ("battery_soc",):
        if entity_id := config.get(field):
            entity = registry.async_get(entity_id)
            if entity and entity.platform == DOMAIN:
                errors[field] = "recursive_source"
    return errors


class SolarInsightFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if user_input is not None:
            self._name = user_input["name"].strip() or "Solar Insight"
            return await self.async_step_sensors()
        return self.async_show_form(step_id="user", data_schema=vol.Schema({vol.Required("name", default="Solar Insight"): str}))

    async def async_step_sensors(self, user_input=None):
        errors = {}
        if user_input is not None:
            errors = validate(self.hass, user_input)
            if not errors:
                return self.async_create_entry(title=self._name, data=user_input)
        return self.async_show_form(step_id="sensors", data_schema=schema(user_input or {}), errors=errors)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return SolarInsightOptions(config_entry)


class SolarInsightOptions(config_entries.OptionsFlow):
    def __init__(self, entry):
        self._entry = entry

    async def async_step_init(self, user_input=None):
        errors = {}
        if user_input is not None:
            errors = validate(self.hass, user_input)
            if not errors:
                return self.async_create_entry(title="", data=user_input)
        defaults = user_input if user_input is not None else (self._entry.options or self._entry.data)
        return self.async_show_form(step_id="init", data_schema=schema(defaults), errors=errors)
