// Data model and storage for Blümchen. No DOM code here.
// Three kinds of records: lists, tasks and notes. Every record has an id and a change time u,
// deletions are kept as tombstones (id -> time), so the sync can merge two devices record by record.

export const APP_ID = 'Bluemchen';

export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const WEEKDAYS_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September',
  'Oktober', 'November', 'Dezember'];

const pad = (n, len = 2) => String(n).padStart(len, '0');
const DAY_MS = 864e5;

/** Days are "yyyy-MM-dd" keys in local time. */
export const Day = {
  key(date) { return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; },
  today() { return Day.key(new Date()); },
  parts(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  },
  /** Noon of that day (avoids daylight-saving edge cases). */
  date(key) {
    const p = Day.parts(key);
    return p ? new Date(p.y, p.m - 1, p.d, 12) : null;
  },
  isValid(key) {
    const d = Day.date(key);
    return !!d && Day.key(d) === key;
  },
  add(key, n) {
    const d = Day.date(key);
    d.setDate(d.getDate() + n);
    return Day.key(d);
  },
  /** Same day n months later; the 31st becomes the last day of a shorter month. */
  addMonths(key, n) {
    const p = Day.parts(key);
    const total = p.y * 12 + (p.m - 1) + n;
    const y = Math.floor(total / 12);
    const m = total % 12;
    const last = new Date(y, m + 1, 0, 12).getDate();
    return Day.key(new Date(y, m, Math.min(p.d, last), 12));
  },
  /** Whole days from a to b (b later = positive). */
  diff(a, b) { return Math.round((Day.date(b) - Day.date(a)) / DAY_MS); },
  /** 0 = Monday ... 6 = Sunday */
  weekday(key) { return (Day.date(key).getDay() + 6) % 7; },
  short(key) { const p = Day.parts(key); return `${pad(p.d)}.${pad(p.m)}.`; },
  german(key) { const p = Day.parts(key); return `${pad(p.d)}.${pad(p.m)}.${p.y}`; },
  long(key) {
    const p = Day.parts(key);
    return `${WEEKDAYS_LONG[Day.weekday(key)]}, ${p.d}. ${MONTHS[p.m - 1]}`;
  },
  /** "Heute", "Morgen", "Gestern", "Samstag" (this week), "Sa 20.12." or "20.12.2027". */
  label(key, today) {
    const d = Day.diff(today, key);
    if (d === 0) return 'Heute';
    if (d === 1) return 'Morgen';
    if (d === -1) return 'Gestern';
    if (d > 1 && d < 7) return WEEKDAYS_LONG[Day.weekday(key)];
    if (key.slice(0, 4) !== today.slice(0, 4)) return Day.german(key);
    return `${WEEKDAYS[Day.weekday(key)]} ${Day.short(key)}`;
  },
};

export const uuid = () => (globalThis.crypto && crypto.randomUUID
  ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  }));

// ---- Options -----------------------------------------------------------------

export const REPEATS = ['', 'day', 'week', '2week', 'month'];

/** Label for a repeat rule; with a due date it names the weekday or day of month. */
export function repeatLabel(repeat, due) {
  const wd = Day.isValid(due) ? Day.weekday(due) : -1;
  if (repeat === 'day') return 'Jeden Tag';
  if (repeat === 'week') return wd >= 0 ? `Jeden ${WEEKDAYS_LONG[wd]}` : 'Jede Woche';
  if (repeat === '2week') return wd >= 0 ? `Alle 2 Wochen (${WEEKDAYS[wd]})` : 'Alle 2 Wochen';
  if (repeat === 'month') return Day.isValid(due) ? `Jeden Monat am ${Day.parts(due).d}.` : 'Jeden Monat';
  return 'Nie';
}

