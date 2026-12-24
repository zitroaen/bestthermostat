# Reference

*[Deutsch](reference.de.md) · [Back to the README](../README.md)*

Everything in detail: entities, settings, priorities, periods, global schedules, card
options and services.

## Entities

| Entity | Example | Purpose |
|---|---|---|
| `climate` | `climate.office` | Room thermostat. Current temperature = average, heating if one TRV heats |
| `select` | `select.office_schedule` | Active schedule |
| `select` | `select.office_change_on_thermostat` | Behaviour on changes made on a thermostat (configuration entity, see below) |
| `calendar` | `calendar.office_periods` | Planned periods (create, change, delete) |
| `sensor` | `sensor.office_next_change` | Next slot change (attribute `next_temperature`) |
| `binary_sensor` | `binary_sensor.office_schedule_paused` | The schedule is currently not in control (attribute `reason`) |
| `number` | `number.best_thermostat_comfort` | Global variable (one per variable) |
| `number` | `number.best_thermostat_override_temperature` | Temperature of the global override |
| `switch` | `switch.best_thermostat_global_override` | Global override on/off |
| `switch` | `switch.best_thermostat_override_also_for_manual` | The override also applies to rooms in manual mode |
| `switch` | `switch.best_thermostat_override_also_for_off` | The override also applies to rooms in off mode (frost protection) |

Entity IDs depend on the language Home Assistant used when the room was created.
Default names (schedule "Default", variables "Comfort"/"Eco") are also created in the
language of Home Assistant.

## Settings

**Room** (when creating it and later via *Configure*):

- Thermostats of the room (a thermostat can only belong to one room)
- Frost protection temperature for off mode (default 5 °C)
- Behaviour on manual changes in auto mode:
  - *Switch room to manual mode*
  - *Keep until the next slot* (default)
  - *Ignore and restore schedule*: applies to changes on a thermostat. On the room
    thermostat this setting acts like "until the next slot".

  This setting can also be switched at any time without reloading the room: with the
  `select.<room>_change_on_thermostat` entity or in the room card (row *On thermostat*:
  *Manual* / *Until next* / *Ignore*).
- Sync changes on one thermostat to the others (on/off). When off, a change on a
  thermostat stays on that thermostat only: the room target does not change and the
  other thermostats keep their value. The deviation ends with the next slot (or, if the
  room is in manual/off mode, when the room's mode, schedule or temperature is changed
  or a period starts or ends). The global override still applies to every thermostat.
  With *Switch room to manual mode* the room becomes manual at its current target and
  only the changed thermostat keeps the new value. The priority view of the room card
  lists such deviations.
- Excluded thermostats (only via *Configure* or in the card): these radiators stay off,
  see [Excluding thermostats](#excluding-thermostats)
- Hide the thermostats (on/off): hides the individual TRV entities from dashboards and
  voice assistants; the room thermostat replaces them. Entities you hid yourself are left
  untouched. They are shown again when the option is turned off, a TRV is removed from the
  room or the room is deleted.
- Calibration (only via *Configure*, second page): a fixed correction in K per
  thermostat, e.g. -1.5 if it measures 1.5 K too warm. An empty field means no
  correction.
  - If the device has a calibration entity (Zigbee2MQTT:
    `number.<device>_local_temperature_calibration`, ZHA:
    `number.<device>_local_temperature_offset`), the value is written there, limited and
    rounded to what the device accepts, and written again when the device resets it
    (e.g. after a battery change). Clearing the field does not reset the device.
  - Without one, the integration compensates: the thermostat gets the room target minus
    the offset as set-point (with -1.5 and a room target of 20 °C it gets 21.5 °C), and
    its reading counts corrected in the room temperature. A change made on the device
    is taken back into the room's scale (23 °C on that device means 21.5 °C for the
    room). The device itself keeps showing its own, uncorrected values.

**Auto on the thermostat:** switching a thermostat to *auto* directly on the device (or
in its own entity) makes the room follow its schedule again: manual/off mode, a hand
change and a running period end, as if *Auto* had been chosen in the card. The
thermostat is then put back into its previous mode, because on most thermostats *auto*
runs the device's own weekly schedule, which would work against Best Thermostat. This
works in every room, whatever the hand-change setting.

**Global** (entry "Best Thermostat" → *Configure*): add, edit and delete variables. A
variable that is still used in a schedule cannot be deleted. Variables can also be
managed in the card.

## Battery levels

The integration finds the battery entities of the thermostats automatically (a battery
sensor in % or a "battery low" binary sensor on the same device). The room card shows a
small battery indicator with the level(s) in the top right corner (red below 20 %); tap it
to see every thermostat – each entry links to the device in Home Assistant. The overview
marks rooms with a weak battery. Option `show_battery`.

