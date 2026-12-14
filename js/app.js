// UI for Blümchen: tabs Heute, Listen and Gedanken, sheets, sync glue.
import {
  Day, Store, repeatLabel, LIST_COLORS, LIST_EMOJIS, NOTE_COLORS, isOpen, isResting, isOverdue,
  encodeState, decodeState, mergeSync,
} from './model.js?v=1.0';
import { syncOnce, checkRepo, validRepo, SyncError } from './sync.js?v=1.0';
import { createGarden, bowSVG, FLOWER_LEVELS } from './garden.js?v=1.0';

const APP_VERSION = '1.0';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const store = new Store();
const prefs = {
  get(k, d) { try { const v = localStorage.getItem(`bluemchen.pref.${k}`); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(`bluemchen.pref.${k}`, JSON.stringify(v)); } catch (_) { /* ignore */ } },
};

const TABS = ['today', 'lists', 'notes'];
const FLOWER_KEYS = FLOWER_LEVELS.map(([k]) => k);
const state = {
  tab: TABS.includes(prefs.get('tab', 'today')) ? prefs.get('tab', 'today') : 'today',
  listId: null,
  sheetOpen: false,
  syncing: false,
  theme: prefs.get('theme', 'system'),
  flowers: FLOWER_KEYS.includes(prefs.get('flowers', 'meadow')) ? prefs.get('flowers', 'meadow') : 'meadow',
  folds: {}, // "<list>:done" -> open
  checking: new Set(),
  celebrate: false,
};

const ICON = {
  flower: '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-flower"/><circle cx="12" cy="12" r="2.6" class="core"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3l3 3-3 3"/><path d="M4 12V9.5A3.5 3.5 0 0 1 7.5 6H20"/><path d="M7 21l-3-3 3-3"/><path d="M20 12v2.5a3.5 3.5 0 0 1-3.5 3.5H4"/></svg>',
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
  chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5h6l-1 6 3.5 3.5h-11L10 9.5z"/><path d="M12 13v7.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M10 3.5h4M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5"/><path d="M10 11v6M14 11v6"/></svg>',
  sync: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>',
  pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V8M7 13l5-5 5 5M5 4h14"/></svg>',
};

const QUOTES = [
  'Du machst das großartig 🌸', 'Eine Sache nach der anderen 🌷', 'Gönn dir heute etwas Schönes 🍰',
  'Du bist wunderbar, genau so wie du bist 💖', 'Kleine Schritte sind auch Schritte 🐾', 'Vergiss nicht, Wasser zu trinken 💧',
  'Heute ist ein guter Tag für einen guten Tag ☀️', 'Atme tief durch – du rockst das 🌿', 'Lächeln steht dir 😊',
  'Blumen brauchen Zeit zum Wachsen – du auch 🌱', 'Du hast schon so viel geschafft 🌼', 'Mach mal Pause, du hast sie verdient ☕',
  'Sei heute lieb zu dir 💗', 'Aus kleinen Samen werden große Blumen 🌻', 'Ein bisschen Glitzer schadet nie ✨',
  'Du bist die Sonne in jemandes Tag 🌞', 'Erledigt ist besser als perfekt 💅', 'Heute blühst du auf 🌺',
  'Musik an, Laune hoch 🎶', 'Du darfst stolz auf dich sein 🏅', 'Ein Lächeln pro Stunde – mindestens 😄',
  'Dein Kopf ist leichter, wenn es hier steht 🫧', 'Nach Regen kommt Sonne 🌈', 'Kuschelsocken-Tag? Klingt gut 🧦',
  'Mut steht dir 🦋', 'Jeder Haken ist ein kleiner Sieg ✅', 'Du schaffst mehr, als du denkst 💪',
  'Schöne Dinge brauchen Zeit 🐌', 'Heute ist dein Tag 🎀', 'Bleib so, wie du bist 🌸',
];