/** First date after today in the rhythm of the due date (due + 1, 2, ... steps). */
export function nextDue(due, repeat, today) {
  const start = Day.isValid(due) ? due : today;
  if (!REPEATS.includes(repeat) || !repeat) return start;
  const step = (k) => {
    if (repeat === 'day') return Day.add(start, k);
    if (repeat === 'week') return Day.add(start, 7 * k);
    if (repeat === '2week') return Day.add(start, 14 * k);
    return Day.addMonths(start, k);
  };
  // Jump close to today first, so long-overdue daily tasks do not loop for years
  const per = { day: 1, week: 7, '2week': 14, month: 31 }[repeat];
  let k = Math.max(1, Math.floor(Day.diff(start, today) / per) - 1);
  let next = step(k);
  while (next <= today && k < 100000) { k += 1; next = step(k); }
  return next;
}

export const LIST_COLORS = ['#ff7eb3', '#b892ff', '#ffa26b', '#4fc79a', '#6cb8ff', '#f2bd2c', '#ff7a7a', '#e58ad6'];
export const NOTE_COLORS = ['', 'rose', 'lilac', 'peach', 'mint', 'sky', 'lemon'];
export const LIST_EMOJIS = ['🛒', '🧺', '📝', '💌', '🌸', '🌷', '🌼', '🌻', '🧹', '🍳', '🎁', '💄', '👗', '🐶', '🐱',
  '🏡', '💊', '💪', '📚', '✈️', '🎂', '💡', '🛍️', '🧁', '☕', '🎀', '💅', '🪴', '🧸', '💼'];

/** Fixed ids: two fresh devices start with the same lists, so the first sync does not double them. */
export const DEFAULT_LISTS = [
  { id: 'einkauf', name: 'Einkauf', emoji: '🛒', color: '#ff7eb3', order: 1 },
  { id: 'haushalt', name: 'Haushalt', emoji: '🧺', color: '#b892ff', order: 2 },
  { id: 'todos', name: 'To-dos', emoji: '📝', color: '#ffa26b', order: 3 },
];

export const WELCOME_NOTE = {
  id: 'willkommen',
  title: 'Willkommen bei Blümchen 🌸',
  text: 'Hier wachsen deine Gedanken. Tippe auf + für eine neue Notiz.\n\n'
    + '📌 Wichtige Notizen kannst du anpinnen, dann stehen sie oben.\n'
    + '🎨 Jede Notiz kann eine eigene Farbe haben.\n'
    + '🔁 Aufgaben wie „Wäsche waschen“ können sich jede Woche wiederholen.\n\n'
    + 'Diese Notiz darfst du einfach löschen.',
  color: 'rose',
};

// ---- Normalizing records -------------------------------------------------------

const str = (v, max) => (typeof v === 'string' ? v : '').replace(/\r\n?/g, '\n').trim().slice(0, max);
const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);
const id = (v) => (typeof v === 'string' && v && v.length <= 80 ? v : uuid());

export function makeList(o = {}) {
  return {
    id: id(o.id),
    name: str(o.name, 40) || 'Liste',
    emoji: str(o.emoji, 16) || '🌸',
    color: /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color.toLowerCase() : LIST_COLORS[0],
    order: Number.isFinite(Number(o.order)) ? Number(o.order) : 0,
    u: num(o.u),
  };
}

export function makeTask(o = {}) {
  return {
    id: id(o.id),
    list: typeof o.list === 'string' ? o.list : '',
    text: str(o.text, 2000),
    done: !!o.done,
    due: Day.isValid(o.due) ? o.due : '',
    repeat: REPEATS.includes(o.repeat) ? o.repeat : '',
    fav: !!o.fav,
    created: num(o.created),
    doneAt: num(o.doneAt),
    u: num(o.u),
  };
}

export function makeNote(o = {}) {
  return {
    id: id(o.id),
    title: str(o.title, 200),
    text: str(o.text, 20000),
    color: NOTE_COLORS.includes(o.color) ? o.color : '',
    pinned: !!o.pinned,
    created: num(o.created),
    u: num(o.u),
  };
}

