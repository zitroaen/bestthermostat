import type { HomeAssistant, Limits, SlotData, Snapshot, VariableData, WeekData } from "./api";
import { DAYS } from "./api";

export const GRID = 15;
export const DAY_MIN = 24 * 60;

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function toHHMM(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function snap(min: number): number {
  return Math.round(min / GRID) * GRID;
}

export function resolveSlot(slot: SlotData, vars: VariableData[]): number | undefined {
  if (slot.variable !== undefined) return vars.find((v) => v.id === slot.variable)?.value;
  return slot.temperature;
}

export function slotLabel(slot: SlotData, vars: VariableData[]): string {
  if (slot.variable !== undefined) {
    const v = vars.find((x) => x.id === slot.variable);
    return v ? v.name : slot.variable;
  }
  return fmtTemp(slot.temperature);
}

export function fmtTemp(t: number | null | undefined, unit = true): string {
  if (t === null || t === undefined || Number.isNaN(t)) return "–";
  const s = (Math.round(t * 2) / 2).toLocaleString(undefined, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return unit ? `${s} °C` : s;
}

const STOPS: [number, [number, number, number]][] = [
  [12, [90, 140, 220]],
  [16, [120, 180, 235]],
  [18, [150, 210, 200]],
  [19.5, [250, 215, 110]],
  [21, [255, 175, 85]],
  [23, [250, 125, 70]],
  [26, [225, 75, 60]],
];

/** Colour scale from cold (blue) over warm (amber) to hot (red). */
export function tempColor(t: number | undefined): string {
  if (t === undefined) return "var(--disabled-color, #9e9e9e)";
  if (t <= STOPS[0][0]) return `rgb(${STOPS[0][1].join(",")})`;
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    if (t <= t1) {
      const [t0, c0] = STOPS[i - 1];
      const r = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * r)).join(",")})`;
    }
  }
  return `rgb(${STOPS[STOPS.length - 1][1].join(",")})`;
}

export function cloneWeek(week: WeekData): WeekData {
  return JSON.parse(JSON.stringify(week));
}

export function weekEqual(a: WeekData, b: WeekData): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function segments(day: SlotData[]): { start: number; end: number; slot: SlotData }[] {
  return day.map((slot, i) => ({
    start: toMin(slot.start),
    end: i + 1 < day.length ? toMin(day[i + 1].start) : DAY_MIN,
    slot,
  }));
}

/** Wall-clock parts of ``date`` in ``timeZone`` (undefined = browser zone). */
function zoned(date: Date, timeZone?: string): { day: number; minutes: number; ymd: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  return {
    day,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    ymd: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

/** Schedules run in Home Assistant's time zone, whatever zone the browser is in. */
function scheduleZone(hass?: HomeAssistant): string | undefined {
  return hass?.config?.time_zone || undefined;
}

/** Zone for displaying times: the user's profile setting (browser or server zone). */
function displayZone(hass?: HomeAssistant): string | undefined {
  return hass?.locale?.time_zone === "server" ? scheduleZone(hass) : undefined;
}

/** Minutes since midnight in the schedule's time zone. */
export function nowMinutes(hass?: HomeAssistant): number {
  return zoned(new Date(), scheduleZone(hass)).minutes;
}

/** Day key (mon..sun) of today in the schedule's time zone. */
export function todayKey(hass?: HomeAssistant): string {
  return DAYS[zoned(new Date(), scheduleZone(hass)).day];
}

/** "14:30" today, "Fri 14:30" within a week, otherwise with the date. */
export function fmtTime(iso: string | null, hass: HomeAssistant): string {
  if (!iso) return "";
  const d = new Date(iso);
  const lang = hass.locale?.language || hass.language;
  const timeZone = displayZone(hass);
  const time = d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", timeZone });
  if (zoned(d, timeZone).ymd === zoned(new Date(), timeZone).ymd) return time;
  const days = (d.getTime() - Date.now()) / 86_400_000;
  if (days > -1 && days < 6) {
    return `${d.toLocaleDateString(lang, { weekday: "short", timeZone })} ${time}`;
  }
  return `${d.toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "short", timeZone })} ${time}`;
}

const STRINGS = {
  de: {
    auto: "Auto",
    heat: "Manuell",
    off: "Aus",
    schedule: "Zeitplan",
    schedules: "Zeitpläne",
    edit: "Wochenplan bearbeiten",
    schedule_paused: "pausiert",
    period: "Zeitraum",
    period_until: "bis",
    period_open: "bis auf Weiteres",
    period_planned: "Geplant",
    period_from: "ab",
    period_end: "Beenden",
    period_delete: "Löschen",
    period_plan: "Zeitraum planen",
    period_edit: "Zeitraum bearbeiten",
    period_less: "weniger anzeigen",
    period_what: "Was soll gelten?",
    period_start: "Beginn",
    period_end_label: "Ende",
    period_now: "Jetzt",
    period_at: "Zeitpunkt",
    period_title: "Titel",
    period_title_hint: "z. B. Besuch von Oma",
    period_invalid: "Bitte gültigen Beginn und ein Ende in der Zukunft nach dem Beginn wählen.",
    period_more: "weitere geplant",
    optional: "optional",
    prio_title: "Prioritäten",
    prio_short: "Priorität",
    week_plan: "Wochenplan",
    new_version: "Neue Version der Karte verfügbar.",
    reload: "Neu laden",
    then: "dann",
    copy_to_rooms: "In andere Räume kopieren",
    copy_rooms_hint: "„{name}“ wird in die gewählten Räume kopiert. Gibt es dort schon einen gleichnamigen Zeitplan, wird er ersetzt.",
    will_replace: "wird ersetzt",
    will_create: "wird neu angelegt",
    all_rooms: "Alle Räume",
    copied_to: "Kopiert nach:",
    copy_unsaved: "Es wird der gespeicherte Stand kopiert, nicht deine ungespeicherten Änderungen. Fortfahren?",
    battery: "Batterie",
    battery_low: "schwach",
    trvs: "Thermostate",
    trv_all_active: "Alle aktiv",
    trv_active: "Aktiv",
    trv_excluded: "Ausgenommen",
    trv_excluded_n: "ausgenommen",
    trv_hint: "Ausgenommene Thermostate bleiben auf Frostschutz",
    not_following: "übernimmt den Sollwert nicht",
    instead_of: "statt",
    battery_ok: "OK",
    more: "Mehr",
    not_active: "Dieser Zeitplan ist gerade nicht aktiv.",
    unsaved_short: "Ungespeicherte Änderungen",
    manage_variables: "Variablen verwalten",
    delete_schedule: "Zeitplan löschen",
    edit_short: "Bearbeiten",
    from: "Von",
    to: "Bis",
    days_long: ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
    weekend: "Wochenende",
    copy_day_short: "Tag kopieren",
    add: "Hinzufügen",
    cancel: "Abbrechen",
    ok: "OK",
    swipe_hint: "Zum Ändern waagerecht wischen",
    today: "Heute",
    period_plural: "Zeiträume",
    period_planned_n: "geplant",
    heating_summary: "heizen",
    of: "von",
    rooms_word: "Räumen",
    other_floor: "Weitere",
    open_details: "Details",
    prio_hand: "Änderung von Hand",
    prio_room: "Raum",
    prio_inactive: "aus",
    prio_none: "keine",
    until: "bis",
    next: "Nächster Wechsel",
    src_override: "Globaler Override",
    src_off: "Frostschutz",
    src_manual: "Manuell",
    src_hand: "Geändert",
    src_schedule: "Zeitplan",
    heating: "Heizt",
    idle: "Bereit",
    save: "Speichern",
    discard: "Verwerfen",
    close: "Schließen",
    new_schedule: "Neuer Zeitplan",
    rename: "Umbenennen",
    duplicate: "Duplizieren",
    delete: "Löschen",
    activate: "Aktivieren",
    active: "Aktiv",
    split: "Teilen",
    copy_day: "Tag kopieren auf …",
    copy: "Kopieren",
    workdays: "Mo–Fr",
    all_days: "Alle",
    fixed: "Fest",
    variables: "Variablen",
    add_variable: "Variable hinzufügen",
    name: "Name",
    value: "Wert",
    unsaved: "Ungespeicherte Änderungen verwerfen?",
    confirm_delete: "Zeitplan wirklich löschen?",
    tap_hint: "Abschnitt antippen zum Bearbeiten, Grenzen ziehen zum Verschieben.",
    days: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    unreachable: "Best Thermostat ist nicht erreichbar. Neuer Versuch läuft …",
    not_found: "Raum nicht gefunden. Bitte in der Kartenkonfiguration einen Best-Thermostat-Raum wählen.",
    loading: "Lade …",
    override: "Globaler Override",
    override_also: "Gilt auch für",
    override_not_applied: "Override gilt hier nicht",
    rooms: "Räume",
    variables_note: "Variablen gelten für alle Räume und werden sofort gespeichert.",
    global_schedules: "Zeitpläne",
    global_schedule: "Globaler Zeitplan",
    global_hint: "Globale Zeitpläne gibt es nur einmal. Änderungen gelten in allen Räumen, die sie nutzen.",
    global_none: "Noch keine globalen Zeitpläne. Lege einen neuen an oder mache unten einen eigenen Zeitplan eines Raums global.",
    global_new: "Neuer globaler Zeitplan",
    global_active_in: "Aktiv in",
    global_active_none: "nirgends aktiv",
    global_offered: "Auswählbar in",
    global_all_rooms: "allen Räumen",
    global_n_rooms: "{n} Räumen",
    global_no_rooms: "keinem Raum",
    global_periods_in: "In Zeiträumen von",
    visibility: "Auswählbar in …",
    visibility_hint: "Nur in diesen Räumen steht der Zeitplan zur Auswahl. Zeiträume können ihn in jedem Raum nutzen.",
    assign: "Zuweisen …",
    assign_hint: "Der Zeitplan wird in den gewählten Räumen aktiviert.",
    assign_action: "Aktivieren",
    make_global: "Global machen …",
    make_global_hint: "„{name}“ wird ein globaler Zeitplan. Räume mit gleichem Ablauf können ihn statt ihrer eigenen Kopie nutzen:",
    make_global_none: "Kein anderer Raum hat einen eigenen Zeitplan mit gleichem Ablauf.",
    make_global_all: "In allen Räumen auswählbar",
    make_global_action: "Global machen",
    local_copy: "Lokale Kopie",
    confirm_delete_global: "„{name}“ wirklich löschen?",
    confirm_delete_global_used: "„{name}“ ist aktiv in: {rooms}. Diese Räume werden ausgeschaltet (Frostschutz).",
    confirm_delete_global_periods: "Zeiträume mit diesem Zeitplan werden gelöscht.",
    deleted_switched_off: "Ausgeschaltet:",
    labels: "Labels",
    select_rooms: "Räume",
    group_scope: "Gilt für",
    group_all: "Alle {n} Räume",
    group_here: "Nur hier",
    group_rooms: "Gemeinsam geplant für",
    need_rooms: "Bitte mindestens einen Raum wählen.",
    edit_week: "Wochenplan bearbeiten",
    global_section: "Globale Zeitpläne",
    own_section: "Eigene Zeitpläne der Räume",
    own_hint: "Gelten nur im jeweiligen Raum. „Global machen“ teilt einen Plan mit anderen Räumen.",
    not_deletable_active: "Der aktive Zeitplan kann nicht gelöscht werden.",
    history: "Verlauf und Details",
    hand_label: "Am Thermostat",
    hand_label_long: "Änderung direkt am Thermostat",
    hand_manual: "Manuell",
    hand_until: "Bis Wechsel",
    hand_ignore: "Ignorieren",
    hand_manual_long: "Raum auf Manuell umschalten",
    hand_until_long: "Bis zum nächsten Zeitplan-Wechsel beibehalten",
    hand_ignore_long: "Ignorieren und Zeitplan wiederherstellen",
  },
  en: {
    auto: "Auto",
    heat: "Manual",
    off: "Off",
    schedule: "Schedule",
    schedules: "Schedules",
    edit: "Edit weekly plan",
    schedule_paused: "paused",
    period: "Period",
    period_until: "until",
    period_open: "until cancelled",
    period_planned: "Planned",
    period_from: "from",
    period_end: "End",
    period_delete: "Delete",
    period_plan: "Plan period",
    period_edit: "Edit period",
    period_less: "show less",
    period_what: "What should apply?",
    period_start: "Start",
    period_end_label: "End",
    period_now: "Now",
    period_at: "At",
    period_title: "Title",
    period_title_hint: "e.g. Grandma visiting",
    period_invalid: "Please choose a valid start and an end in the future after the start.",
    period_more: "more planned",
    optional: "optional",
    prio_title: "Priorities",
    prio_short: "Priority",
    week_plan: "Weekly plan",
    new_version: "A new version of the card is available.",
    reload: "Reload",
    then: "then",
    copy_to_rooms: "Copy to other rooms",
    copy_rooms_hint: "\"{name}\" is copied to the selected rooms. An existing schedule with the same name is replaced.",
    will_replace: "will be replaced",
    will_create: "will be created",
    all_rooms: "All rooms",
    copied_to: "Copied to:",
    copy_unsaved: "The saved version is copied, not your unsaved changes. Continue?",
    battery: "Battery",
    battery_low: "low",
    trvs: "Thermostats",
    trv_all_active: "All active",
    trv_active: "Active",
    trv_excluded: "Excluded",
    trv_excluded_n: "excluded",
    trv_hint: "Excluded thermostats stay at frost protection",
    not_following: "does not take its set-point",
    instead_of: "instead of",
    battery_ok: "OK",
    more: "More",
    not_active: "This schedule is currently not active.",
    unsaved_short: "Unsaved changes",
    manage_variables: "Manage variables",
    delete_schedule: "Delete schedule",
    edit_short: "Edit",
    from: "From",
    to: "To",
    days_long: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    weekend: "Weekend",
    copy_day_short: "Copy day",
    add: "Add",
    cancel: "Cancel",
    ok: "OK",
    swipe_hint: "Swipe horizontally to change",
    today: "Today",
    period_plural: "Periods",
    period_planned_n: "planned",
    heating_summary: "heating",
    of: "of",
    rooms_word: "rooms",
    other_floor: "Other",
    open_details: "Details",
    prio_hand: "Hand change",
    prio_room: "Room",
    prio_inactive: "off",
    prio_none: "none",
    until: "until",
    next: "Next change",
    src_override: "Global override",
    src_off: "Frost protection",
    src_manual: "Manual",
    src_hand: "Changed",
    src_schedule: "Schedule",
    heating: "Heating",
    idle: "Idle",
    save: "Save",
    discard: "Discard",
    close: "Close",
    new_schedule: "New schedule",
    rename: "Rename",
    duplicate: "Duplicate",
    delete: "Delete",
    activate: "Activate",
    active: "Active",
    split: "Split",
    copy_day: "Copy day to …",
    copy: "Copy",
    workdays: "Mon–Fri",
    all_days: "All",
    fixed: "Fixed",
    variables: "Variables",
    add_variable: "Add variable",
    name: "Name",
    value: "Value",
    unsaved: "Discard unsaved changes?",
    confirm_delete: "Really delete this schedule?",
    tap_hint: "Tap a block to edit it, drag the borders to move them.",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    unreachable: "Cannot reach Best Thermostat. Retrying …",
    not_found: "Room not found. Please select a Best Thermostat room in the card configuration.",
    loading: "Loading …",
    override: "Global override",
    override_also: "Also applies to",
    override_not_applied: "override not applied here",
    rooms: "Rooms",
    variables_note: "Variables apply to all rooms and are saved immediately.",
    global_schedules: "Schedules",
    global_schedule: "Global schedule",
    global_hint: "Global schedules exist only once. Changes apply to every room that uses them.",
    global_none: "No global schedules yet. Create one or make one of the rooms' own schedules below global.",
    global_new: "New global schedule",
    global_active_in: "Active in",
    global_active_none: "not active anywhere",
    global_offered: "Offered in",
    global_all_rooms: "all rooms",
    global_n_rooms: "{n} rooms",
    global_no_rooms: "no room",
    global_periods_in: "In periods of",
    visibility: "Offered in …",
    visibility_hint: "Only these rooms offer the schedule for selection. Periods can use it in any room.",
    assign: "Assign …",
    assign_hint: "The schedule is activated in the selected rooms.",
    assign_action: "Activate",
    make_global: "Make global …",
    make_global_hint: "\"{name}\" becomes a global schedule. Rooms with the same plan can use it instead of their own copy:",
    make_global_none: "No other room has an own schedule with the same plan.",
    make_global_all: "Offer in all rooms",
    make_global_action: "Make global",
    local_copy: "Local copy",
    confirm_delete_global: "Really delete \"{name}\"?",
    confirm_delete_global_used: "\"{name}\" is active in: {rooms}. These rooms will be switched off (frost protection).",
    confirm_delete_global_periods: "Periods using this schedule will be deleted.",
    deleted_switched_off: "Switched off:",
    labels: "Labels",
    select_rooms: "Rooms",
    group_scope: "Applies to",
    group_all: "All {n} rooms",
    group_here: "Only here",
    group_rooms: "Planned together for",
    need_rooms: "Please choose at least one room.",
    edit_week: "Edit weekly plan",
    global_section: "Global schedules",
    own_section: "Own schedules of the rooms",
    own_hint: "Apply only in their room. \"Make global\" shares a schedule with other rooms.",
    not_deletable_active: "The active schedule cannot be deleted.",
    history: "History and details",
    hand_label: "On thermostat",
    hand_label_long: "Change made on a thermostat",
    hand_manual: "Manual",
    hand_until: "Until next",
    hand_ignore: "Ignore",
    hand_manual_long: "Switch the room to manual mode",
    hand_until_long: "Keep until the next slot",
    hand_ignore_long: "Ignore and restore the schedule",
  },
};

export type Strings = typeof STRINGS.de;

export function strings(hass?: HomeAssistant): Strings {
  const lang = (hass?.locale?.language || hass?.language || "en").slice(0, 2);
  return lang === "de" ? STRINGS.de : STRINGS.en;
}

/** Register a custom element only once (the card file may be loaded twice). */
export function define(name: string, ctor: CustomElementConstructor): void {
  if (!customElements.get(name)) customElements.define(name, ctor);
}

/** Banner shown when the card in the browser is older/newer than the integration. */
export function updateBanner(backendVersion: string | undefined, cardVersion: string, t: Strings) {
  if (!backendVersion || backendVersion === cardVersion) return undefined;
  return { text: t.new_version, action: t.reload };
}

/** CSS gradient that follows the temperature colours between ``min`` and ``max``. */
export function tempGradient(min: number, max: number): string {
  const stops: string[] = [];
  for (let t = min; t <= max; t += 1) {
    stops.push(`${tempColor(t)} ${(((t - min) / (max - min)) * 100).toFixed(1)}%`);
  }
  return `linear-gradient(to right, ${stops.join(", ")})`;
}

const minuteListeners = new Set<() => void>();
let minuteTimer: number | undefined;

/** One shared timer for all cards that refresh once per minute (e.g. the now marker). */
export function onMinute(cb: () => void): () => void {
  minuteListeners.add(cb);
  if (minuteTimer === undefined) {
    minuteTimer = window.setInterval(() => minuteListeners.forEach((l) => l()), 60_000);
  }
  return () => {
    minuteListeners.delete(cb);
    if (!minuteListeners.size) {
      window.clearInterval(minuteTimer);
      minuteTimer = undefined;
    }
  };
}

/** True if a new ``hass`` object matters to the cards (they only use language and connection). */
export function hassRelevant(oldHass: HomeAssistant | undefined, hass: HomeAssistant | undefined) {
  return (
    !oldHass ||
    !hass ||
    oldHass.connection !== hass.connection ||
    oldHass.language !== hass.language ||
    oldHass.locale?.language !== hass.locale?.language
  );
}

/** Temperature limits from the backend (fallback for older backends). */
export function limitsOf(snap?: Snapshot): Limits {
  return snap?.limits ?? { min: 4, max: 35, step: 0.5 };
}

/** Round to 0.5 and clamp into [min, max]. */
export function clampTemp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value * 2) / 2));
}