const URL_RE = /https?:\/\/[^\s<>"']+[^\s<>"'.,:;!?)\]]/g;

/** Escaped text with clickable web links. */
function richText(s) {
  let out = '';
  let last = 0;
  for (const m of String(s).matchAll(URL_RE)) {
    out += esc(s.slice(last, m.index));
    const label = m[0].replace(/^https?:\/\/(www\.)?/, '');
    out += `<a href="${esc(m[0])}" target="_blank" rel="noopener noreferrer">${esc(label.length > 42 ? `${label.slice(0, 40)}…` : label)}</a>`;
    last = m.index + m[0].length;
  }
  return out + esc(String(s).slice(last));
}

const timeOf = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function greeting() {
  const h = new Date().getHours();
  const name = String(prefs.get('name', '') || '').trim();
  const [word, emoji] = h < 5 ? ['Gute Nacht', '🌙'] : h < 11 ? ['Guten Morgen', '☀️'] : h < 18 ? ['Hallo', '🌸'] : h < 22 ? ['Guten Abend', '🌷'] : ['Gute Nacht', '🌙'];
  return `${word}${name ? `, ${name}` : ''} ${emoji}`;
}

function quoteOfDay(today) {
  const n = Math.round(Day.date(today).getTime() / 864e5);
  return QUOTES[((n % QUOTES.length) + QUOTES.length) % QUOTES.length];
}

// ---------------------------------------------------------------------------
// Rendering

let renderQueued = false;
let garden = null;
const girly = () => state.flowers !== 'few';

function render() {
  renderQueued = false;
  document.body.dataset.tab = state.tab;
  document.body.dataset.flowers = state.flowers;
  if (garden) garden.update({ level: state.flowers, day: store.today(), grown: store.completedToday() });
  document.body.dataset.detail = state.listId ? '1' : '';
  $$('.tab').forEach((el) => { el.hidden = el.id !== `tab-${state.tab}`; });
  $$('.tabbar button').forEach((b) => {
    const on = b.dataset.tab === state.tab;
    b.classList.toggle('is-active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  if (state.tab === 'today') renderToday();
  if (state.tab === 'lists') renderLists();
  if (state.tab === 'notes') renderNotes();
}

function queueRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(render);
}

function showTab(tab) {
  if (tab === state.tab && tab === 'lists' && state.listId) { closeList(); return; }
  if (tab === state.tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  state.tab = tab;
  prefs.set('tab', tab);
  render();
  window.scrollTo(0, 0);
}

// ---- Task rows ---------------------------------------------------------------

function taskRow(t, { showList = false, today = store.today() } = {}) {
  const list = store.listOf(t);
  const resting = isResting(t, today);
  const chips = [];
  if (t.due && !t.done) {
    const late = isOverdue(t, today);
    const cls = late ? 'late' : t.due === today ? 'today' : '';
    chips.push(`<span class="chip ${cls}">${ICON.cal}${late ? 'überfällig · ' : ''}${Day.label(t.due, today)}</span>`);
  }
  if (t.repeat && !t.done) chips.push(`<span class="chip rep">${ICON.repeat}${esc(repeatLabel(t.repeat, t.due))}</span>`);
  if (t.done && t.doneAt) chips.push(`<span class="chip">✓ ${Day.label(Day.key(new Date(t.doneAt)), today)}</span>`);
  if (showList && list) chips.push(`<span class="chip list" style="--c:${list.color}">${esc(list.emoji)} ${esc(list.name)}</span>`);
  const check = `<button class="check" role="checkbox" aria-checked="${t.done}" aria-label="${t.done ? 'Wieder öffnen' : 'Erledigt'}: ${esc(t.text)}">${ICON.flower}</button>`;
  return `<div class="task${t.done ? ' done' : ''}${t.fav ? ' fav' : ''}${resting ? ' resting' : ''}" data-id="${t.id}">
    ${check}
    <div class="task-main" data-edit>
      <div class="task-text">${richText(t.text)}</div>
      ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
    </div>
    ${t.fav ? '<span class="heart" title="Wichtig">♥</span>' : ''}
  </div>`;
}

const sortOpen = (arr) => arr.sort((a, b) => (b.fav - a.fav) || (b.created - a.created));

function fold(key, title, rows, { action = '', defaultOpen = false } = {}) {
  const open = state.folds[key] ?? defaultOpen;
  return `<section class="fold${open ? ' open' : ''}">
    <button class="fold-head" data-fold="${esc(key)}" aria-expanded="${open}">${ICON.chev}<span>${title}</span><span class="count">${rows.length}</span></button>
    ${open ? `<div class="tasks">${rows.join('')}</div>${action}` : ''}
  </section>`;
}

// ---- Heute ---------------------------------------------------------------------

/** Kawaii face for the big flower: happy arcs when everything is done, shiny eyes otherwise. */
function bloomFace(happy) {
  const ink = '#5a2148';
  const eyes = happy
    ? `<path d="M-7 -1q2.5-3.4 5 0M2 -1q2.5-3.4 5 0" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`
    : `<circle cx="-4.4" cy="-1" r="1.8" fill="${ink}"/><circle cx="4.4" cy="-1" r="1.8" fill="${ink}"/><circle cx="-3.8" cy="-1.7" r=".7" fill="#fff"/><circle cx="5" cy="-1.7" r=".7" fill="#fff"/>`;
  return `${eyes}<path d="M-2 2.6q2 ${happy ? 3 : 2.2} 4 0" stroke="${ink}" stroke-width="1.3" stroke-linecap="round" fill="none"/>`
    + '<ellipse cx="-8" cy="3" rx="2.6" ry="1.6" fill="#ff7fae" opacity=".6"/><ellipse cx="8" cy="3" rx="2.6" ry="1.6" fill="#ff7fae" opacity=".6"/>';
}

function bloomSVG(done, total) {
  const n = 8;
  const on = total ? Math.round((done / total) * n) : n;
  let petals = '';
  for (let i = 0; i < n; i += 1) {
    petals += `<ellipse class="petal${i < on ? ' on' : ''}" style="--i:${i}" rx="10" ry="19" cy="-21" transform="rotate(${i * 45})"/>`;
  }
  const middle = girly() ? `<circle class="core" r="13.5"/>${bloomFace(on === n)}` : '<circle class="core" r="12"/><circle class="core-dot" r="4.5" cx="-3" cy="-3"/>';
  return `<svg class="bloom-svg${on === n ? ' full' : ''}" viewBox="-50 -50 100 100" role="img" aria-label="${done} von ${total} erledigt">
    <g class="petals">${petals}</g>${middle}</svg>`;
}

function renderToday() {
  const today = store.today();
  $('#today-date').textContent = Day.long(today);
  $('#greeting').textContent = greeting();
  const due = store.dueTasks(today);
  const late = due.filter((t) => t.due < today);
  const now = due.filter((t) => t.due === today);
  const done = store.doneToday(today);
  const total = due.length + done.length;
  const soon = store.upcoming(today, 7);
  let title;
  let sub;
  if (!total) { title = 'Heute ist nichts fällig'; sub = 'Genieß den Tag 🌷'; } else if (!due.length) {
    title = 'Alles geschafft! 🎉'; sub = 'Deine Blume blüht – du bist großartig 💖';
  } else {
    title = `${done.length} von ${total} geschafft`;
    sub = done.length ? `Noch ${due.length} – jede Aufgabe lässt ein Blütenblatt wachsen` : 'Jede erledigte Aufgabe lässt ein Blütenblatt wachsen';
  }
  // Petal rain only right after the last task was ticked off here
  if (state.celebrate && total > 0 && !due.length) setTimeout(() => celebrate(), 150);
  state.celebrate = false;

  const grown = girly() ? store.completedToday(today) : 0;
  const growLine = grown ? `<small class="bloom-grow">🌱 ${grown === 1 ? 'Eine neue Blume' : `${grown} neue Blumen`} auf deiner Wiese</small>` : '';
  let html = `<div class="bloom-card">
    ${girly() ? bowSVG('bow') : ''}
    <div class="bloom">${bloomSVG(done.length, total)}<span class="spark s1">✦</span><span class="spark s2">✧</span><span class="spark s3">✦</span></div>
    <div class="bloom-text"><strong>${title}</strong><span>${sub}</span>${growLine}</div>
  </div>
  <p class="quote">✨ ${esc(quoteOfDay(today))}</p>`;
  if (late.length) html += `<h2 class="sec late">Überfällig</h2><div class="tasks">${late.map((t) => taskRow(t, { showList: true, today })).join('')}</div>`;
  if (now.length) html += `<h2 class="sec">Heute</h2><div class="tasks">${now.map((t) => taskRow(t, { showList: true, today })).join('')}</div>`;
  if (soon.length) html += `<h2 class="sec">Nächste 7 Tage</h2><div class="tasks">${soon.map((t) => taskRow(t, { showList: true, today })).join('')}</div>`;
  if (!due.length && !soon.length) {
    html += `<div class="empty"><div class="empty-art">🌷</div><p>Aufgaben mit Datum erscheinen hier.<br>Tippe auf <b>+</b>, um eine anzulegen, z. B. „Wäsche waschen“ jeden Samstag.</p></div>`;
  }
  $('#today-body').innerHTML = html;
}

// ---- Listen --------------------------------------------------------------------

function renderLists() {
  const detail = !!state.listId && !!store.list(state.listId);
  if (state.listId && !detail) state.listId = null;
  document.body.dataset.detail = detail ? '1' : '';
  $('#lists-head').hidden = detail;
  $('#lists-overview').hidden = detail;
  $('#list-detail').hidden = !detail;
  if (detail) renderListDetail(); else renderListsOverview();
}

function renderListsOverview() {
  const today = store.today();
  const cards = store.lists().map((l) => {
    const tasks = store.tasksOf(l.id);
    const open = sortOpen(tasks.filter((t) => isOpen(t, today)));
    const late = open.filter((t) => isOverdue(t, today)).length;
    const count = open.length ? `${open.length} offen` : tasks.length ? 'alles erledigt ✓' : 'noch leer';
    const preview = open.slice(0, 4).map((t) => t.text.split('\n')[0]).join(' · ');
    return `<button class="list-card" data-list="${l.id}" style="--c:${l.color}">
      <span class="lc-emoji">${esc(l.emoji)}</span>
      <span class="lc-name">${esc(l.name)}</span>
      <span class="lc-count">${count}${late ? ` · <b>${late} überfällig</b>` : ''}</span>
      ${preview ? `<span class="lc-preview">${esc(preview)}</span>` : ''}
    </button>`;
  });
  cards.push('<button class="list-card add" data-new-list><span class="lc-emoji">＋</span><span class="lc-name">Neue Liste</span><span class="lc-count">mit Emoji &amp; Farbe</span></button>');
  $('#lists-overview').innerHTML = `<div class="list-grid">${cards.join('')}</div>`;
}

function renderListDetail() {
  const l = store.list(state.listId);
  const today = store.today();
  $('#list-detail').style.setProperty('--c', l.color);
  $('#list-title').innerHTML = `<span class="lt-emoji">${esc(l.emoji)}</span><span>${esc(l.name)}</span>`;
  const tasks = store.tasksOf(l.id);
  const open = sortOpen(tasks.filter((t) => isOpen(t, today)));
  const resting = tasks.filter((t) => isResting(t, today)).sort((a, b) => (a.due < b.due ? -1 : 1));
  const done = tasks.filter((t) => t.done).sort((a, b) => b.doneAt - a.doneAt);
  let html = '';
  if (open.length) html += `<div class="tasks">${open.map((t) => taskRow(t, { today })).join('')}</div>`;
  else {
    html += `<div class="empty small"><div class="empty-art">${done.length ? '🌼' : '🌱'}</div><p>${done.length
      ? 'Alles erledigt – super gemacht!' : 'Noch leer. Schreib oben einfach los.<br>Mehrere Zeilen einfügen = mehrere Einträge.'}</p></div>`;
  }
  if (resting.length) html += fold(`${l.id}:rest`, 'Geplant', resting.map((t) => taskRow(t, { today })));
  if (done.length) {
    html += fold(`${l.id}:done`, 'Erledigt', done.map((t) => taskRow(t, { today })), {
      action: `<button class="text-btn danger" data-clear-done="${l.id}">${ICON.trash}Erledigte löschen</button>`,
    });
  }
  $('#list-tasks').innerHTML = html;
}

function openList(lid) {
  if (!store.list(lid)) return;
  state.listId = lid;
  history.pushState({ list: lid }, '');
  $('#add-input').value = '';
  updateAddSend();
  render();
  autosize($('#add-input')); // only measurable once visible
  window.scrollTo(0, 0);
}

function closeList() {
  if (history.state && history.state.list) { history.back(); return; } // popstate renders
  state.listId = null;
  render();
}

// ---- Gedanken --------------------------------------------------------------------

function noteDate(n) {
  const t = n.u || n.created;
  if (!t) return '';
  const key = Day.key(new Date(t));
  const today = store.today();
  return key === today ? `Heute ${timeOf(t)}` : Day.label(key, today);
}

function noteCard(n) {
  return `<button class="note" data-note="${n.id}" data-color="${n.color}">${n.pinned && girly() ? bowSVG('bow') : ''}
    ${n.title ? `<span class="note-title">${esc(n.title)}</span>` : ''}
    ${n.text ? `<span class="note-text">${esc(n.text)}</span>` : ''}
    <span class="note-date">${n.pinned ? `${ICON.pin}` : ''}${noteDate(n)}</span>
  </button>`;
}

const wide = window.matchMedia('(min-width: 700px)');

/** Masonry: each card goes into the currently shortest column (height estimated from the text). */
function noteColumns(notes) {
  const n = wide.matches ? 3 : 2;
  const cols = Array.from({ length: n }, () => ({ h: 0, html: [] }));
  const perLine = wide.matches ? 26 : 17;
  for (const note of notes) {
    const lines = note.text ? Math.min(9, note.text.split('\n').reduce((s, p) => s + Math.max(1, Math.ceil(p.length / perLine)), 0)) : 0;
    const h = 3 + (note.title ? 1.3 * Math.ceil(note.title.length / perLine) : 0) + lines;
    const col = cols.reduce((a, b) => (b.h < a.h ? b : a));
    col.h += h;
    col.html.push(noteCard(note));
  }
  return `<div class="notes-grid">${cols.map((c) => `<div class="notes-col">${c.html.join('')}</div>`).join('')}</div>`;
}

function renderNotes() {
  const notes = store.notes();
  $('#notes-count').textContent = notes.length === 1 ? '1 Gedanke' : `${notes.length} Gedanken`;
  if (!notes.length) {
    $('#notes-body').innerHTML = '<div class="empty"><div class="empty-art">🌱</div><p>Hier wachsen deine Gedanken.<br>Tippe auf <b>+</b> und schreib einfach los.</p></div>';
    return;
  }
  const pinned = notes.filter((n) => n.pinned);
  const rest = notes.filter((n) => !n.pinned);
  let html = '';
  if (pinned.length) html += `<h2 class="sec">${ICON.pin}Angepinnt</h2>${noteColumns(pinned)}`;
  if (rest.length) html += `${pinned.length ? '<h2 class="sec">Weitere</h2>' : ''}${noteColumns(rest)}`;
  $('#notes-body').innerHTML = html;
}

// ---------------------------------------------------------------------------
// Ticking off (with petals)

function onCheck(row) {
  const tid = row.dataset.id;
  const t = store.task(tid);
  if (!t || state.checking.has(tid)) return;
  if (t.done) { store.reopenTask(tid); return; }
  state.checking.add(tid);
  row.classList.add('checking');
  burst($('.check', row));
  setTimeout(() => {
    state.checking.delete(tid);
    if (state.tab === 'today') state.celebrate = true;
    const before = store.completeTask(tid);
    if (!before) return;
    const after = store.task(tid);
    const text = before.repeat ? `Erledigt 🌸 Kommt wieder: ${Day.label(after.due, store.today())}` : 'Erledigt 🌸';
    toast(text, {
      action: 'Rückgängig',
      onAction: () => store.updateTask(tid, { done: before.done, due: before.due, doneAt: before.doneAt }),
    });
  }, reducedMotion() ? 120 : 430);
}

const PETAL_COLORS = ['#ff8cc0', '#ffb3d4', '#f0468e', '#ffd166', '#c9a7ff', '#ffffff'];

function burst(el, count = 12) {
  if (!el || reducedMotion()) return;
  const r = el.getBoundingClientRect();
  const fx = $('#fx');
  for (let i = 0; i < count; i += 1) {
    const p = document.createElement('span');
    p.className = 'fx-petal';
    const a = ((Math.PI * 2) / count) * i + Math.random() * 0.4;
    const d = 24 + Math.random() * 26;
    p.style.left = `${r.left + r.width / 2}px`;
    p.style.top = `${r.top + r.height / 2}px`;
    p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    p.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    p.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
    p.style.background = PETAL_COLORS[i % PETAL_COLORS.length];
    fx.append(p);
    setTimeout(() => p.remove(), 900);
  }
  if (state.flowers !== 'lots') return;
  ['🌸', '🎀', '✨', '🌷'].forEach((emoji, i) => {
    const b = document.createElement('span');
    b.className = 'fx-bloom';
    const a = -Math.PI / 2 + (i - 1.5) * 0.7 + Math.random() * 0.3;
    const d = 46 + Math.random() * 24;
    b.textContent = emoji;
    b.style.left = `${r.left + r.width / 2}px`;
    b.style.top = `${r.top + r.height / 2}px`;
    b.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    b.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    b.style.setProperty('--rot', `${Math.round(Math.random() * 60 - 30)}deg`);
    fx.append(b);
    setTimeout(() => b.remove(), 1000);
  });
}

/** Petal rain when everything due today is done. */
function celebrate() {
  if (reducedMotion()) return;
  const fx = $('#fx');
  const emojis = girly() ? ['🌸', '🌷', '💗', '✨', '🌼', '🎀'] : ['🌸', '🌷', '💗', '✨', '🌼'];
  for (let i = 0; i < (state.flowers === 'lots' ? 56 : 36); i += 1) {
    const p = document.createElement('span');
    p.className = 'fx-rain';
    p.textContent = emojis[i % emojis.length];
    p.style.left = `${Math.random() * 100}vw`;
    p.style.setProperty('--delay', `${Math.random() * 0.8}s`);
    p.style.setProperty('--dur', `${2.2 + Math.random() * 1.6}s`);
    p.style.setProperty('--sway', `${Math.round(Math.random() * 80 - 40)}px`);
    fx.append(p);
    setTimeout(() => p.remove(), 5000);
  }
}

// ---------------------------------------------------------------------------
// Sheets

function openSheet(html, { full = false, color = '', onClose } = {}) {
  const root = $('#sheet-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `<div class="sheet${full ? ' full' : ''}" role="dialog" aria-modal="true"${color ? ` data-color="${color}"` : ''}>${html}</div>`;
  root.append(backdrop);
  state.sheetOpen = true;
  document.body.classList.add('sheet-open');
  const sheet = $('.sheet', backdrop);
  let closed = false;
  const close = (after) => {
    if (closed) return;
    closed = true;
    if (onClose) onClose();
    sheet.classList.add('closing');
    backdrop.classList.add('closing');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => {
      backdrop.remove();
      state.sheetOpen = !!$('.sheet-backdrop');
      document.body.classList.toggle('sheet-open', state.sheetOpen);
      if (typeof after === 'function') after();
    }, 200);
  };
  const onKey = (ev) => { if (ev.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', (ev) => { if (ev.target === backdrop) close(); });
  return { sheet, close };
}

function autosize(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

function pills(name, options, value) {
  return options.map(([v, label]) => `<button type="button" class="pill${v === value ? ' on' : ''}" data-${name}="${esc(v)}">${label}</button>`).join('');
}

// ---- Task sheet -------------------------------------------------------------------

function openTaskSheet({ task = null, listId = '', due = '' } = {}) {
  if (state.sheetOpen) return;
  const today = store.today();
  const f = task
    ? { text: task.text, list: task.list, due: task.due, repeat: task.repeat, fav: task.fav }
    : { text: '', list: listId || prefs.get('lastTaskList', 'todos'), due, repeat: '', fav: false };
  if (!store.list(f.list)) f.list = store.lists()[0].id;
  const wd = Day.weekday(today);
  const weekend = Day.add(today, (5 - wd + 7) % 7);
  const monday = Day.add(today, 7 - wd);
  const quick = [['', 'Ohne'], [today, 'Heute'], [Day.add(today, 1), 'Morgen'], [weekend, 'Wochenende'], [monday, 'Nächste Woche']];

  const { sheet, close } = openSheet(`
    <div class="sheet-header">
      <button class="link" data-act="cancel">Abbrechen</button>
      <h2>${task ? 'Aufgabe' : 'Neue Aufgabe'}</h2>
      <button class="link strong" data-act="save">${task ? 'Fertig' : 'Hinzufügen'}</button>
    </div>
    <div class="sheet-body">
      <textarea class="big-input" id="ts-text" rows="2" maxlength="2000" placeholder="Was möchtest du erledigen?">${esc(f.text)}</textarea>
      <p class="hint" id="ts-msg" hidden></p>
      <h3 class="group-title">Liste</h3>
      <div class="pill-row" id="ts-lists"></div>
      <h3 class="group-title">Wann?</h3>
      <div class="pill-row" id="ts-when"></div>
      <h3 class="group-title">Wiederholen</h3>
      <div class="pill-row" id="ts-repeat"></div>
      <p class="footnote" id="ts-repeat-hint"></p>
      <label class="toggle-row"><span><b class="heart">♥</b> Wichtig <small>steht oben in der Liste</small></span><input type="checkbox" class="switch" id="ts-fav"${f.fav ? ' checked' : ''}></label>
      ${task ? `<div class="sheet-actions">
        ${task.done ? '<button class="wide-btn" data-act="reopen">Wieder öffnen</button>' : ''}
        <button class="wide-btn danger" data-act="delete">${ICON.trash}Aufgabe löschen</button>
      </div>` : ''}
    </div>`);

  const text = $('#ts-text', sheet);
  const msg = $('#ts-msg', sheet);
  const paint = () => {
    $('#ts-lists', sheet).innerHTML = store.lists().map((l) => `<button type="button" class="pill${l.id === f.list ? ' on' : ''}" data-list-pick="${l.id}" style="--c:${l.color}">${esc(l.emoji)} ${esc(l.name)}</button>`).join('');
    const custom = f.due && !quick.some(([v]) => v === f.due);
    $('#ts-when', sheet).innerHTML = pills('due', quick, custom ? null : f.due)
      + `<label class="pill date-pill${custom ? ' on' : ''}">${ICON.cal}<span>${custom ? Day.label(f.due, today) : 'Datum …'}</span><input type="date" id="ts-date" value="${f.due || ''}" aria-label="Datum wählen"></label>`;
    $('#ts-repeat', sheet).innerHTML = pills('repeat', [['', 'Nie'], ['day', 'Täglich'], ['week', 'Jede Woche'], ['2week', 'Alle 2 Wochen'], ['month', 'Jeden Monat']], f.repeat);
    const hint = $('#ts-repeat-hint', sheet);
    hint.textContent = f.repeat ? `${repeatLabel(f.repeat, f.due || today)}. Nach dem Abhaken verschwindet sie und kommt zum nächsten Termin wieder.` : '';
    hint.hidden = !f.repeat;
  };
  paint();
  autosize(text);
  text.addEventListener('input', () => { autosize(text); msg.hidden = true; });
  if (!task) setTimeout(() => text.focus(), 260);

  sheet.addEventListener('change', (ev) => {
    if (ev.target.id === 'ts-date') {
      f.due = Day.isValid(ev.target.value) ? ev.target.value : '';
      if (!f.due) f.repeat = '';
      paint();
    }
  });
  sheet.addEventListener('click', (ev) => {
    const dateInput = ev.target.closest('#ts-date');
    if (dateInput && dateInput.showPicker) { try { dateInput.showPicker(); } catch (_) { /* native fallback */ } }
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.listPick) { f.list = b.dataset.listPick; paint(); return; }
    if (b.dataset.due !== undefined) { f.due = b.dataset.due; if (!f.due) f.repeat = ''; paint(); return; }
    if (b.dataset.repeat !== undefined) { f.repeat = b.dataset.repeat; if (f.repeat && !f.due) f.due = today; paint(); return; }
    const act = b.dataset.act;
    if (act === 'cancel') close();
    if (act === 'save') {
      const value = text.value.trim();
      if (!value) { msg.textContent = 'Schreib kurz, was zu tun ist 🌸'; msg.hidden = false; text.focus(); return; }
      f.fav = $('#ts-fav', sheet).checked;
      if (task) store.updateTask(task.id, { text: value, list: f.list, due: f.due, repeat: f.repeat, fav: f.fav });
      else {
        const added = store.addTasks(f.list, value, { due: f.due, repeat: f.repeat, fav: f.fav });
        prefs.set('lastTaskList', f.list);
        if (added.length > 1) toast(`${added.length} Aufgaben hinzugefügt 🌸`);
      }
      close();
    }
    if (act === 'reopen') { store.reopenTask(task.id); close(); }
    if (act === 'delete') {
      const snap = store.removeTasks([task.id]);
      close();
      toast('Aufgabe gelöscht', { action: 'Rückgängig', onAction: () => store.restore(snap) });
    }
  });
}

// ---- List sheet ---------------------------------------------------------------------

function openListSheet(list = null) {
  if (state.sheetOpen) return;
  const f = list ? { name: list.name, emoji: list.emoji, color: list.color }
    : { name: '', emoji: '🌸', color: LIST_COLORS[store.lists().length % LIST_COLORS.length] };
  const emojis = LIST_EMOJIS.includes(f.emoji) ? LIST_EMOJIS : [f.emoji, ...LIST_EMOJIS];
  const { sheet, close } = openSheet(`
    <div class="sheet-header">
      <button class="link" data-act="cancel">Abbrechen</button>
      <h2>${list ? 'Liste bearbeiten' : 'Neue Liste'}</h2>
      <button class="link strong" data-act="save">${list ? 'Fertig' : 'Anlegen'}</button>
    </div>
    <div class="sheet-body">
      <div class="list-preview" id="ls-preview"></div>
      <input class="big-input one" id="ls-name" maxlength="40" placeholder="Name, z. B. Geschenke" value="${esc(f.name)}" autocomplete="off">
      <p class="hint" id="ls-msg" hidden></p>
      <h3 class="group-title">Emoji</h3>
      <div class="emoji-grid" id="ls-emojis">${emojis.map((e) => `<button type="button" data-emoji="${esc(e)}" aria-label="${esc(e)}">${esc(e)}</button>`).join('')}
        <label class="emoji-own" title="Eigenes Emoji"><input id="ls-own" maxlength="8" placeholder="🙂" aria-label="Eigenes Emoji" autocomplete="off"></label></div>
      <h3 class="group-title">Farbe</h3>
      <div class="swatches" id="ls-colors">${LIST_COLORS.map((c) => `<button type="button" data-color="${c}" style="--c:${c}" aria-label="Farbe ${c}"></button>`).join('')}</div>
      ${list ? `<h3 class="group-title">Reihenfolge</h3>
        <div class="sheet-actions row">
          <button class="wide-btn" data-act="up">${ICON.up}Nach oben</button>
          <button class="wide-btn" data-act="down">${ICON.down}Nach unten</button>
        </div>
        <div class="sheet-actions">
          <button class="wide-btn danger" data-act="delete"${store.lists().length <= 1 ? ' disabled' : ''}>${ICON.trash}Liste löschen</button>
        </div>
        ${store.lists().length <= 1 ? '<p class="footnote">Die letzte Liste kann nicht gelöscht werden.</p>' : ''}` : ''}
    </div>`);
  const name = $('#ls-name', sheet);
  const msg = $('#ls-msg', sheet);
  const paint = () => {
    $('#ls-preview', sheet).innerHTML = `<span class="lc-emoji" style="--c:${f.color}">${esc(f.emoji)}</span><b>${esc(name.value.trim() || 'Neue Liste')}</b>`;
    $$('#ls-emojis [data-emoji]', sheet).forEach((b) => b.classList.toggle('on', b.dataset.emoji === f.emoji));
    $$('#ls-colors [data-color]', sheet).forEach((b) => b.classList.toggle('on', b.dataset.color === f.color));
  };
  paint();
  name.addEventListener('input', () => { msg.hidden = true; paint(); });
  $('#ls-own', sheet).addEventListener('input', (ev) => {
    const v = ev.target.value.trim();
    if (v) { f.emoji = [...v].slice(0, 2).join(''); paint(); }
  });
  if (!list) setTimeout(() => name.focus(), 260);
  sheet.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.emoji) { f.emoji = b.dataset.emoji; $('#ls-own', sheet).value = ''; paint(); return; }
    if (b.dataset.color) { f.color = b.dataset.color; paint(); return; }
    const act = b.dataset.act;
    if (act === 'cancel') close();
    if (act === 'save') {
      const n = name.value.trim();
      if (!n) { msg.textContent = 'Wie soll die Liste heißen?'; msg.hidden = false; name.focus(); return; }
      if (list) { store.updateList(list.id, { name: n, emoji: f.emoji, color: f.color }); close(); } else {
        const created = store.addList({ name: n, emoji: f.emoji, color: f.color });
        close(() => openList(created.id));
      }
    }
    if (act === 'up' || act === 'down') { store.moveList(list.id, act === 'up' ? -1 : 1); toast(act === 'up' ? 'Nach oben verschoben' : 'Nach unten verschoben'); }
    if (act === 'delete') {
      const count = store.tasksOf(list.id).length;
      const ok = window.confirm(`Liste „${list.name}“${count ? ` mit ${count} ${count === 1 ? 'Eintrag' : 'Einträgen'}` : ''} löschen?`);
      if (!ok) return;
      const snap = store.removeList(list.id);
      close(() => {
        closeList();
        toast('Liste gelöscht', { action: 'Rückgängig', onAction: () => store.restore(snap) });
      });
    }
  });
}

// ---- Note editor ----------------------------------------------------------------------

const NOTE_COLOR_NAMES = { '': 'Weiß', rose: 'Rosé', lilac: 'Flieder', peach: 'Pfirsich', mint: 'Minze', sky: 'Himmel', lemon: 'Zitrone' };

function openNoteEditor(note = null) {
  if (state.sheetOpen) return;
  let nid = note ? note.id : null;
  const f = note ? { title: note.title, text: note.text, color: note.color, pinned: note.pinned } : { title: '', text: '', color: prefs.get('noteColor', ''), pinned: false };
  let timer = 0;
  const save = () => {
    clearTimeout(timer);
    timer = 0;
    const empty = !f.title.trim() && !f.text.trim();
    if (!nid) {
      if (empty) return;
      nid = store.addNote(f).id;
    } else if (store.note(nid)) {
      const cur = store.note(nid);
      if (cur.title !== f.title.trim() || cur.text !== f.text.trim() || cur.color !== f.color || cur.pinned !== f.pinned) store.updateNote(nid, f);
    } else if (!empty) {
      nid = store.addNote(f).id; // deleted on another device meanwhile: keep what was typed
    }
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(save, 600); };

  const { sheet, close } = openSheet(`
    <div class="sheet-header note-head">
      <button class="link" data-act="done">${ICON.chev}<span>Gedanken</span></button>
      <span class="note-when">${note ? esc(noteDate(note)) : 'Neu'}</span>
      <div class="note-tools">
        <button class="icon-btn small${f.pinned ? ' on' : ''}" data-act="pin" aria-pressed="${f.pinned}" aria-label="Anpinnen">${ICON.pin}</button>
        <button class="icon-btn small" data-act="delete" aria-label="Notiz löschen">${ICON.trash}</button>
      </div>
    </div>
    <div class="sheet-body note-body">
      <input class="note-title-input" id="ne-title" maxlength="200" placeholder="Titel" value="${esc(f.title)}" autocomplete="off">
      <textarea class="note-text-input" id="ne-text" maxlength="20000" placeholder="Was geht dir durch den Kopf? 🌸">${esc(f.text)}</textarea>
    </div>
    <div class="note-colors" id="ne-colors">${NOTE_COLORS.map((c) => `<button type="button" data-ncolor="${c}" data-color="${c}" aria-label="${NOTE_COLOR_NAMES[c]}"></button>`).join('')}</div>`,
  {
    full: true,
    color: f.color,
    onClose: () => {
      save();
      const n = nid && store.note(nid);
      if (n && !n.title && !n.text) store.removeNote(nid); // emptied note: away with it
    },
  });

  const title = $('#ne-title', sheet);
  const text = $('#ne-text', sheet);
  const paintColor = () => {
    sheet.dataset.color = f.color;
    $$('#ne-colors button', sheet).forEach((b) => b.classList.toggle('on', b.dataset.ncolor === f.color));
  };
  paintColor();
  autosize(text);
  title.addEventListener('input', () => { f.title = title.value; later(); });
  text.addEventListener('input', () => { f.text = text.value; autosize(text); later(); });
  title.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); text.focus(); } });
  if (!note) setTimeout(() => text.focus(), 260);

  sheet.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.ncolor !== undefined) { f.color = b.dataset.ncolor; prefs.set('noteColor', f.color); paintColor(); later(); return; }
    const act = b.dataset.act;
    if (act === 'done') close();
    if (act === 'pin') {
      f.pinned = !f.pinned;
      b.classList.toggle('on', f.pinned);
      b.setAttribute('aria-pressed', String(f.pinned));
      later();
      toast(f.pinned ? 'Angepinnt 📌' : 'Nicht mehr angepinnt');
    }
    if (act === 'delete') {
      clearTimeout(timer);
      timer = 0;
      const snapNid = nid;
      f.title = '';
      f.text = '';
      nid = null; // nothing left to save on close
      close(() => {
        const snap = snapNid ? store.removeNote(snapNid) : null;
        if (snap) toast('Notiz gelöscht', { action: 'Rückgängig', onAction: () => store.restore(snap) });
      });
    }
  });
}