## Excluding thermostats

In a room with several radiators, single ones can be switched off, e.g. while the
Christmas tree stands in front of one: row *Thermostats* in the room card, or
*Configure* on the room. An excluded thermostat

- stays at the frost protection temperature of the room, whatever schedule, mode, period
  or global override is active,
- is set back when somebody changes it by hand, without affecting the room,
- does not count for the temperature and heating state shown for the room (unless all
  thermostats are excluded or the others are unavailable).

The exclusion lasts until you switch it off; the thermostat then gets the current target
of the room. The room thermostat lists excluded ones in the attribute `trvs_excluded`.
The row is only shown for rooms with several thermostats. Option `show_thermostats`.

## Thermostats that do not follow

If a thermostat still has another set-point 10 minutes after it should have changed
(for example because it accepts commands but ignores them), it gets the set-point once
more and is then reported: the room card shows a warning line with the reported and the
wanted value (tap it to open the thermostat), the overview marks the room, the room
entity lists it in the attribute `trvs_not_following` and the log shows a warning. The
report disappears as soon as the thermostat has the right value. Unavailable thermostats
are not reported.

A thermostat whose state is `unknown` (some bridges report this when they cannot map
the HVAC mode) is still controlled and measured as long as it reports a set-point.

## Limitations

- Temperatures are in **°C**. Home Assistant systems configured for °F are not
  supported.
- Schedules run in the time zone of Home Assistant. The cards use it for "today" and the
  now marker; times are shown in the zone chosen in your user profile.

## Apple Home, Google Home (Matter / HomeKit)

Matter and HomeKit only know the thermostat modes off, heat, cool and auto (= heat/cool).
The room thermostat's `auto` (schedule) is therefore not shown there, and choosing
"Heat" would switch the room to manual mode.

Enable **"Apple Home / Matter compatible modes"** (entry "Best Thermostat" →
*Configure* → *Settings*). Room thermostats then only offer **Heat** and **Off**:

- **Heat** = follow the schedule (a room in manual mode is shown as Heat)
- **Off** = frost protection
- **Changing the temperature** is handled like a hand change (room setting, e.g. until
  the next slot)
- Manual mode stays fully available in the cards

No extra entities are created. The global override switch can be exposed as well.

## Priority of the set-point

| Priority | Layer |
|---|---|
| 1 | Global override (rooms in auto always; rooms in manual/off only if the respective switch is on) |
| 2 | Hand change "until next slot" (ends with the next slot or the period at the latest) |
| 3 | Period (on overlap the **most recently created** one wins) |
| 4 | Room: off → frost protection, manual → manual temperature, auto → slot of the active schedule |

The room card can show these layers and which one is in control (card option
`show_priorities`).

The override and periods never modify the room's own state, they are layers on top of it
(like a BACnet priority array). That is why everything is exactly as before once they end,
even across restarts.

## Periods (e.g. guest mode)

A **period** activates a schedule and/or mode for a while, e.g. "Office: schedule *Guest*
from Fri 14:00 to Sun 18:00" or "Bathroom: off, until cancelled". Afterwards the room
continues **exactly as before**.

- **Start** optional (default: now), **end** optional (default: until cancelled), or a
  **duration** instead of an end.
- Periods are stored and keep running across restarts.
- **Hand changes** during a period follow the room setting and end with the period at the
  latest. If a period sets manual/off, a temperature change adjusts the period's
  temperature.
- **Explicitly choosing a mode or schedule** on the room (card, room thermostat, select)
  ends the running period.