/** Record as stored in JSON: id first, defaults left out. */
function compact(rec) {
  const o = {};
  for (const [k, v] of Object.entries(rec)) {
    if (v === '' || v === false || (v === 0 && k !== 'order')) continue;
    o[k] = v;
  }
  return o;
}

// ---- Sorting -------------------------------------------------------------------

const byOrder = (a, b) => (a.order - b.order) || (a.id < b.id ? -1 : 1);
const byCreated = (a, b) => (a.created - b.created) || (a.id < b.id ? -1 : 1);
const byId = (a, b) => (a.id < b.id ? -1 : 1);

// ---- File format -----------------------------------------------------------------

function stateObject(data) {
  const o = {
    app: APP_ID,
    version: 1,
    lists: [...data.lists].sort(byOrder).map(compact),
    tasks: [...data.tasks].sort(byCreated).map(compact),
    notes: [...data.notes].sort(byCreated).map(compact),
  };
  const del = Object.keys(data.deleted || {}).sort();
  if (del.length) o.deleted = Object.fromEntries(del.map((k) => [k, data.deleted[k]]));
  return o;
}

/** For localStorage (compact) and backups (pretty, with export time). */
export function encodeState(data, { pretty = false, backup = false } = {}) {
  const o = stateObject(data);
  if (backup) o.exportedAt = new Date().toISOString();
  return JSON.stringify(o, null, pretty ? 1 : 0);
}

/** For the sync file: stable order, one record per line (readable history in the repo). */
export function encodeSyncFile(data) {
  return JSON.stringify(stateObject(data)).replace(/(\[|\},)\{"id"/g, '$1\n{"id"');
}

/** Reads a backup, sync file or stored state; normalizes every record. */
export function decodeState(text) {
  const d = JSON.parse(text);
  if (!d || typeof d !== 'object' || d.app !== APP_ID || !Array.isArray(d.tasks)) throw new Error('Keine Blümchen-Datei.');
  const deleted = {};
  if (d.deleted && typeof d.deleted === 'object') {
    for (const [k, v] of Object.entries(d.deleted)) if (num(v)) deleted[k] = num(v);
  }
  const uniq = (arr, make) => {
    const seen = new Map();
    for (const r of (Array.isArray(arr) ? arr : []).filter((x) => x && typeof x === 'object').map(make)) {
      const cur = seen.get(r.id);
      if (!cur || r.u > cur.u) seen.set(r.id, r);
    }
    return [...seen.values()];
  };
  return {
    lists: uniq(d.lists, makeList),
    tasks: uniq(d.tasks, makeTask).filter((t) => t.text),
    notes: uniq(d.notes, makeNote).filter((n) => n.title || n.text),
    deleted,
  };
}

// ---- Merge -------------------------------------------------------------------------

export const TOMBSTONE_DAYS = 400;
const KINDS = ['lists', 'tasks', 'notes'];

/** Content without the change time. */
const sameRecord = (a, b) => {
  if (!a || !b) return !a && !b;
  const strip = (r) => JSON.stringify({ ...compact(r), u: 0 });
  return strip(a) === strip(b);
};

/**
 * Merges two states record by record: the newer change wins, deletions included.
 * Ties go to the remote side, so both devices end up with the same data.
 * Tombstones older than TOMBSTONE_DAYS are dropped.
 */
export function mergeSync(local, remote, now = Date.now()) {
  const side = (data) => {
    const m = new Map();
    for (const kind of KINDS) for (const rec of data[kind] || []) m.set(rec.id, { kind, rec, t: rec.u || 0 });
    for (const [rid, t] of Object.entries(data.deleted || {})) {
      const cur = m.get(rid);
      if (!cur || t > cur.t) m.set(rid, { kind: cur ? cur.kind : null, rec: null, t });
    }
    return m;
  };
  const L = side(local);
  const R = side(remote);
  const out = { lists: [], tasks: [], notes: [], deleted: {} };
  const cutoff = now - TOMBSTONE_DAYS * DAY_MS;
  let fromRemote = 0;
  for (const rid of new Set([...L.keys(), ...R.keys()])) {
    const l = L.get(rid);
    const r = R.get(rid);
    const win = !r ? l : !l ? r : (r.t >= l.t ? r : l);
    if (win === r && !sameRecord(l && l.rec, r.rec)) fromRemote += 1;
    if (win.rec) out[win.kind].push(win.rec);
    else if (win.t >= cutoff) out.deleted[rid] = win.t;
  }
  out.lists.sort(byOrder);
  out.tasks.sort(byCreated);
  out.notes.sort(byCreated);
  return { data: out, fromRemote };
}

// ---- Task helpers ------------------------------------------------------------------

/** Waiting recurring task: done for now, comes back on its due date. */
export const isResting = (t, today) => !t.done && !!t.repeat && !!t.due && t.due > today;
export const isOpen = (t, today) => !t.done && !isResting(t, today);
export const isOverdue = (t, today) => isOpen(t, today) && !!t.due && t.due < today;

/** Splits pasted text into single tasks: one per line, list bullets removed. */
export function splitTaskLines(text) {
  return String(text || '').split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•·–]|\d+[.)]|\[\s?[xX]?\s?\])\s+/, '').trim())
    .filter(Boolean);
}