// ---- Search ------------------------------------------------------------------------------

function openSearch() {
  if (state.sheetOpen) return;
  const { sheet, close } = openSheet(`
    <div class="sheet-header search-head">
      <label class="search-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
        <input id="se-q" type="search" placeholder="Aufgaben und Gedanken durchsuchen" autocomplete="off" enterkeyhint="search"></label>
      <button class="link strong" data-act="done">Fertig</button>
    </div>
    <div class="sheet-body" id="se-results"><p class="footnote center">Tippe ein Wort, z. B. „Milch“ oder „Geschenk“.</p></div>`);
  const q = $('#se-q', sheet);
  const results = $('#se-results', sheet);
  const paint = () => {
    const today = store.today();
    const r = store.search(q.value);
    if (!q.value.trim()) { results.innerHTML = '<p class="footnote center">Tippe ein Wort, z. B. „Milch“ oder „Geschenk“.</p>'; return; }
    if (!r.tasks.length && !r.notes.length) { results.innerHTML = '<p class="footnote center">Nichts gefunden 🌸</p>'; return; }
    let html = '';
    if (r.tasks.length) html += `<h3 class="group-title">Aufgaben</h3><div class="tasks">${r.tasks.slice(0, 50).map((t) => taskRow(t, { showList: true, today })).join('')}</div>`;
    if (r.notes.length) html += `<h3 class="group-title">Gedanken</h3>${noteColumns(r.notes.slice(0, 50))}`;
    results.innerHTML = html;
  };
  q.addEventListener('input', paint);
  setTimeout(() => q.focus(), 200);
  sheet.addEventListener('click', (ev) => {
    if (ev.target.closest('a')) return;
    if (ev.target.closest('[data-act="done"]')) { close(); return; }
    const row = ev.target.closest('.task');
    if (row && ev.target.closest('.check')) { onCheck(row); setTimeout(paint, 500); return; }
    if (row) { const t = store.task(row.dataset.id); if (t) close(() => openTaskSheet({ task: t })); return; }
    const card = ev.target.closest('[data-note]');
    if (card) { const n = store.note(card.dataset.note); if (n) close(() => openNoteEditor(n)); }
  });
}

