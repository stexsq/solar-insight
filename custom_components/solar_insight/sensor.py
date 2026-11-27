"""Calculated local sensors. No polling, networking, or control services."""
from homeassistant.components.sensor import SensorEntity, SensorDeviceClass, SensorStateClass
from homeassistant.core import callback
from homeassistant.helpers.event import async_track_state_change_event
from .const import DOMAIN, KINDS, POWER_FIELDS
from .calculations import calculate


async def async_setup_entry(hass, entry, async_add_entities):
    config = dict(entry.options or entry.data)
    kinds = ["solar", "home", "grid"]
    if config.get("battery_power"):
        kinds.append("battery")
    if config.get("battery_soc"):
        kinds.append("soc")
    async_add_entities(SolarInsightSensor(entry, config, kind) for kind in kinds)


class SolarInsightSensor(SensorEntity):
    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, entry, config, kind):
        self.config, self.kind = config, kind
        self._attr_unique_id = f"{entry.entry_id}_{kind}"
        self._attr_translation_key = kind
        self._attr_device_class = SensorDeviceClass.BATTERY if kind == "soc" else SensorDeviceClass.POWER
        self._attr_native_unit_of_measurement = "%" if kind == "soc" else "kW"
        self._attr_suggested_display_precision = 0 if kind == "soc" else 2
        self._attr_device_info = {"identifiers": {(DOMAIN, entry.entry_id)}, "name": entry.title, "manufacturer": "Solar Insight", "model": "Local analytics"}

    @callback
    def _update(self, _event=None):
        ids = {self.config[k] for k in POWER_FIELDS + ("battery_soc",) if self.config.get(k)}
        states = {entity_id: state.as_dict() for entity_id in ids if (state := self.hass.states.get(entity_id))}
        value = calculate(self.kind, states, self.config)
        self._attr_available = value is not None
        self._attr_native_value = value
        if self.hass and self.entity_id:
            self.async_write_ha_state()

    async def async_added_to_hass(self):
        ids = [self.config[k] for k in POWER_FIELDS + ("battery_soc",) if self.config.get(k)]
        self.async_on_remove(async_track_state_change_event(self.hass, ids, self._update))
        self._update()