// ---- Store -------------------------------------------------------------------------

export class Store {
  constructor(storage = globalThis.localStorage, key = 'bluemchen.v1', { now = () => Date.now() } = {}) {
    this.storage = storage;
    this.key = key;
    this.now = now;
    this.clock = 0;
    this.listeners = new Set();
    this.error = null;
    this.data = { lists: [], tasks: [], notes: [], deleted: {} };
    this.load();
  }

  /** Change time: never the same twice on this device. */
  tick() {
    this.clock = Math.max(this.now(), this.clock + 1);
    return this.clock;
  }

  today() { return Day.key(new Date(this.now())); }

  defaults() {
    return {
      lists: DEFAULT_LISTS.map((l) => makeList(l)),
      tasks: [],
      notes: [makeNote(WELCOME_NOTE)],
      deleted: {},
    };
  }

  load() {
    let raw = null;
    try {
      raw = this.storage.getItem(this.key);
    } catch (_) {
      this.error = 'Der Speicher des Browsers ist nicht verfügbar. Einträge werden nicht gesichert.';
      this.data = this.defaults();
      return;
    }
    if (!raw) { this.data = this.defaults(); return; }
    try {
      this.data = decodeState(raw);
    } catch (_) {
      // Never overwrite unreadable data silently: keep a copy
      try { this.storage.setItem(`${this.key}.unlesbar.${Date.now()}`, raw); } catch (__) { /* ignore */ }
      this.error = 'Die gespeicherten Daten konnten nicht gelesen werden. Eine Kopie wurde aufbewahrt.';
      this.data = this.defaults();
    }
    this.ensureList();
  }

  /** At least one list must exist (all of them may vanish through two devices deleting). */
  ensureList() {
    if (this.data.lists.length) return;
    this.data.lists.push(makeList({ id: `liste-${uuid()}`, name: 'To-dos', emoji: '📝', color: '#ffa26b', order: 1, u: this.tick() }));
  }

  /** origin 'sync' = merged data from another device, 'local' = a change made here. */
  persist(origin = 'local') {
    try {
      this.storage.setItem(this.key, encodeState(this.data));
    } catch (err) {
      this.error = `Speichern fehlgeschlagen: ${err.message}`;
    }
    this.listeners.forEach((fn) => fn(origin));
  }

  onChange(fn) { this.listeners.add(fn); }

  syncState() {
    return { lists: [...this.data.lists], tasks: [...this.data.tasks], notes: [...this.data.notes], deleted: { ...this.data.deleted } };
  }

  /** Replaces all data with a merged state (keeps the change times). */
  replaceAll(data) {
    this.data = {
      lists: data.lists.map(makeList),
      tasks: data.tasks.map(makeTask).filter((t) => t.text),
      notes: data.notes.map(makeNote),
      deleted: { ...data.deleted },
    };
    this.ensureList();
    this.persist('sync');
  }