- A room's own schedule used by a planned period cannot be deleted (deleting a global
  schedule removes its periods, see [Global schedules](#global-schedules)).

**In the card:** "Plan period" in the room card opens a dialog: choose a schedule, manual
(with temperature) or off, a start (now or a date/time), an end (until cancelled or a
date/time) and an optional title. Active and planned periods are listed; tap one to edit
it (all settings, or end/delete it). "+N more" expands the full list.

**Several rooms at once** (e.g. guests in the guest area): "Plan period" in the overview
card opens the same dialog with a room selection. The chips at the top select all rooms
or all rooms with a Home Assistant **label** (labels of the Best Thermostat room
devices, assigned in Home Assistant under *Settings → Devices*). Such a period exists in
every selected room with the same ID; it can use any global schedule, also one that is
not offered in a room. Editing or deleting it in a room card asks whether it applies to
**all rooms** of the group or **only here**; "End" in the period list of a room card
ends it only in that room.

**Calendar:** every room has a `calendar.<room>_periods` entity. It shows all periods and
lets you create, change and delete them. The event title defines what happens: a schedule
name ("Guest"), "Off", "Auto" or a temperature ("Manual 22"). German titles ("Aus",
"Manuell 22") work as well. Recurring events are not supported.

**Services** (also for AI agents, e.g. through an MCP server):

```yaml
# Guest mode now, until cancelled
action: bestthermostat.add_period
data:
  entity_id: climate.office
  schedule: Guest
response_variable: result   # result.periods[0].id to end it later

# Guest mode from Friday 14:00 to Sunday 18:00
action: bestthermostat.add_period
data:
  entity_id: climate.office
  schedule: Guest
  start: "2026-11-13 14:00:00"
  end: "2026-11-15 18:00:00"

# Bathroom at 23 °C for 3 hours
action: bestthermostat.add_period
data:
  entity_id: climate.bathroom
  temperature: 23
  duration: {hours: 3}

# End a period (without period_id: all periods of the room)
action: bestthermostat.cancel_period
data:
  entity_id: climate.office
  period_id: 1a2b3c4d5e6f

# Guests in all rooms with the label "Guest area" (one period, same ID in every room)
action: bestthermostat.add_period
target:
  label_id: guest_area
data:
  schedule: Guest
  start: "2026-11-13 14:00:00"
  end: "2026-11-15 18:00:00"
```

`bestthermostat.get_schedule` also returns `period` (active) and `periods` (all planned)
for each room.

## Global schedules

Rooms that heat the same way share one **global schedule** instead of each keeping its
own copy. A global schedule exists only once: editing it changes every room that uses it.
Rooms with special needs (e.g. bathroom, bedroom) keep their **own schedules**; they never
appear in other rooms.

- **Selection in a room:** its own schedules plus the global schedules **offered** there
  (marked with a globe). Each global schedule is offered in all rooms (also rooms added
  later) or only in selected rooms, so the room cards stay short.
- **Active means offered:** activating a global schedule in a room (card, select,
  service, "Assign") also offers it there. A room in which it is active cannot be removed
  from the selection; activate another schedule there first.
- **Periods** may use any global schedule in any room, offered there or not.
- **Names** are unique: a global schedule cannot have the name of another global schedule
  or of an own schedule of a room that offers it.
- **Make global:** in the weekly editor of a room, ⋮ → *Make global …* turns an own
  schedule into a global one. Other rooms whose own schedule has **exactly the same plan**
  (any name) are listed and preselected: they switch to the global schedule and their copy
  is removed; nothing changes for the heating. The new schedule is offered in these rooms
  or, if chosen, in all rooms.
- **Local copy:** for a global schedule the weekly editor offers *Local copy* (instead of
  *Duplicate*): a new own schedule of the room, to change it for this room only.
- **Delete:** deleting a global schedule switches every room in which it is **active** to
  **off** (frost protection) and deletes the **periods** that use it. Such a room keeps
  another available schedule as its schedule for auto; if it has none, it gets an own
  copy of the deleted schedule. The card asks for confirmation and names the rooms.
- Variables used by a global schedule cannot be deleted.

<img src="images/schedule-manager.png" alt="Schedule manager" width="360">

**Schedule manager** (overview card → *Schedules*): manages all schedules. At the top it
lists the global schedules with
today's plan, the rooms in which each is active, where it is offered and which periods
use it. Per schedule: edit the weekly plan (pencil), **Assign …** (activate it in the
chosen rooms), **Offered in …** (rooms that offer it; all rooms selected = all rooms,
also future ones), rename, delete. *New global schedule* creates one from the default
plan and opens the editor. The room selection has chips for all rooms and for each
label. Below, grouped by room, it lists the **own schedules of every room** (the active
one is marked): edit the weekly plan, **Make global …** (with the same merge of identical
schedules as in the weekly editor), rename, delete (not the active one).

## Cards

```yaml
type: custom:bestthermostat-card
entity: climate.office
compact: false        # true for small wall displays (e.g. Shelly Wall Display)
show_modes: true
show_schedules: true
show_timeline: true
show_editor: true
show_periods: true    # list active/planned periods and the "Plan period" button
show_priorities: true   # row showing which priority layer is in control (expandable)
show_hand_change: true  # row "On thermostat": Manual / Until next / Ignore
show_thermostats: true  # row "Thermostats": exclude single ones
show_battery: true      # battery indicator top right (found automatically, < 20 % in red)
```

```yaml
type: custom:bestthermostat-overview-card
title: Heating
layout: tiles          # list (tap a room to expand) or tiles (all rooms open)
show_summary: true
show_override: true
show_variables: true
show_actions: true     # buttons "Schedules" (schedule manager) and "Plan period" (several rooms)
group_by_floor: true
exclude_rooms: [climate.basement]
room:                  # applies to all rooms – same options as the room card
  show_modes: true
  show_schedules: true
  show_timeline: true
  show_periods: true
  show_priorities: true
  show_hand_change: true
  show_thermostats: true
  show_battery: true
  show_editor: true
  compact: false
```

**Room card:** icon, name and status at the top; current temperature large with the
target next to it (−/+ or **swipe horizontally** on the target; below it the variable and
source in effect, e.g. "Comfort · Schedule"); mode and schedule selectors; a thin
timeline for today with a small pencil that opens the weekly editor; below that calm rows
– periods, priority – that expand when tapped, and the row *On thermostat* with a small
switch for how a change made on a thermostat is handled. Tapping the room icon or the
current temperature opens Home Assistant's dialog of the room thermostat (history,
details). On a narrow card (e.g. two cards side by side on a tablet) −/+ move below the
current temperature and the switch gets its own line.

