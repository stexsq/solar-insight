"""Pure measurement conversion. Missing data must never become zero."""
from math import isfinite


def numeric(state, units, scale):
    if not state or state.get("state") in ("unavailable", "unknown", None):
        return None
    try:
        value = float(state["state"])
    except (TypeError, ValueError):
        return None
    unit = state.get("attributes", {}).get("unit_of_measurement")
    if not isfinite(value) or unit not in units:
        return None
    return value * scale[unit]


def power(state):
    return numeric(state, ("W", "kW"), {"W": 0.001, "kW": 1})


def calculate(kind, states, config):
    def read(key):
        return power(states.get(config.get(key)))

    if kind == "solar":
        value = read("solar_power")
        return None if value is None else max(0, value)
    if kind == "grid":
        value = read("grid_power")
        return None if value is None else value * (-1 if config.get("grid_sign") == "positive_import" else 1)
    if kind == "battery":
        value = read("battery_power")
        return None if value is None else value * (-1 if config.get("battery_sign") == "positive_discharge" else 1)
    if kind == "soc":
        value = numeric(states.get(config.get("battery_soc")), ("%",), {"%": 1})
        return value if value is not None and 0 <= value <= 100 else None
    if kind == "home":
        if config.get("home_power"):
            value = read("home_power")
        else:
            ac, grid = read("inverter_power"), calculate("grid", states, config)
            value = ac - grid if ac is not None and grid is not None else None
        return None if value is None else max(0, value)
    raise ValueError(kind)


def validate_mapping(config, states):
    """Return field errors for current states without reading credentials."""
    errors = {}
    for field in ("solar_power", "grid_power"):
        if not config.get(field):
            errors[field] = "required_sensor"
    if not config.get("home_power") and not config.get("inverter_power"):
        errors["home_power"] = "home_or_inverter"
    fields = ("solar_power", "home_power", "inverter_power", "grid_power", "battery_power")
    for field in fields:
        if config.get(field) and power(states.get(config[field])) is None:
            errors[field] = "invalid_power"
    for field in ("solar_energy", "home_energy", "import_energy", "export_energy", "charge_energy", "discharge_energy"):
        if not config.get(field):
            continue
        state = states.get(config[field])
        if numeric(state, ("Wh", "kWh", "MWh"), {"Wh": .001, "kWh": 1, "MWh": 1000}) is None or state.get("attributes", {}).get("state_class") not in ("total", "total_increasing"):
            errors[field] = "invalid_energy"
    if config.get("battery_soc") and calculate("soc", states, config) is None:
        errors["battery_soc"] = "invalid_soc"
    return errors