  // ---- Lists -----------------------------------------------------------------------

  lists() { return [...this.data.lists].sort(byOrder); }
  list(lid) { return this.data.lists.find((l) => l.id === lid) || null; }

  /** The list a task is shown in; tasks of a vanished list go to the first list. */
  listOf(task) { return this.list(task.list) || this.lists()[0]; }

  addList(o) {
    const order = this.data.lists.reduce((m, l) => Math.max(m, l.order), 0) + 1;
    const l = makeList({ ...o, id: uuid(), order, u: this.tick() });
    this.data.lists.push(l);
    this.persist();
    return l;
  }

  updateList(lid, patch) {
    const i = this.data.lists.findIndex((l) => l.id === lid);
    if (i < 0) return null;
    this.data.lists[i] = makeList({ ...this.data.lists[i], ...patch, id: lid, u: this.tick() });
    this.persist();
    return this.data.lists[i];
  }

  /** Moves a list one place up (-1) or down (+1). */
  moveList(lid, dir) {
    const lists = this.lists();
    const i = lists.findIndex((l) => l.id === lid);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= lists.length) return;
    lists.splice(j, 0, lists.splice(i, 1)[0]);
    lists.forEach((l, k) => {
      if (l.order !== k + 1) {
        const idx = this.data.lists.findIndex((x) => x.id === l.id);
        this.data.lists[idx] = { ...this.data.lists[idx], order: k + 1, u: this.tick() };
      }
    });
    this.persist();
  }

  /** Deletes a list with its tasks. Returns what was removed (for undo). */
  removeList(lid) {
    if (this.data.lists.length <= 1) return null;
    const list = this.list(lid);
    if (!list) return null;
    const first = this.lists()[0];
    const tasks = this.data.tasks.filter((t) => t.list === lid || (first.id === lid && !this.list(t.list)));
    const t = this.tick();
    this.data.lists = this.data.lists.filter((l) => l.id !== lid);
    this.data.tasks = this.data.tasks.filter((x) => !tasks.includes(x));
    this.data.deleted[lid] = t;
    for (const x of tasks) this.data.deleted[x.id] = t;
    this.persist();
    return { lists: [list], tasks, notes: [] };
  }

  // ---- Tasks -----------------------------------------------------------------------

  task(tid) { return this.data.tasks.find((t) => t.id === tid) || null; }

  tasksOf(lid) {
    const first = this.lists()[0];
    return this.data.tasks.filter((t) => t.list === lid || (first && first.id === lid && !this.list(t.list)));
  }

  /** Adds one task per line. */
  addTasks(lid, text, extra = {}) {
    const lines = splitTaskLines(text);
    const added = lines.map((line) => {
      const t = this.tick();
      const due = extra.repeat && !Day.isValid(extra.due) ? this.today() : extra.due;
      return makeTask({ ...extra, due, id: uuid(), list: lid, text: line, created: t, u: t });
    });
    if (!added.length) return [];
    this.data.tasks.push(...added);
    this.persist();
    return added;
  }

  updateTask(tid, patch) {
    const i = this.data.tasks.findIndex((t) => t.id === tid);
    if (i < 0) return null;
    const next = { ...this.data.tasks[i], ...patch, id: tid, u: this.tick() };
    if (next.repeat && !Day.isValid(next.due)) next.due = this.today();
    const t = makeTask(next);
    if (!t.text) return null;
    this.data.tasks[i] = t;
    this.persist();
    return t;
  }

  /** Done; a recurring task moves on to its next date instead. Returns the task as it was. */
  completeTask(tid) {
    const before = this.task(tid);
    if (!before) return null;
    const now = this.now();
    if (before.repeat) this.updateTask(tid, { due: nextDue(before.due, before.repeat, this.today()), doneAt: now, done: false });
    else this.updateTask(tid, { done: true, doneAt: now });
    return before;
  }

  reopenTask(tid) { return this.updateTask(tid, { done: false, doneAt: 0 }); }

  removeTasks(ids) {
    const set = new Set(ids);
    const removed = this.data.tasks.filter((t) => set.has(t.id));
    if (!removed.length) return null;
    const t = this.tick();
    this.data.tasks = this.data.tasks.filter((x) => !set.has(x.id));
    for (const x of removed) this.data.deleted[x.id] = t;
    this.persist();
    return { lists: [], tasks: removed, notes: [] };
  }

  clearDone(lid) { return this.removeTasks(this.tasksOf(lid).filter((t) => t.done).map((t) => t.id)); }

  // ---- Notes -----------------------------------------------------------------------

  note(nid) { return this.data.notes.find((n) => n.id === nid) || null; }

  /** Pinned first, then the most recently changed. */
  notes() {
    return [...this.data.notes].sort((a, b) => (b.pinned - a.pinned) || (b.u - a.u) || (b.created - a.created) || byId(a, b));
  }

  addNote(o) {
    const t = this.tick();
    const n = makeNote({ ...o, id: uuid(), created: t, u: t });
    if (!n.title && !n.text) return null;
    this.data.notes.push(n);
    this.persist();
    return n;
  }

  updateNote(nid, patch) {
    const i = this.data.notes.findIndex((n) => n.id === nid);
    if (i < 0) return null;
    this.data.notes[i] = makeNote({ ...this.data.notes[i], ...patch, id: nid, u: this.tick() });
    this.persist();
    return this.data.notes[i];
  }

  removeNote(nid) {
    const n = this.note(nid);
    if (!n) return null;
    this.data.notes = this.data.notes.filter((x) => x.id !== nid);
    this.data.deleted[nid] = this.tick();
    this.persist();
    return { lists: [], tasks: [], notes: [n] };
  }

  // ---- Undo ------------------------------------------------------------------------

  /** Brings deleted records back (as a new change, so other devices get them back too). */
  restore(snap) {
    if (!snap) return;
    for (const kind of KINDS) {
      for (const rec of snap[kind] || []) {
        const t = this.tick();
        delete this.data.deleted[rec.id];
        this.data[kind] = this.data[kind].filter((r) => r.id !== rec.id);
        this.data[kind].push({ ...rec, u: t });
      }
    }
    this.persist();
  }

  // ---- Views -------------------------------------------------------------------------

  /** Open tasks with a due date up to today. */
  dueTasks(today = this.today()) {
    return this.data.tasks.filter((t) => isOpen(t, today) && t.due && t.due <= today)
      .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || (b.fav - a.fav) || byCreated(a, b));
  }

  /** Tasks due in the next days (recurring ones included). */
  upcoming(today = this.today(), days = 7) {
    const end = Day.add(today, days);
    return this.data.tasks.filter((t) => !t.done && t.due > today && t.due <= end)
      .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || byCreated(a, b));
  }

  /** Planned tasks ticked off today: with a date up to today, or recurring. Shopping items without a date do not count. */
  doneToday(today = this.today()) {
    return this.data.tasks.filter((t) => t.doneAt && Day.key(new Date(t.doneAt)) === today
      && (t.repeat || (t.due && t.due <= today)));
  }

  /** Number of tasks ticked off today in any list (each grows a flower in the garden). */
  completedToday(today = this.today()) {
    return this.data.tasks.filter((t) => t.doneAt && Day.key(new Date(t.doneAt)) === today).length;
  }

  search(q) {
    const s = String(q || '').trim().toLocaleLowerCase('de');
    if (!s) return { tasks: [], notes: [] };
    const has = (...parts) => parts.join('\n').toLocaleLowerCase('de').includes(s);
    return {
      tasks: this.data.tasks.filter((t) => has(t.text)).sort((a, b) => (a.done - b.done) || (b.u - a.u)),
      notes: this.notes().filter((n) => has(n.title, n.text)),
    };
  }
}