// ---- Settings ------------------------------------------------------------------------------

const THEME_COLORS = { light: '#fff3f8', dark: '#1f1019' };

function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme; else delete root.dataset.theme;
  $$('meta[name="theme-color"]').forEach((m) => {
    const own = (m.getAttribute('media') || '').includes('dark') ? 'dark' : 'light';
    m.setAttribute('content', THEME_COLORS[theme === 'system' ? own : theme]);
  });
}

let settingsSheet = null;
let settingsClose = null;

function openSettings() {
  if (state.sheetOpen) return;
  const { sheet, close } = openSheet(`
    <div class="sheet-header">
      <span></span>
      <h2>Einstellungen</h2>
      <button class="link strong" data-act="done">Fertig</button>
    </div>
    <div class="sheet-body">
      <h3 class="group-title">Für dich</h3>
      <div class="group"><label class="field"><span>Dein Name</span><input id="st-name" maxlength="30" placeholder="für die Begrüßung" value="${esc(prefs.get('name', ''))}" autocomplete="off"></label></div>
      <h3 class="group-title">Aussehen</h3>
      <div class="segmented" id="st-theme">${[['system', 'Automatisch'], ['light', 'Hell 🌸'], ['dark', 'Nachtblüte 🌙']].map(([v, l]) => `<button type="button" data-theme="${v}" class="${state.theme === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <h3 class="group-title">Blumen</h3>
      <div class="segmented" id="st-flowers">${FLOWER_LEVELS.map(([v, l]) => `<button type="button" data-flowers="${v}" class="${state.flowers === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <p class="footnote">Bei Wiese und Blumenmeer blüht unten eine Blumenwiese. Für jede Aufgabe, die du heute erledigst, wächst eine neue Blume dazu 🌱</p>
      <h3 class="group-title">Sync zwischen Geräten</h3>
      <div class="group" id="settings-sync"></div>
      <p class="footnote" id="sync-note"></p>
      <h3 class="group-title">Sicherung</h3>
      <div class="group">
        <button class="cell-btn" data-act="export">${ICON.down}Backup speichern</button>
        <button class="cell-btn" data-act="import">${ICON.up}Backup einspielen …</button>
      </div>
      <p class="footnote">Das Backup ist eine Datei mit allen Listen, Aufgaben und Gedanken. Beim Einspielen gewinnt je Eintrag der neuere Stand, nichts wird doppelt.</p>
      <p class="about">${ICON.flower}<span>Blümchen ${APP_VERSION}<br><small>mit 💗 gemacht</small></span></p>
    </div>`, { onClose: () => { settingsSheet = null; settingsClose = null; } });
  settingsSheet = sheet;
  settingsClose = close;
  renderSyncGroup();
  $('#st-name', sheet).addEventListener('input', (ev) => { prefs.set('name', ev.target.value.trim()); queueRender(); });
  sheet.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.theme) {
      state.theme = b.dataset.theme;
      prefs.set('theme', state.theme);
      applyTheme(state.theme);
      $$('#st-theme button', sheet).forEach((x) => x.classList.toggle('on', x === b));
      return;
    }
    if (b.dataset.flowers) {
      state.flowers = b.dataset.flowers;
      prefs.set('flowers', state.flowers);
      $$('#st-flowers button', sheet).forEach((x) => x.classList.toggle('on', x === b));
      render();
      return;
    }
    if (b.dataset.sync) { onSyncAction(b.dataset.sync); return; }
    const act = b.dataset.act;
    if (act === 'done') close();
    if (act === 'export') exportBackup();
    if (act === 'import') { const input = $('#file-input'); input.value = ''; input.click(); }
  });
  sheet.addEventListener('change', (ev) => {
    const sw = ev.target.closest('[data-sync="auto"]');
    if (!sw) return;
    const cfg = syncConfig();
    if (cfg) prefs.set('sync', { ...cfg, auto: sw.checked });
  });
}

