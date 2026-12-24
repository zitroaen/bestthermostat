"""Single thermostats can be excluded; their radiator stays off."""
# ruff: noqa: F811  (fixture "room" is imported from test_integration)

from __future__ import annotations

from homeassistant.core import Context, HomeAssistant, ServiceCall
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError
import pytest

from custom_components.bestthermostat.const import DOMAIN
from custom_components.bestthermostat.hub import get_hub
from custom_components.bestthermostat.room import RoomController

from .conftest import TRV_ATTRS
from .test_integration import configure_room, create_room, room, settle, temps  # noqa: F401

OPTIONS = {
    "trvs": ["climate.trv1", "climate.trv2"],
    "frost_temperature": 5.0,
    "hand_change": "until_next_slot",
    "sync_trvs": True,
}


async def test_excluded_trv_stays_at_frost_protection(
    hass: HomeAssistant, room: RoomController
) -> None:
    """Schedule, manual mode and the global override only reach the other TRV."""
    room.set_excluded("climate.trv2", True)
    await settle(hass)
    assert temps(hass) == (21.0, 5.0)
    room.set_mode("heat", 23.0)
    await settle(hass)
    assert temps(hass) == (23.0, 5.0)
    get_hub(hass).set_override(active=True, temperature=18.0, include_manual=True)
    await settle(hass)
    assert temps(hass) == (18.0, 5.0)
    get_hub(hass).set_override(active=False)
    room.set_excluded("climate.trv2", False)
    await settle(hass)
    assert temps(hass) == (23.0, 23.0)


async def test_exclusion_is_stored_without_reload(
    hass: HomeAssistant, room: RoomController
) -> None:
    """The room is not reloaded, and the exclusion survives a restart."""
    room.set_excluded("climate.trv2", True)
    await settle(hass)
    entry = hass.config_entries.async_get_entry(room.entry_id)
    assert entry is not None
    assert entry.runtime_data is room
    assert entry.options["excluded_trvs"] == ["climate.trv2"]
    await hass.config_entries.async_reload(room.entry_id)
    await settle(hass)
    assert entry.runtime_data.excluded_trvs == ["climate.trv2"]
    assert temps(hass) == (21.0, 5.0)


@pytest.mark.parametrize("sync", [True, False])
async def test_hand_change_on_excluded_trv_is_undone(
    hass: HomeAssistant, trvs: list[ServiceCall], sync: bool
) -> None:
    """Turning the excluded TRV does not change the room."""
    room = (await create_room(hass, sync_trvs=sync)).runtime_data
    room.set_mode("heat", 21.0)
    room.set_excluded("climate.trv2", True)
    await settle(hass)
    hass.states.async_set(
        "climate.trv2", "heat", {**TRV_ATTRS, "temperature": 25.0}, context=Context()
    )
    await settle(hass)
    assert temps(hass) == (21.0, 5.0)
    assert room.state.manual_temperature == 21.0
    assert room.state.trv_deviations == {}


async def test_auto_on_excluded_trv_does_not_change_the_room(
    hass: HomeAssistant, room: RoomController
) -> None:
    """The excluded TRV gets its mode back; the room stays in manual mode."""
    modes: list[ServiceCall] = []

    async def set_hvac_mode(call: ServiceCall) -> None:
        modes.append(call)

    hass.services.async_register("climate", "set_hvac_mode", set_hvac_mode)
    room.set_mode("heat", 22.0)
    room.set_excluded("climate.trv2", True)
    await settle(hass)
    hass.states.async_set("climate.trv2", "auto", {**TRV_ATTRS, "temperature": 5.0})
    await settle(hass)
    assert [c.data["hvac_mode"] for c in modes] == ["heat"]
    assert room.mode == "heat"
    assert temps(hass) == (22.0, 5.0)


async def test_excluded_trv_does_not_count_for_the_room(
    hass: HomeAssistant, room: RoomController
) -> None:
    """Temperature and heating state come from the other TRVs, if there are any."""
    hass.states.async_set(
        "climate.trv2",
        "heat",
        {**TRV_ATTRS, "temperature": 21.0, "current_temperature": 15.0, "hvac_action": "heating"},
    )
    await settle(hass)
    assert room.current_temperature == 17.0
    room.set_excluded("climate.trv2", True)
    assert room.current_temperature == 19.0
    assert room.hvac_action == "idle"
    room.set_excluded("climate.trv1", True)
    assert room.current_temperature == 17.0
    await settle(hass)
    assert temps(hass) == (5.0, 5.0)


async def test_options_flow(hass: HomeAssistant, room: RoomController) -> None:
    """The room settings show, set and clear the exclusion; removed TRVs are dropped."""
    entry = hass.config_entries.async_get_entry(room.entry_id)
    assert entry is not None
    await configure_room(hass, entry.entry_id, {**OPTIONS, "excluded_trvs": ["climate.trv2"]})
    await settle(hass)
    assert temps(hass) == (21.0, 5.0)

    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.FORM
    schema = result["data_schema"]
    assert schema is not None
    field = next(k for k in schema.schema if k == "excluded_trvs")
    assert field.description == {"suggested_value": ["climate.trv2"]}

    await configure_room(hass, entry.entry_id, OPTIONS)  # emptied
    await settle(hass)
    assert temps(hass) == (21.0, 21.0)

    await configure_room(
        hass,
        entry.entry_id,
        {**OPTIONS, "trvs": ["climate.trv1"], "excluded_trvs": ["climate.trv2"]},
    )
    await settle(hass)
    assert entry.options["excluded_trvs"] == []


async def test_websocket(
    hass: HomeAssistant,
    room: RoomController,
    hass_ws_client,  # type: ignore[no-untyped-def]
) -> None:
    """The card lists the thermostats and excludes one."""
    client = await hass_ws_client(hass)
    await client.send_json(
        {
            "id": 1,
            "type": f"{DOMAIN}/room/exclude",
            "entry_id": room.entry_id,
            "trv": "climate.trv2",
            "excluded": True,
        }
    )
    assert (await client.receive_json())["success"]
    await settle(hass)
    assert [(t["entity_id"], t["excluded"]) for t in room.as_dict()["thermostats"]] == [
        ("climate.trv1", False),
        ("climate.trv2", True),
    ]
    state = hass.states.get("climate.arbeitszimmer")
    assert state is not None
    assert state.attributes["trvs_excluded"] == ["climate.trv2"]
    with pytest.raises(HomeAssistantError):
        room.set_excluded("climate.other", True)
