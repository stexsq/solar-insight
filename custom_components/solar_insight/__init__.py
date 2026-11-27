"""Solar Insight: a local panel on top of existing inverter integrations."""
import asyncio
from pathlib import Path
from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.helpers import entity_registry as er
from .const import DOMAIN, VERSION, KINDS


async def async_setup_entry(hass, entry):
    data = hass.data.setdefault(DOMAIN, {"lock": asyncio.Lock(), "static": False})
    async with data["lock"]:
        if not data["static"]:
            await hass.http.async_register_static_paths([StaticPathConfig(f"/{DOMAIN}/static", str(Path(__file__).parent / "frontend"), False)])
            data["static"] = True
    await hass.config_entries.async_forward_entry_setups(entry, [Platform.SENSOR])
    config = dict(entry.options or entry.data)
    registry = er.async_get(hass)
    normalized = {kind: registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_{kind}") for kind in KINDS}
    path = f"solar-insight-{entry.entry_id.lower()}"
    try:
        await panel_custom.async_register_panel(hass, frontend_url_path=path, webcomponent_name="solar-insight-panel", sidebar_title=entry.title, sidebar_icon="mdi:solar-power-variant-outline", module_url=f"/{DOMAIN}/static/panel.js?v={VERSION}", config={"mapping": config, "normalized": normalized, "title": entry.title, "time_zone": hass.config.time_zone}, require_admin=False)
    except Exception:
        await hass.config_entries.async_unload_platforms(entry, [Platform.SENSOR])
        raise
    entry.async_on_unload(entry.add_update_listener(_reload))
    return True


async def _reload(hass, entry):
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass, entry):
    if not await hass.config_entries.async_unload_platforms(entry, [Platform.SENSOR]):
        return False
    frontend.async_remove_panel(hass, f"solar-insight-{entry.entry_id.lower()}")
    return True