// ---- Backup ---------------------------------------------------------------------------------

async function shareFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && window.matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(`${name} gespeichert`);
}

function exportBackup() {
  const text = encodeState(store.syncState(), { pretty: true, backup: true });
  shareFile(new Blob([text], { type: 'application/json' }), `Bluemchen_Backup_${store.today()}.json`);
}

async function importBackup(file) {
  let data;
  try {
    data = decodeState(await file.text());
  } catch (_) {
    toast('Das ist keine Blümchen-Sicherung.');
    return;
  }
  const { data: merged, fromRemote } = mergeSync(store.syncState(), data);
  store.replaceAll(merged);
  scheduleSync();
  toast(fromRemote ? `Backup eingespielt: ${fromRemote} ${fromRemote === 1 ? 'Änderung' : 'Änderungen'} 🌸` : 'Backup eingespielt, alles war schon da');
}

// ---------------------------------------------------------------------------
// Sync (private GitHub repo)

const syncConfig = () => { const c = prefs.get('sync', null); return c && c.repo && c.token ? c : null; };
let syncRunning = null;
let syncAgain = false;
let syncTimer = 0;
let syncErrorShown = false;

async function runSync({ manual = false } = {}) {
  const cfg = syncConfig();
  if (!cfg) return;
  if (syncRunning) { syncAgain = true; return; }
  state.syncing = true;
  renderSyncGroup();
  syncRunning = (async () => {
    try {
      const r = await syncOnce(cfg, store);
      prefs.set('syncStatus', { ok: true, at: Date.now() });
      if (r.fromRemote) toast(`Vom anderen Gerät übernommen: ${r.fromRemote} ${r.fromRemote === 1 ? 'Änderung' : 'Änderungen'}`);
      else if (manual) toast(r.pushed ? 'Synchronisiert 🌸' : 'Alles aktuell 🌸');
    } catch (err) {
      const msg = err instanceof SyncError ? err.message : `Sync fehlgeschlagen: ${err.message}`;
      prefs.set('syncStatus', { ok: false, at: Date.now(), msg, code: err.code || '' });
      // Automatic runs stay quiet when offline and report other problems once
      if (manual || (!syncErrorShown && err.code !== 'offline')) { toast(msg); syncErrorShown = true; }
    } finally {
      state.syncing = false;
      syncRunning = null;
      renderSyncGroup();
      if (syncAgain) { syncAgain = false; runSync(); }
    }
  })();
  await syncRunning;
}