**Overview card:** a summary ("2 of 5 rooms heating · Ø 19.4 °C"), the global override
as a single switch (tap the temperature to open a slider with a temperature-coloured
track, −/+ and quick picks for your variables), the variables as one line (tap to
edit) and all rooms – collected automatically. Everything the room card can show is
available for the rooms of the overview; the `room` options apply to all rooms.
`layout: list` shows calm rows and expands a room on tap, `layout: tiles` shows every
room as a tile in as many columns as fit – ideal as the main view.

**Floors:** rooms are grouped by the floors configured in Home Assistant, ordered by the
floor level. Tap a floor header to collapse it (remembered per device). If several rooms
of a floor share the next change, it is shown once in the floor header. Swipe horizontally on a
room's temperature (or on the override temperature) to change it. Rooms use the
icon of their Home Assistant area; the target is only shown when it differs from the
current temperature by 0.5° or more. The area of the Best Thermostat room device is used; if it has none, the
area of its thermostats. New room devices get that area suggested automatically. Rooms
without a floor are listed under "Other".

Both cards have a visual editor. The weekly editor opens via the pencil next to the
timeline (or in the header when the timeline is hidden):

- Switch between schedules at the top (the one in effect has a green dot, global
  schedules a globe, "+" adds an own schedule); a schedule that is not active can be
  activated right there
- Tap a block to edit it in a sheet: start/end with −/+ (15-minute grid), fixed
  temperature or a variable, split, copy the day (Mon–Fri / weekend / all), delete
- Drag the borders to move them (the time is shown while dragging)
- The legend explains the colours; "Edit" opens the variables
- ⋮ menu: rename, duplicate (*Local copy* for a global schedule), **make global**,
  **copy to other rooms** (an existing own schedule with the same name is replaced,
  otherwise it is created), manage variables, delete schedule. Renaming, saving and
  deleting a global schedule apply to all rooms.
- Changes are only applied with **Save** – the bar appears as soon as something changed

## Services

Services that act on rooms take a **target**: room thermostats (`entity_id`) and/or
areas, floors, devices and labels (`area_id`, `floor_id`, `device_id`, `label_id`). All
Best Thermostat rooms found through them are used. `add_period` for several rooms creates
one period with the same ID in each of them, so `update_period` and `cancel_period` with
that ID and the same target act on all of them. A schedule `name` may be an own schedule
of the room or a global schedule.

| Service | Purpose |
|---|---|
| `bestthermostat.set_active_schedule` | Activate a schedule (`entity_id`, `schedule`: name or ID) |
| `bestthermostat.set_mode` | `auto` / `heat` / `off`, optional `temperature` |
| `bestthermostat.get_schedule` | Returns state and weekly plans as response data |
| `bestthermostat.set_schedule` | Set a weekly plan as JSON (creates the schedule if needed) |
| `bestthermostat.set_variable` | Change a variable (`variable`: ID or name, `value`, `name`) |
| `bestthermostat.add_period` | Plan a period: `schedule` and/or `mode`/`temperature`, optional `start`, `end` or `duration`, `summary`. Returns the ID |
| `bestthermostat.update_period` | Change a period in place (`period_id`; only given fields change, `open_end` removes the end). ID and priority are kept |
| `bestthermostat.cancel_period` | End/delete a period (`period_id`; without ID: all periods of the room) |
| `bestthermostat.set_global_override` | `active`, `temperature`, `variable`, `include_manual`, `include_off` (`all_modes` sets both) |

Weekly plan format:

```json
{
  "mon": [
    {"start": "00:00", "variable": "eco"},
    {"start": "06:00", "variable": "comfort"},
    {"start": "22:00", "temperature": 17.5}
  ],
  "tue": [...], "wed": [...], "thu": [...], "fri": [...], "sat": [...], "sun": [...]
}
```

Every day needs a slot starting at `00:00`. A slot is valid until the next slot starts,
also across midnight. Times must be on the 15-minute grid, temperatures in 0.5 °C steps
between 4 and 35 °C (this range applies to every temperature you configure; what is
sent to a thermostat is additionally limited to its own min/max).