/** After a change: sync a few seconds later, so several quick edits go out together. */
function scheduleSync() {
  const cfg = syncConfig();
  if (!cfg || cfg.auto === false) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { syncTimer = 0; runSync(); }, 3000);
}

function syncStatusText() {
  if (state.syncing) return ['läuft …', false];
  const s = prefs.get('syncStatus', null);
  if (!s) return ['noch nicht', false];
  if (!s.ok) return [s.code === 'offline' ? 'offline' : 'Fehler', true];
  const key = Day.key(new Date(s.at));
  return [key === store.today() ? `heute ${timeOf(s.at)}` : `${Day.short(key)} ${timeOf(s.at)}`, false];
}

function renderSyncGroup() {
  if (!settingsSheet) return;
  const el = $('#settings-sync', settingsSheet);
  const note = $('#sync-note', settingsSheet);
  const cfg = syncConfig();
  if (!cfg) {
    el.innerHTML = '<p class="cell-text">Gleicht Listen, Aufgaben und Gedanken zwischen iPhone und Mac ab, über ein privates GitHub-Repo. Auf Wunsch verschlüsselt.</p>'
      + `<button class="cell-btn" data-sync="setup">${ICON.sync}Einrichten …</button>`;
    note.textContent = 'Du brauchst ein privates GitHub-Repo und einen Zugangsschlüssel nur für dieses Repo (Fine-grained token, Contents: Read and write).';
    note.classList.remove('sync-err');
    return;
  }
  const [status, isErr] = syncStatusText();
  const s = prefs.get('syncStatus', null);
  el.innerHTML = `<div class="cell"><span>Repo</span><span class="v ell">${esc(cfg.repo)}</span></div>
    <div class="cell"><span>Zuletzt</span><span class="v${isErr ? ' sync-err' : ''}">${status}</span></div>
    <div class="cell"><span>Verschlüsselt</span><span class="v">${cfg.pass ? 'ja 🔒' : 'nein'}</span></div>
    <label class="cell"><span>Automatisch</span><input type="checkbox" class="switch" data-sync="auto"${cfg.auto === false ? '' : ' checked'}></label>
    <button class="cell-btn" data-sync="now"${state.syncing ? ' disabled' : ''}>${ICON.sync}Jetzt synchronisieren</button>
    <button class="cell-btn" data-sync="setup">${ICON.pen}Ändern …</button>
    <button class="cell-btn danger" data-sync="off">${ICON.close}Auf diesem Gerät trennen</button>`;
  note.textContent = s && !s.ok && s.code !== 'offline' ? s.msg
    : 'Automatisch heißt: beim Öffnen der App und kurz nach jeder Änderung. Der Schlüssel bleibt nur auf diesem Gerät.';
  note.classList.toggle('sync-err', !!(s && !s.ok && s.code !== 'offline'));
}

function onSyncAction(a) {
  if (a === 'setup') { if (settingsClose) settingsClose(openSyncSetup); else openSyncSetup(); }
  if (a === 'now') runSync({ manual: true });
  if (a === 'off' && window.confirm('Sync auf diesem Gerät trennen? Deine Einträge bleiben hier und im Repo, nur der Schlüssel wird hier gelöscht.')) {
    prefs.set('sync', null);
    prefs.set('syncStatus', null);
    renderSyncGroup();
    toast('Sync getrennt');
  }
}

function openSyncSetup() {
  if (state.sheetOpen) return;
  const old = syncConfig();
  const { sheet, close } = openSheet(`
    <div class="sheet-header">
      <button class="link" data-act="cancel">Abbrechen</button>
      <h2>Sync einrichten</h2>
      <button class="link strong" data-act="connect">Verbinden</button>
    </div>
    <div class="sheet-body">
      <h3 class="group-title">Privates Repo</h3>
      <div class="group"><label class="field"><span>Repo</span><input class="wide" id="sy-repo" placeholder="name/blume-daten" autocapitalize="off" autocorrect="off" spellcheck="false" value="${old ? esc(old.repo) : ''}"></label></div>
      <p class="footnote">Dein GitHub-Name und der Name des privaten Repos, z. B. „maxi/blume-daten“.</p>
      <h3 class="group-title">Zugangsschlüssel</h3>
      <div class="group"><label class="field"><span>Schlüssel</span><input class="wide" id="sy-token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${old ? 'gespeichert' : 'github_pat_…'}"></label></div>
      <p class="footnote">Erzeugst du auf github.com unter Settings → Developer settings → Fine-grained tokens: nur für dieses Repo, mit „Contents: Read and write“. Er bleibt nur auf diesem Gerät gespeichert.${old ? ' Leer lassen = gespeicherten behalten.' : ''}</p>
      <h3 class="group-title">Verschlüsselung (optional)</h3>
      <div class="group"><label class="field"><span>Passwort</span><input class="wide" id="sy-pass" type="password" autocomplete="new-password" placeholder="${old && old.pass ? 'gespeichert' : 'leer = ohne'}"></label></div>
      <p class="footnote">Mit Passwort liegt die Datei verschlüsselt im Repo, auch GitHub kann sie nicht lesen. Auf jedem Gerät das gleiche Passwort eingeben und gut merken: Ohne Passwort ist die Datei im Repo nicht mehr lesbar, die Daten auf deinen Geräten bleiben aber.</p>
      <p class="hint" id="sy-msg" hidden></p>
    </div>`);
  const msg = $('#sy-msg', sheet);
  const show = (t) => { msg.textContent = t; msg.hidden = !t; };
  sheet.addEventListener('click', async (ev) => {
    const act = ev.target.closest('[data-act]');
    if (!act) return;
    if (act.dataset.act === 'cancel') { close(); return; }
    if (act.dataset.act !== 'connect') return;
    const repo = $('#sy-repo', sheet).value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '');
    const token = $('#sy-token', sheet).value.trim() || (old && old.repo === repo ? old.token : '');
    const pass = $('#sy-pass', sheet).value || (old && old.repo === repo ? old.pass || '' : '');
    if (!validRepo(repo)) { show('Bitte das Repo als „name/repo“ eingeben.'); return; }
    if (!token) { show('Bitte den Zugangsschlüssel einfügen.'); return; }
    act.disabled = true;
    show('Verbinde …');
    try {
      await checkRepo({ repo, token });
    } catch (err) {
      act.disabled = false;
      show(err instanceof SyncError ? err.message : `Verbindung fehlgeschlagen: ${err.message}`);
      return;
    }
    prefs.set('sync', { repo, token, pass, auto: old ? old.auto !== false : true });
    prefs.set('syncStatus', null);
    syncErrorShown = false;
    close();
    await runSync({ manual: true });
  });
}

// ---------------------------------------------------------------------------
// Misc

let toastTimer = null;
function toast(text, { action = '', onAction = null } = {}) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.toggle('has-action', !!action);
  if (action) {
    const b = document.createElement('button');
    b.textContent = action;
    b.addEventListener('click', () => { el.classList.remove('show'); if (onAction) onAction(); }, { once: true });
    el.append(b);
  }
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 5000 : 2200);
}

let persistAsked = false;
function requestPersist() {
  if (persistAsked) return;
  persistAsked = true;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

function updateAddSend() {
  $('#add-send').hidden = !$('#add-input').value.trim();
}

function submitAdd() {
  const input = $('#add-input');
  const lid = state.listId;
  if (!lid || !input.value.trim()) return;
  const added = store.addTasks(lid, input.value);
  input.value = '';
  autosize(input);
  updateAddSend();
  input.focus();
  burst($('.add-plus'), 8);
  if (added.length > 1) toast(`${added.length} Einträge hinzugefügt 🌸`);
}

function setupEvents() {
  $$('.tabbar button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $$('[data-open="search"]').forEach((b) => b.addEventListener('click', openSearch));
  $$('[data-open="settings"]').forEach((b) => b.addEventListener('click', openSettings));
  $('#fab').addEventListener('click', () => {
    if (state.tab === 'notes') openNoteEditor();
    else openTaskSheet({ due: state.tab === 'today' ? store.today() : '' });
  });
  $('#list-back').addEventListener('click', closeList);
  $('#list-menu').addEventListener('click', () => { const l = store.list(state.listId); if (l) openListSheet(l); });

  // Rows, cards and folds in all tabs
  $('#app').addEventListener('click', (ev) => {
    if (ev.target.closest('a')) return;
    const row = ev.target.closest('.task');
    if (row && ev.target.closest('button.check')) { onCheck(row); return; }
    if (row && ev.target.closest('[data-edit]')) { const t = store.task(row.dataset.id); if (t) openTaskSheet({ task: t }); return; }
    const foldBtn = ev.target.closest('[data-fold]');
    if (foldBtn) { const k = foldBtn.dataset.fold; state.folds[k] = !(foldBtn.getAttribute('aria-expanded') === 'true'); render(); return; }
    const clear = ev.target.closest('[data-clear-done]');
    if (clear) {
      const snap = store.clearDone(clear.dataset.clearDone);
      if (snap) toast(`${snap.tasks.length} erledigte gelöscht`, { action: 'Rückgängig', onAction: () => store.restore(snap) });
      return;
    }
    const card = ev.target.closest('[data-list]');
    if (card) { openList(card.dataset.list); return; }
    if (ev.target.closest('[data-new-list]')) { openListSheet(); return; }
    const note = ev.target.closest('[data-note]');
    if (note) { const n = store.note(note.dataset.note); if (n) openNoteEditor(n); }
  });

  // Quick add in a list: Enter adds, pasted lines become several entries
  const input = $('#add-input');
  input.addEventListener('input', () => { autosize(input); updateAddSend(); });
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); submitAdd(); }
  });
  $('#add-form').addEventListener('submit', (ev) => { ev.preventDefault(); submitAdd(); });

  wide.addEventListener('change', () => { if (state.tab === 'notes') renderNotes(); });
  $('#file-input').addEventListener('change', (ev) => { const f = ev.target.files[0]; if (f) importBackup(f); });

  window.addEventListener('popstate', () => {
    if (state.listId && !(history.state && history.state.list)) { state.listId = null; render(); }
  });

  // While typing on the phone the tab bar would sit on top of the keyboard: hide it
  document.addEventListener('focusin', (ev) => {
    if (ev.target.matches('input:not([type="checkbox"]):not([type="file"]), textarea')) document.body.classList.add('typing');
  });
  document.addEventListener('focusout', () => setTimeout(() => {
    const a = document.activeElement;
    if (!a || !a.matches('input:not([type="checkbox"]), textarea')) document.body.classList.remove('typing');
  }, 60));
}

function init() {
  applyTheme(state.theme);
  garden = createGarden($('#garden'), { tabbar: $('#tabbar'), wide });
  setupEvents();

  store.onChange((origin) => {
    if (origin !== 'sync') { scheduleSync(); requestPersist(); }
    queueRender();
  });

  render();
  if (store.error) window.alert(store.error);

  const cfg = syncConfig();
  if (cfg && cfg.auto !== false) setTimeout(() => runSync(), 600);

  // New day while the app stayed open: re-render; coming back: fetch changes
  let lastDay = store.today();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') {
      // Going to the background: send pending changes now
      if (syncTimer) { clearTimeout(syncTimer); syncTimer = 0; runSync(); }
      return;
    }
    const c = syncConfig();
    if (c && c.auto !== false) runSync();
    if (store.today() !== lastDay) { lastDay = store.today(); render(); }
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
