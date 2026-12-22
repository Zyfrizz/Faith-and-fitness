// Faith & Fitness: the whole user interface.
// The app renders HTML strings from the current state and handles clicks
// through `data-act` attributes, so there is no framework to learn.
import { load, save, todayKey, addDays, parseKey, weekdayIndex, exportJson, importJson, defaultState } from './store.js?v=1.11';
import { buildPlan, mergePlan, keyOf, sortBlocks, newBlock, formatTime, toMinutes, toHM, DAY_NAMES, DAY_SHORT } from './plan.js?v=1.11';
import { VERSES, QUOTES, REFLECTION_PROMPTS, VERSE_PROMPTS, PREMADE, premadeItem, AREAS, FULL_BODY_CATEGORIES, EQUIPMENT, THEMES, readingFor, readingChapters, bookFile, chapterName, BOOKS, customPlanDays } from './content.js?v=1.11';

const IMAGE_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

let S = load();
let EX = [];
let EX_BY_ID = new Map();

const today = () => todayKey();
const ui = {
  tab: 'today', view: S.setupDone ? null : 'welcome', sheet: null,
  wtab: 'lib', q: '', eq: 'mine', area: 'all', sub: 'all', preArea: 'all', preEq: 'all', exLimit: 40, draft: [], editor: null, picking: false,
  pday: weekdayIndex(today()), assignDay: weekdayIndex(today()),
  progView: 'week', monthOff: 0, quoteIdx: 0, customOpen: {}, typed: {}, resetArmed: false, toast: ''
};

// ---------- helpers ----------
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Bump this, the ?v= tags in index.html and the imports, and VERSION in sw.js when releasing, so browsers load the new files.
const APP_VERSION = '1.11';
const persist = () => save(S);
const set = patch => { Object.assign(ui, patch); render(); };
const update = fn => { fn(S); persist(); render(); };
const dayOfYear = key => { const d = parseKey(key); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); };
const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);
const faith = () => S.mode !== 'motivation';
const motivation = () => S.mode !== 'faith';
const ensurePlan = () => { if (!S.plan) { S.plan = buildPlan(S.goals, S.mode); persist(); } return S.plan; };
const exName = id => EX_BY_ID.get(id)?.name || id.replace(/_/g, ' ');
const icon = {
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  filter: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  up: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>'
};
const chip = (label, on, act, arg = '', extra = '') =>
  `<button class="chip${on ? ' on' : ''}" aria-pressed="${on}" data-act="${act}" data-arg="${esc(arg)}" ${extra}>${esc(label)}</button>`;
const seg = (items, cols) =>
  `<div class="seg" style="grid-template-columns: repeat(${cols}, minmax(0, 1fr))">${items.map(([label, on, act, arg]) =>
    `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-act="${act}" data-arg="${esc(arg)}">${esc(label)}</button>`).join('')}</div>`;

function toastMsg(msg) {
  ui.toast = msg; render();
  clearTimeout(toastMsg.t);
  toastMsg.t = setTimeout(() => { ui.toast = ''; render(); }, 2200);
}

// ---------- workouts ----------
function allWorkouts() {
  return [...S.workouts.map(w => ({ ...w, mine: true })), ...PREMADE.map(p => ({ id: p.id, name: p.name, items: p.items.map(premadeItem) }))];
}
const workoutById = id => allWorkouts().find(w => w.id === id);
function defaultWorkoutFor(key) {
  const have = S.goals.equipment;
  const fits = PREMADE.filter(p => p.equipment.some(e => have.includes(e)));
  const pool = fits.length ? fits : PREMADE;
  return workoutById(pool[dayOfYear(key) % pool.length].id);
}
function workoutForBlock(block, key) {
  return (block.workoutId && workoutById(block.workoutId)) || defaultWorkoutFor(key);
}

// ---------- today ----------
function itemsFor(key) {
  const plan = ensurePlan();
  return sortBlocks(plan[weekdayIndex(key)]).filter(b => b.kind !== 'work').map(b => {
    let note = '', label = b.label;
    if (b.kind === 'bible') {
      if (key === today()) { const due = readingsDue(); note = due.length ? readingLabel(due[0]) : `Caught up: ${readingLabel(Math.max(0, daysBetween(readingState().start, key)))}`; }
      else note = readingFor(S.goals.readingPlan, Math.max(0, daysBetween(readingState().start, key)), planDef());
    }
    if (b.kind === 'workout') { const w = workoutForBlock(b, key); label = `Workout: ${w.name}`; note = `${w.items.length} exercises`; }
    return { id: b.id, kind: b.kind, label, area: b.area, note, time: b.time };
  });
}

// ---------- bible text ----------
// Each book is a separate file, loaded the first time it is opened.
const BIBLE = new Map();
function loadBook(book) {
  if (BIBLE.has(book)) return;
  BIBLE.set(book, null);
  fetch(bookFile(book)).then(r => r.json()).then(d => { BIBLE.set(book, d); render(); })
    .catch(() => { BIBLE.delete(book); });
}
function readSheet(n) {
  n = Number(n);
  const chapters = readingChapters(S.goals.readingPlan, n, planDef());
  const isRead = readingState().read.includes(n);
  const text = chapters.map(([book, ch]) => {
    loadBook(book);
    const data = BIBLE.get(book);
    const verses = data ? data[ch - 1] : null;
    return `<section class="chapter" aria-label="${esc(chapterName(book, ch))}"><h3>${esc(chapterName(book, ch))}</h3>
      ${verses ? `<p class="scripture">${verses.map((v, i) => `<sup>${i + 1}</sup>${esc(v)}`).join(' ')}</p>` : '<p class="muted">Loading\u2026</p>'}</section>`;
  }).join('');
  return sheetWrap(`<button class="back" data-act="openBible">${icon.back}Back</button>
    <div class="label">Day ${n + 1} \u00b7 King James Version</div><h2>${esc(readingLabel(n))}</h2>
    ${chapters.length ? text : `<p class="body">Open ${esc(S.goals.readingPlan)} in your Bible, then mark it read here.</p>`}
    ${isRead ? '<p class="muted" data-testid="read-done">\u2713 Marked read</p>' : `<button class="btn" data-act="readOne" data-arg="${n}" data-next="bible">Mark read</button>`}`);
}

// ---------- bible reading progress ----------
// Readings wait for you: a missed day stays on your list until you mark it read.
function readingState() {
  const plan = S.goals.readingPlan;
  if (!S.reading[plan]) {
    // The first plan starts on setup day. A plan you switch to later starts the day you pick it.
    const first = !Object.keys(S.reading).length;
    const start = first && S.planStart ? S.planStart : today();
    const read = [];
    // Older saves: count past days where the Bible task was checked.
    if (first) Object.entries(S.days).forEach(([k, rec]) => {
      const it = rec.items?.find(i => i.kind === 'bible');
      if (it && rec.done[it.id] && !rec.reads) read.push(Math.max(0, daysBetween(start, k)));
    });
    S.reading[plan] = { start, read: [...new Set(read)] };
  }
  return S.reading[plan];
}
// Readings due up to today that are not read yet, oldest first.
function readingsDue(key = today()) {
  const st = readingState();
  const upTo = Math.max(0, daysBetween(st.start, key));
  const due = [];
  for (let n = 0; n <= upTo; n++) if (!st.read.includes(n)) due.push(n);
  return due;
}
const planDef = () => (S.goals.customPlans || {})[S.goals.readingPlan];
const readingLabel = n => readingFor(S.goals.readingPlan, n, planDef());
function behindText(due) {
  const behind = due.length - (due.includes(Math.max(0, daysBetween(readingState().start, today()))) ? 1 : 0);
  return behind > 0 ? `${behind} day${behind > 1 ? 's' : ''} behind` : '';
}
function markRead(n) {
  const st = readingState();
  if (!st.read.includes(n)) st.read.push(n);
  const rec = dayRecord(today());
  (rec.reads ||= []).push(n);
}
function unmarkLastRead() {
  const rec = dayRecord(today());
  const n = rec.reads?.pop();
  if (n === undefined) return;
  const st = readingState();
  st.read = st.read.filter(x => x !== n);
}
// The Bible task counts as done once you are caught up.
function syncBibleDone(rec, items) {
  const it = items.find(i => i.kind === 'bible');
  if (it) rec.done[it.id] = readingsDue().length === 0;
}

function dayRecord(key) {
  if (!S.days[key]) S.days[key] = { done: {}, answers: {}, items: [] };
  return S.days[key];
}

// Keeps a copy of today's list so Progress can show past days even after the Plan changes.
function syncToday() {
  const key = today();
  const rec = dayRecord(key);
  const items = itemsFor(key).map(({ id, kind, label, area, note, time }) => ({ id, kind, label, area, note, time }));
  const wasDone = JSON.stringify(rec.done);
  syncBibleDone(rec, items);
  if (JSON.stringify(items) !== JSON.stringify(rec.items) || wasDone !== JSON.stringify(rec.done)) { rec.items = items; persist(); }
  return { rec, items };
}

const pickDaily = (list, key) => list[dayOfYear(key) % list.length];

function viewToday() {
  const { rec, items } = syncToday();
  const done = items.filter(i => rec.done[i.id]).length;
  const circ = 2 * Math.PI * 26, frac = items.length ? done / items.length : 0;
  const key = today();
  const showQuote = S.mode === 'motivation' || (S.mode === 'both' && ui.quoteIdx === 1);
  const q = showQuote ? pickDaily(QUOTES, key) : pickDaily(VERSES, key);
  const dateLabel = parseKey(key).toLocaleDateString(undefined, { weekday: 'long' });
  return `<main class="screen" aria-label="Today">
    <div class="row-between"><span class="muted">${S.mode === 'motivation' ? 'Mindset &amp; Fitness' : 'Faith &amp; Fitness'}</span>
      <button class="icon-btn" data-act="openSettings" aria-label="Settings">${icon.gear}</button></div>
    <div class="row-between">
      <div><h1>${esc(dateLabel)}</h1><div class="muted" data-testid="done-count">${done} of ${items.length} done</div></div>
      <svg class="ring" width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="${done} of ${items.length} done">
        <circle cx="32" cy="32" r="26" fill="none" stroke="var(--line)" stroke-width="7"/>
        <circle cx="32" cy="32" r="26" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(circ * frac).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 32 32)"/>
      </svg>
    </div>
    <section class="card quote-card" aria-label="${showQuote ? 'Quote of the day' : 'Verse of the day'}">
      <div class="row-between"><span class="label">${showQuote ? 'Quote of the day' : 'Verse of the day'}</span>
        ${S.mode === 'both' ? `<span class="chips">${chip('Verse', !showQuote, 'quoteIdx', 0)}${chip('Quote', showQuote, 'quoteIdx', 1)}</span>` : ''}</div>
      <div class="quote-text">\u201c${esc(q.text)}\u201d</div>
      <div class="muted small">${esc(q.ref)}${showQuote ? '' : ' (KJV)'}</div>
    </section>
    <div class="list" role="list">
      ${items.map(i => { const d = !!rec.done[i.id]; return `<div class="task" role="listitem">
        <button class="check" data-act="toggleDone" data-arg="${esc(i.id)}" aria-label="${d ? 'Unmark' : 'Mark'} ${esc(i.label)}" aria-pressed="${d}"><span class="box${d ? ' on' : ''}">${d ? '\u2713' : ''}</span></button>
        <button class="open" data-act="openTask" data-arg="${esc(i.id)}"><span class="${d ? 'done-text' : ''}">${S.showTimes && i.time ? `<span class="task-time" data-testid="task-time">${formatTime(i.time)}</span>` : ''}${esc(i.label)}${i.kind === 'bible' && behindText(readingsDue()) ? ` <span class="behind" data-testid="behind">${behindText(readingsDue())}</span>` : ''}</span><span style="display:flex;align-items:center;gap:8px"><span class="area">${esc(i.area)}</span>${icon.chev}</span></button>
      </div>`; }).join('')}
      ${items.length ? '' : '<p class="muted">Nothing planned today. Add blocks in Plan.</p>'}
    </div>
    <button class="ask" data-act="openAsk">Ask</button>
  </main>`;
}

function taskSheet(id) {
  const key = today();
  const { rec, items } = syncToday();
  const item = items.find(i => i.id === id);
  if (!item) return '';
  const d = !!rec.done[id];
  let body = '';
  if (item.kind === 'bible') {
    const due = readingsDue();
    const bt = behindText(due);
    body = due.length
      ? `<p class="body">${bt ? `You're <strong>${bt}</strong>. Read these in order to catch up:` : "Today's reading:"} <span class="muted">Tap a reading to read it here.</span></p>
        <div class="list">${due.map(n => `<div class="hist-item row-between"><span><button class="link-btn" data-act="openRead" data-arg="${n}"><strong>${esc(readingLabel(n))}</strong></button><br><span class="muted small">Day ${n + 1}${n === due[due.length - 1] && !bt.startsWith(String(due.length)) ? ', today' : ''}</span></span>
          <button class="btn secondary" style="min-height:36px" data-act="readOne" data-arg="${n}" aria-label="Mark ${esc(readingLabel(n))} read">Mark read</button></div>`).join('')}</div>
        <p class="muted small">Plan: ${esc(S.goals.readingPlan)}</p>`
      : `<p class="body" data-testid="caught-up">\u2713 You're caught up. Today's reading is done.</p><p class="muted small">Plan: ${esc(S.goals.readingPlan)}</p>`;
  }
  if (item.kind === 'prayer') body = '<p class="body">Take a few quiet minutes to pray.</p>';
  if (item.kind === 'workout') {
    const block = ensurePlan()[weekdayIndex(key)].find(b => b.id === id);
    const w = workoutForBlock(block, key);
    body = `<div class="list">${w.items.map(it => `<div class="hist-item"><span><strong>${esc(exName(it.exId))}</strong><br><span class="muted">${repsText(it)}${it.weight ? `, ${it.weight} lb` : ''}, rest ${it.rest} sec</span></span></div>`).join('')}</div>
      <button class="btn secondary" data-act="goWorkouts">Change workout</button>`;
  }
  if (item.kind === 'skill') body = `<p class="body">Practice ${esc(item.label)} for about 30 minutes.</p>`;
  if (item.kind === 'reflection') {
    const parts = [];
    if (faith()) {
      const v = pickDaily(VERSES, key);
      parts.push(`<div class="card quote-card"><div class="label">Verse of the day</div><div class="body">\u201c${esc(v.text)}\u201d</div><span class="muted small">${esc(v.ref)} (KJV)</span></div>
        <label class="field"><span>${esc(pickDaily(VERSE_PROMPTS, key))}</span>
        <textarea class="input" data-in="answer" data-arg="reflectionVerse" data-key="answer-reflectionVerse">${esc(rec.answers.reflectionVerse || '')}</textarea></label>`);
    }
    if (motivation()) {
      const q = pickDaily(QUOTES, key);
      parts.push(`<div class="card quote-card"><div class="label">Quote of the day</div><div class="body">\u201c${esc(q.text)}\u201d</div><span class="muted small">${esc(q.ref)}</span></div>
        <label class="field"><span>${esc(pickDaily(REFLECTION_PROMPTS, key))}</span>
        <textarea class="input" data-in="answer" data-arg="reflection" data-key="answer-reflection">${esc(rec.answers.reflection || '')}</textarea></label>`);
    }
    body = parts.join('');
  }
  if (item.kind === 'review') {
    const e = rec.answers.energy || 0;
    body = `<p class="body">How did today go?</p>
      <div class="field"><span>Energy</span><div class="chips">${[1, 2, 3, 4, 5].map(n => chip(String(n), e === n, 'energy', n)).join('')}</div></div>
      <label class="field"><span>One win from today</span>
      <textarea class="input" data-in="answer" data-arg="review" data-key="answer-review">${esc(rec.answers.review || '')}</textarea></label>`;
  }
  if (item.kind === 'custom') body = '<p class="body">Your own block.</p>';
  return sheetWrap(`<div class="label">${esc(item.area)}</div><h2>${esc(item.label)}</h2>${body}
    ${item.kind === 'bible' && readingsDue().length ? '' : `<button class="btn" data-act="toggleDone" data-arg="${esc(id)}" data-close="1">${d ? 'Mark not done' : 'Mark done'}</button>`}`);
}

// ---------- plan ----------
function viewPlan() {
  const plan = ensurePlan();
  const blocks = sortBlocks(plan[ui.pday]);
  const addOpts = [['workout', 'Workout', 'Body'], ...(faith() ? [['bible', 'Bible reading', 'Spirit'], ['prayer', 'Prayer', 'Spirit']] : []),
    ['reflection', 'Reflection', motivation() ? 'Mindset' : 'Spirit'], ['skill', 'Skill practice', 'Mind']];
  const mine = S.customBlocks || [];
  const editing = !!ui.editBlocks;
  return `<main class="screen" aria-label="Plan">
    <div class="row-between"><h1>Plan</h1><button class="btn secondary" style="min-height:40px" data-act="openGoals" data-arg="plan">Edit goals</button></div>
    <div class="days">${DAY_NAMES.map((n, i) => `<button class="${ui.pday === i ? 'on' : ''}" data-act="pday" data-arg="${i}" aria-label="${n}" aria-pressed="${ui.pday === i}"><span style="font-size:13px;font-weight:600">${DAY_SHORT[i]}</span><span style="font-size:11px;opacity:.75">${plan[i].length}</span></button>`).join('')}</div>
    <div class="row-between"><strong>${DAY_NAMES[ui.pday]}${ui.pday === weekdayIndex(today()) ? ' (today)' : ''}</strong><span class="muted small">Tap a time to change it</span></div>
    <div class="list">
      ${blocks.map(b => `<div class="block"><button class="time" data-act="openBlock" data-arg="${esc(b.id)}" aria-label="Change time for ${esc(b.label)}">${formatTime(b.time)}</button>
        <span style="flex:1;padding-left:14px;display:flex;flex-direction:column"><span>${esc(b.kind === 'workout' && b.workoutId ? 'Workout: ' + (workoutById(b.workoutId)?.name || '') : b.label)}</span><span class="area">${esc(b.area)}</span></span>
        <button class="icon-btn" data-act="removeBlock" data-arg="${esc(b.id)}" aria-label="Remove ${esc(b.label)}" style="font-size:22px;color:var(--quiet)">\u00d7</button></div>`).join('')}
      ${blocks.length ? '' : '<p class="muted">Nothing planned for this day.</p>'}
    </div>
    <div class="row-between"><span class="muted small">Add a block</span>${mine.length ? `<button class="btn link" style="min-height:32px" data-act="editBlocks">${editing ? 'Done' : 'Edit my blocks'}</button>` : ''}</div>
    <div class="chips" aria-label="Add a block">${editing ? '' : addOpts.map(([kind, label, area]) => `<button class="chip" data-act="addBlock" data-arg="${kind}|${label}|${area}">+ ${label}</button>`).join('')}
      ${mine.map((n, i) => editing
        ? `<span class="chip on" style="display:inline-flex;align-items:center;gap:6px">${esc(n)}<button class="chip-x" data-act="deleteCustomBlock" data-arg="${i}" aria-label="Delete ${esc(n)}">\u00d7</button></span>`
        : `<button class="chip" data-act="addCustomBlock" data-arg="${i}">+ ${esc(n)}</button>`).join('')}
      ${editing ? (mine.length ? '' : '<span class="muted small">No saved blocks.</span>') : `<button class="chip custom" data-act="toggleCustom" data-arg="block">${ui.customOpen.block ? 'Cancel' : '+ Custom'}</button>`}</div>
    ${editing ? '<p class="muted small" style="margin:0">Deleting a saved block only removes it from this list. Blocks already in your Plan stay until you remove them.</p>' : ''}
    ${ui.customOpen.block && !editing ? `<div style="display:flex;gap:6px"><label style="flex:1;display:flex"><span class="sr-only">Block name, like Dinner</span>
      <input class="input" placeholder="Block name, like Dinner" value="${esc(ui.typed.block || '')}" data-in="typed" data-arg="block" data-key="typed-block"></label>
      <button class="btn" style="min-height:44px" data-act="addCustom" data-arg="block">Add</button></div>` : ''}
    <button class="btn secondary" data-act="copyDay">Copy ${DAY_NAMES[ui.pday]} to other weekdays</button>
  </main>`;
}

function blockSheet(id) {
  const b = ensurePlan()[ui.pday].find(x => x.id === id);
  if (!b) return '';
  return sheetWrap(`<div class="label">${DAY_NAMES[ui.pday]} \u00b7 ${esc(b.area)}</div><h2>${esc(b.label)}</h2>
    ${b.kind === 'custom' ? `<label class="field"><span>Name</span><input class="input" value="${esc(b.label)}" data-in="blockName" data-arg="${esc(id)}" data-key="block-name"></label>` : ''}
    <label class="field"><span>Start time (type it or use the picker)</span>
      <input class="input" type="time" style="font-size:20px;font-weight:600;min-height:52px" value="${esc(b.time)}" data-in="blockTime" data-arg="${esc(id)}" data-key="block-time"></label>
    <button class="btn" data-act="closeSheet">Done</button>
    <button class="btn secondary" data-act="removeBlock" data-arg="${esc(id)}" data-close="1">Remove this block</button>`);
}

// ---------- custom reading plan builder ----------
const draftPlan = () => (ui.planDraft ||= { from: 'John', to: 'John', perDay: 1, name: '' });
const autoPlanName = d => `${d.from === d.to ? d.from : `${d.from} to ${d.to}`}, ${d.perDay} a day`;
function planBuilder() {
  const d = draftPlan();
  const opts = (sel, from = 0) => BOOKS.slice(from).map(b => `<option${b === sel ? ' selected' : ''}>${esc(b)}</option>`).join('');
  const days = customPlanDays(d);
  return `<div class="card plain" style="display:flex;flex-direction:column;gap:10px" aria-label="Build a reading plan">
    <strong>Build your own plan</strong>
    <div class="chips">${chip('Old Testament', d.from === 'Genesis' && d.to === 'Malachi', 'planRange', 'Genesis|Malachi')}${chip('New Testament', d.from === 'Matthew' && d.to === 'Revelation', 'planRange', 'Matthew|Revelation')}${chip('Gospels', d.from === 'Matthew' && d.to === 'John', 'planRange', 'Matthew|John')}</div>
    <div style="display:flex;gap:8px"><label class="field" style="flex:1"><span>From</span><select class="input" data-in="planDraft" data-arg="from" data-key="plan-from">${opts(d.from)}</select></label>
      <label class="field" style="flex:1"><span>To</span><select class="input" data-in="planDraft" data-arg="to" data-key="plan-to">${opts(d.to, BOOKS.indexOf(d.from))}</select></label></div>
    <div class="field"><span>Chapters a day</span><div class="chips">${[1, 2, 3, 4, 5].map(n => chip(String(n), d.perDay === n, 'planPerDay', n)).join('')}</div></div>
    <label class="field"><span>Name (optional)</span><input class="input" placeholder="${esc(autoPlanName(d))}" value="${esc(d.name)}" data-in="planDraft" data-arg="name" data-key="plan-name"></label>
    <p class="muted small" style="margin:0" data-testid="plan-days">Takes ${days} day${days === 1 ? '' : 's'}. The chapters show right in the app.</p>
    <button class="btn" data-act="addPlan">Add plan</button></div>`;
}

// ---------- goals ----------
function viewGoals() {
  const G = S.goals;
  const group = (title, area, inner) => `<section class="field" aria-label="${esc(title)}"><div class="row-between"><strong>${esc(title)}</strong><span class="muted small">${esc(area)}</span></div>${inner}</section>`;
  const custom = (key, placeholder) => ui.customOpen[key] ? `<div style="display:flex;gap:6px"><label style="flex:1;display:flex"><span class="sr-only">${esc(placeholder)}</span>
      <input class="input" placeholder="${esc(placeholder)}" value="${esc(ui.typed[key] || '')}" data-in="typed" data-arg="${key}" data-key="typed-${key}"></label>
      <button class="btn" style="min-height:44px" data-act="addCustom" data-arg="${key}">Add</button></div>` : '';
  const customChip = key => `<button class="chip custom" data-act="toggleCustom" data-arg="${key}">${ui.customOpen[key] ? 'Cancel' : '+ Custom'}</button>`;
  const welcome = !S.setupDone;
  return `<main class="screen" aria-label="Goals">
    ${welcome ? '' : `<button class="back" data-act="closeGoals">${icon.back}Back</button>`}
    <div><h1>${welcome ? 'Set your goals' : 'Goals'}</h1><p class="muted" style="margin:6px 0 0">What you want to work on. The app builds your weekly Plan from these answers.</p></div>
    ${faith() ? group('Bible reading plan', 'Spirit', `<div class="chips">${G.readingPlans.map(p => chip(p, G.readingPlan === p, 'goal', 'readingPlan|' + p)).join('')}${customChip('plan')}</div>${ui.customOpen.plan ? planBuilder() : ''}`) : ''}
    ${faith() ? group('Daily prayer time', 'Spirit', `<div class="chips">${chip('Yes', G.prayer, 'goalBool', 'prayer|1')}${chip('No', !G.prayer, 'goalBool', 'prayer|0')}</div>`) : ''}
    ${group('Daily reflection', faith() && !motivation() ? 'Spirit' : 'Mindset', `<div class="chips">${chip('Yes', G.reflection, 'goalBool', 'reflection|1')}${chip('No', !G.reflection, 'goalBool', 'reflection|0')}</div>`)}
    ${group('Workouts per week', 'Body', `<div class="chips">${[1, 2, 3, 4, 5, 6].map(n => chip(String(n), G.workoutsPerWeek === n, 'goalNum', 'workoutsPerWeek|' + n)).join('')}</div>`)}
    ${group('Best time to work out', 'Body', `<div class="chips">${[['morning', 'Morning'], ['lunch', 'Lunch'], ['evening', 'Evening']].map(([k, n]) => chip(n, G.workoutTime === k, 'goal', 'workoutTime|' + k)).join('')}</div>`)}
    ${group('Workout length', 'Body', `<div class="chips">${[20, 35, 50].map(n => chip(n + ' min', G.workoutLength === n, 'goalNum', 'workoutLength|' + n)).join('')}</div>`)}
    ${group('Equipment you have', 'Body', `<div class="chips">${EQUIPMENT.map(([k, n]) => chip(n, G.equipment.includes(k), 'goalToggle', 'equipment|' + k)).join('')}</div>`)}
    ${group('Skills to practice', 'Mind', `<div class="chips">${G.skillOptions.map(s => chip(s, G.skills.includes(s), 'goalToggle', 'skills|' + s)).join('')}${customChip('skill')}</div>${custom('skill', 'Your own skill, like Piano')}`)}
    ${group('Work schedule', 'Your time', `<div class="list" style="gap:6px">${G.work.map((w, i) => `<div class="work-row"><span class="day">${DAY_NAMES[i].slice(0, 3)}</span>
      <button class="toggle${w.on ? ' on' : ''}" data-act="workToggle" data-arg="${i}" aria-pressed="${w.on}" aria-label="${DAY_NAMES[i]}: ${w.on ? 'working' : 'day off'}">${w.on ? 'Work' : 'Off'}</button>
      ${w.on ? `<input type="time" aria-label="${DAY_NAMES[i]} start" value="${esc(w.start)}" data-in="work" data-arg="${i}|start" data-key="work-${i}-s"><span class="muted small">to</span>
      <input type="time" aria-label="${DAY_NAMES[i]} end" value="${esc(w.end)}" data-in="work" data-arg="${i}|end" data-key="work-${i}-e">` : '<span class="muted small">Not working</span>'}</div>`).join('')}
      <button class="btn secondary" style="min-height:40px;align-self:flex-start;font-size:13px" data-act="copyWork">Copy first work day's hours to all work days</button></div>`)}
    ${group('Rest days (pick any)', 'Your time', `<div class="chips">${DAY_SHORT.map((n, i) => chip(n, G.restDays.includes(i), 'restToggle', i, `aria-label="${DAY_NAMES[i]}"`)).join('')}</div>`)}
    <button class="btn" data-act="rebuild">${welcome ? 'Build my Plan' : 'Save and update my Plan'}</button>
    <p class="muted small" style="margin-top:-6px">${welcome ? 'You can change any of this later in Settings.' : 'Rebuilding replaces your weekly schedule with a fresh one from these goals. You can still edit any day after.'}</p>
  </main>`;
}

function viewWelcome() {
  return `<main class="screen" aria-label="Welcome" style="justify-content:center">
    <h1 style="font-size:40px">Faith &amp; Fitness</h1>
    <p class="muted">A daily plan for spirit, body and mind. Everything stays on this device.</p>
    <div class="field"><span>What should fill the Spirit part of your day?</span>
      ${seg([['Faith', S.mode === 'faith', 'mode', 'faith'], ['Motivation', S.mode === 'motivation', 'mode', 'motivation'], ['Both', S.mode === 'both', 'mode', 'both']], 3)}
      <span class="muted small">${modeHelp()}</span></div>
    <button class="btn" data-act="startSetup">Next: set my goals</button>
  </main>`;
}

const modeHelp = () => ({ faith: 'Bible reading, prayer, a verse of the day, and a reflection on it.', motivation: 'A quote of the day and a short reflection. The Spirit card becomes Mindset.', both: 'Verse and quote of the day, reading, prayer, and a reflection on each.' }[S.mode]);

// ---------- install as an app ----------
let installPrompt = null;
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installSection() {
  if (isInstalled()) return '<p class="muted small" data-testid="installed">\u2713 Installed. Faith &amp; Fitness opens from your home screen and works offline.</p>';
  if (installPrompt) return '<button class="btn" data-act="install">Install Faith &amp; Fitness</button><span class="muted small">Adds it to your home screen with its own icon. Works offline.</span>';
  if (isIOS()) return '<p class="muted small" data-testid="install-steps">To install on iPhone: open this page in Safari, tap the Share button, then tap <strong>Add to Home Screen</strong>.</p>';
  return '<p class="muted small" data-testid="install-steps">To install: open your browser menu (\u22ee) and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>';
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; render(); });
window.addEventListener('appinstalled', () => { installPrompt = null; toastMsg('Installed. Look for it on your home screen'); });

// Offline support and automatic updates.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A new version took over: reload once so the page uses the new files.
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js').then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update(); });
  }).catch(() => { /* the app still works without offline support */ });
}

// ---------- settings ----------
function viewSettings() {
  return `<main class="screen" aria-label="Settings">
    <button class="back" data-act="closeSettings">${icon.back}Back</button>
    <h1>Settings</h1>
    <div class="field"><span>Theme</span><div class="swatches">${Object.entries(THEMES).map(([k, t]) => `<button class="${S.theme === k ? 'on' : ''}" data-act="theme" data-arg="${k}" aria-pressed="${S.theme === k}" aria-label="${t.name} theme"><span class="dot" style="background:${t.swatch}"></span>${t.name}</button>`).join('')}</div></div>
    <div class="field"><span>Spirit content</span>${seg([['Faith', S.mode === 'faith', 'mode', 'faith'], ['Motivation', S.mode === 'motivation', 'mode', 'motivation'], ['Both', S.mode === 'both', 'mode', 'both']], 3)}<span class="muted small">${modeHelp()} Changing this updates your Plan and keeps your own changes.</span></div>
    <div class="field"><span>Show times on Today</span><div class="chips">${chip('On', !!S.showTimes, 'showTimes', '1')}${chip('Off', !S.showTimes, 'showTimes', '0')}</div></div>
    <div class="list">
      <button class="item" data-act="openGoals" data-arg="settings" style="padding:0 16px;justify-content:space-between;background:transparent"><span>Goals</span><span class="muted small">Edit</span></button>
    </div>
    <div class="field" aria-label="Install"><span>App</span>${installSection()}</div>
    <div class="field"><span>Your data</span>
      <div class="chips"><button class="btn secondary" data-act="exportData">Export backup</button>
      <label class="btn secondary" style="display:inline-flex;align-items:center;cursor:pointer">Import backup<input type="file" accept="application/json,.json" class="sr-only" data-in="importFile"></label></div>
      <button class="btn link" data-act="reset">${ui.resetArmed ? 'Tap again to erase everything' : 'Reset all data'}</button>
    </div>
    <p class="muted small">Your data is saved only on this device. Export a backup before switching phones or clearing your browser.</p>
    <p class="muted small" data-testid="app-version">Version ${APP_VERSION}</p>
  </main>`;
}

// ---------- workouts ----------
function equipmentFilter() {
  if (ui.eq === 'all') return () => true;
  if (ui.eq === 'mine') return e => S.goals.equipment.includes(e.equipment);
  return e => e.equipment === ui.eq;
}
const areaName = k => (AREAS.find(a => a[0] === k) || [k, 'All'])[1];
function areaFilter() {
  if (ui.area === 'all') return () => true;
  if (ui.area === 'full') return e => FULL_BODY_CATEGORIES.includes(e.category);
  const area = AREAS.find(a => a[0] === ui.area);
  const subs = ui.sub === 'all' ? area[2] : area[2].filter(x => x[0] === ui.sub);
  const muscles = subs.flatMap(x => x[2]);
  return e => e.muscles.some(m => muscles.includes(m));
}
// ---------- workout filters ----------
// One Filters button opens a panel; the filters that are on show as tags you can tap to remove.
function premadeShown() {
  const have = S.goals.equipment;
  return PREMADE.filter(p => (ui.preArea === 'all' || p.area === ui.preArea)
    && (ui.preEq === 'all' || (ui.preEq === 'mine' ? p.equipment.some(e => have.includes(e)) : p.equipment.includes(ui.preEq))));
}
const EQ_OPTIONS = () => [['mine', 'My equipment'], ['all', 'Any equipment'], ...EQUIPMENT];
const eqLabel = k => (EQ_OPTIONS().find(e => e[0] === k) || [k, k])[1];
const subName = (area, k) => ((AREAS.find(a => a[0] === area)?.[2] || []).find(x => x[0] === k) || [k, k])[1];
function activeFilters(where) {
  const list = [];
  if (where === 'lib') {
    if (ui.eq !== 'all') list.push([eqLabel(ui.eq), 'eq', 'all']);
    if (ui.area !== 'all') list.push([areaName(ui.area), 'area', 'all']);
    if (ui.sub !== 'all') list.push([subName(ui.area, ui.sub), 'sub', 'all']);
  } else {
    if (ui.preEq !== 'all') list.push([eqLabel(ui.preEq), 'preEq', 'all']);
    if (ui.preArea !== 'all') list.push([areaName(ui.preArea), 'preArea', 'all']);
  }
  return list;
}
function filterButton(where) {
  const n = activeFilters(where).length;
  return `<button class="filter-btn${n ? ' on' : ''}" data-act="openFilters" data-arg="${where}" aria-label="Filters${n ? `, ${n} on` : ''}">${icon.filter}<span>Filters${n ? ` \u00b7 ${n}` : ''}</span></button>`;
}
function filterTags(where) {
  const list = activeFilters(where);
  return list.length ? `<div class="chips" aria-label="Filters on">${list.map(([label, act, arg]) =>
    `<button class="tag" data-act="${act}" data-arg="${arg}" aria-label="Remove ${esc(label)} filter">${esc(label)}<span aria-hidden="true">\u00d7</span></button>`).join('')}</div>` : '';
}
function filtersSheet(where) {
  const lib = where === 'lib';
  const eqAct = lib ? 'eq' : 'preEq', areaAct = lib ? 'area' : 'preArea';
  const eqVal = lib ? ui.eq : ui.preEq, areaVal = lib ? ui.area : ui.preArea;
  const subs = lib && ui.area !== 'all' ? AREAS.find(a => a[0] === ui.area)[2] : [];
  const count = lib ? EX.filter(e => equipmentFilter()(e) && areaFilter()(e)).length : premadeShown().length;
  return sheetWrap(`<div class="row-between"><h2>Filters</h2><button class="btn link" style="min-height:36px" data-act="clearFilters" data-arg="${where}">Clear all</button></div>
    <section class="field" aria-label="Equipment"><strong>Equipment</strong><div class="chips">${EQ_OPTIONS().map(([k, n]) => chip(n, eqVal === k, eqAct, k)).join('')}</div></section>
    <section class="field" aria-label="Body area"><strong>Body area</strong><div class="chips">${[['all', 'All areas'], ...AREAS].map(([k, n]) => chip(n, areaVal === k, areaAct, k)).join('')}</div></section>
    ${subs.length ? `<section class="field" aria-label="Muscles"><strong>${esc(areaName(ui.area))} muscles</strong><div class="chips">${[['all', `All ${areaName(ui.area).toLowerCase()}`], ...subs].map(([k, n]) => chip(n, ui.sub === k, 'sub', k)).join('')}</div></section>` : ''}
    <button class="btn" data-act="closeSheet">Show ${count} ${lib ? 'exercises' : 'workouts'}</button>`);
}

function viewWorkouts() {
  if (ui.editor && !ui.picking) return viewEditor();
  const tabs = seg([['Library', ui.wtab === 'lib', 'wtab', 'lib'], ['Premade', ui.wtab === 'pre', 'wtab', 'pre'], ['My workouts', ui.wtab === 'mine', 'wtab', 'mine']], 3);
  let body = '';
  if (ui.wtab === 'lib') {
    const qq = ui.q.trim().toLowerCase();
    const f = equipmentFilter(), af = areaFilter();
    const shown = EX.filter(e => f(e) && af(e) && (!qq || (e.name + ' ' + e.muscles.join(' ')).toLowerCase().includes(qq)));
    const inSet = id => ui.picking && ui.editor ? ui.editor.items.some(x => x.exId === id) : ui.draft.includes(id);
    body = `<div class="search-row"><label class="field" style="flex:1"><span class="sr-only">Search exercises</span><input class="input" type="search" placeholder="Search ${EX.length || 800} exercises" value="${esc(ui.q)}" data-in="q" data-key="search"></label>
      ${filterButton('lib')}</div>
      ${filterTags('lib')}
      <div class="muted small" data-testid="lib-count">${EX.length ? `${shown.length} exercises` : 'Loading exercises\u2026'}</div>
      <div class="list">${shown.slice(0, ui.exLimit).map(e => { const on = inSet(e.id); return `<div class="item"><button class="main" data-act="openEx" data-arg="${esc(e.id)}"><span style="font-weight:500">${esc(e.name)}</span><span class="muted small">${esc(equipName(e.equipment))} \u00b7 ${esc(e.muscles.join(', '))}</span></button>
        <button class="side" data-act="toggleEx" data-arg="${esc(e.id)}" aria-label="${on ? 'Remove' : 'Add'} ${esc(e.name)}" aria-pressed="${on}">${on ? '\u2713' : '+'}</button></div>`; }).join('')}
      ${shown.length > ui.exLimit ? '<button class="btn secondary" data-act="moreEx">Show more</button>' : ''}</div>`;
  } else if (ui.wtab === 'pre') {
    const have = S.goals.equipment;
    const list = premadeShown();
    const sorted = [...list].sort((a, b) => Number(b.equipment.some(e => have.includes(e))) - Number(a.equipment.some(e => have.includes(e))));
    body = `<div class="row-between"><span class="muted small" data-testid="pre-count">${list.length} workouts${ui.preEq === 'all' ? ', the ones that fit your equipment first' : ''}</span>${filterButton('pre')}</div>
      ${filterTags('pre')}<div class="list">${sorted.map(p => `<button class="card" style="text-align:left;display:flex;flex-direction:column;gap:4px" data-act="openPre" data-arg="${p.id}">
      <strong>${esc(p.name)}</strong><span class="muted small">${esc(areaName(p.area))} \u00b7 ${p.items.length} exercises \u00b7 about ${p.minutes} min \u00b7 ${esc(p.equipment.map(equipName).join(', '))}</span></button>`).join('')}</div>`;
  } else {
    body = `<div class="list">${S.workouts.map((w, i) => `<div class="item"><button class="main" data-act="editMine" data-arg="${i}"><strong>${esc(w.name)}</strong><span class="muted small">${w.items.length} exercises \u00b7 ${w.items.reduce((n, x) => n + x.sets, 0)} sets \u00b7 tap to edit</span></button>
      <button class="side" style="font-size:13px;width:64px" data-act="openAssign" data-arg="${esc(w.id)}">Plan</button></div>`).join('')}
      ${S.workouts.length ? '' : '<p class="muted">No workouts yet.</p>'}
      <button class="btn dashed" data-act="newWorkout">+ Build a new workout</button>
      <p class="muted small">Tap + next to exercises in the Library, then tap Next in the bar at the bottom.</p></div>`;
  }
  const bar = ui.picking && ui.editor
    ? `<div class="floatbar"><span>Adding to ${esc(ui.editor.name || 'workout')}: ${ui.editor.items.length}</span><button class="solid" data-act="donePicking">Done</button></div>`
    : ui.draft.length ? `<div class="floatbar"><span>New workout: ${ui.draft.length} ${ui.draft.length === 1 ? 'exercise' : 'exercises'}</span><span><button data-act="clearDraft">Clear</button><button class="solid" data-act="draftNext">Next</button></span></div>` : '';
  return `<main class="screen" aria-label="Workouts"><h1>Workouts</h1>${tabs}${body}</main>${bar}`;
}
const equipName = k => (EQUIPMENT.find(e => e[0] === k) || [k, k.charAt(0).toUpperCase() + k.slice(1)])[1];

function viewEditor() {
  const ed = ui.editor;
  const step = (i, field, label, value) => `<div class="field" style="gap:4px"><span style="font-size:12px">${label}</span><div class="stepper">
    <button data-act="step" data-arg="${i}|${field}|-1" aria-label="Less ${label}">\u2212</button><strong>${value}</strong><button data-act="step" data-arg="${i}|${field}|1" aria-label="More ${label}">+</button></div></div>`;
  return `<main class="screen" aria-label="Workout editor">
    <div class="row-between"><button class="back" data-act="cancelEdit">Cancel</button><span class="muted small">${ed.index >= 0 ? 'Edit workout' : 'New workout'}</span><button class="btn" style="min-height:40px" data-act="saveEdit">Save</button></div>
    <label class="field"><span>Workout name</span><input class="input" style="font-weight:600;font-size:17px" value="${esc(ed.name)}" data-in="edName" data-key="ed-name"></label>
    <div class="list">${ed.items.map((it, i) => `<div class="card plain" style="padding:6px 6px 12px 14px;display:flex;flex-direction:column;gap:6px" data-testid="editor-item">
      <div class="row-between"><strong>${esc(exName(it.exId))}</strong><span><button class="icon-btn" data-act="moveUp" data-arg="${i}" aria-label="Move ${esc(exName(it.exId))} up">${icon.up}</button><button class="icon-btn" style="font-size:22px" data-act="removeItem" data-arg="${i}" aria-label="Remove ${esc(exName(it.exId))}">\u00d7</button></span></div>
      <div class="steppers" style="padding-right:8px">${step(i, 'sets', 'Sets', it.sets)}${step(i, 'reps', it.unit === 'sec' ? 'Seconds' : 'Reps', it.reps)}${step(i, 'weight', 'Weight (lb)', it.weight || 'None')}${step(i, 'rest', 'Rest', it.rest + ' sec')}</div>
      <div class="chips"><button class="chip${it.side ? ' on' : ''}" data-act="toggleSide" data-arg="${i}" aria-pressed="${!!it.side}">Per side</button><button class="chip${it.unit === 'sec' ? ' on' : ''}" data-act="toggleUnit" data-arg="${i}" aria-pressed="${it.unit === 'sec'}">Timed (seconds)</button><span class="muted small" data-testid="reps-text">${repsText(it)}</span></div></div>`).join('')}
      <button class="btn dashed" data-act="addMore">+ Add exercises</button>
      ${ed.index >= 0 ? '<button class="btn link" data-act="deleteWorkout">Delete this workout</button>' : ''}</div>
  </main>`;
}

const STEP = { sets: [1, 1, 10], reps: [1, 1, 100], weight: [5, 0, 1000], rest: [15, 0, 600] };
// One-side moves (lunges, one-arm rows) count reps for each side. Holds (planks, stretches) count seconds.
const ONE_SIDE = /one-arm|one_arm|one-leg|one_leg|single|alternat|lunge|split_squat|step_?-?up|side_bridge|side_plank|pistol|windmill|turkish|kickback|side_bend|concentration|russian_twist|monster_walk/i;
const HOLD = /plank|side_bridge|hold|stretch|wall_sit/i;
const newItem = exId => ({ exId, sets: 3, reps: HOLD.test(exId) ? 30 : 10, weight: 0, rest: 60, side: ONE_SIDE.test(exId), unit: HOLD.test(exId) ? 'sec' : 'reps' });
const repsText = it => `${it.sets} x ${it.reps}${it.unit === 'sec' ? ' sec' : ''}${it.side ? (/lunge|squat|step|leg|kickback|pistol|walk/i.test(it.exId) ? ' each leg' : ' each side') : ''}`;

function exSheet(id) {
  const e = EX_BY_ID.get(id);
  if (!e) return '';
  const inEditor = ui.picking && ui.editor;
  const on = inEditor ? ui.editor.items.some(x => x.exId === id) : ui.draft.includes(id);
  return sheetWrap(`<div class="label">${esc(equipName(e.equipment))} \u00b7 ${esc(e.muscles.join(', '))} \u00b7 ${esc(e.level)}</div><h2>${esc(e.name)}</h2>
    ${e.image ? `<img src="${IMAGE_BASE}${esc(e.image)}" alt="${esc(e.name)}" loading="lazy">` : ''}
    <ol class="body" style="padding-left:20px;margin:0;white-space:normal">${e.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <button class="btn" data-act="toggleEx" data-arg="${esc(id)}" data-close="1">${on ? 'Remove from' : 'Add to'} ${inEditor ? esc(ui.editor.name || 'workout') : 'new workout'}</button>`);
}

function preSheet(id) {
  const p = PREMADE.find(x => x.id === id);
  return sheetWrap(`<div class="label">${esc(areaName(p.area))} \u00b7 ${p.items.length} exercises \u00b7 about ${p.minutes} min</div><h2>${esc(p.name)}</h2>
    <div class="list">${p.items.map(premadeItem).map(x => `<div class="hist-item row-between"><span>${esc(exName(x.exId))}</span><span class="muted small" style="white-space:nowrap">${repsText(x)}</span></div>`).join('')}</div>
    <button class="btn" data-act="openAssign" data-arg="${p.id}">Add to Plan</button>
    <button class="btn secondary" data-act="copyPre" data-arg="${p.id}">Copy to My workouts and edit</button>`);
}

function assignSheet(id) {
  const w = workoutById(id);
  return sheetWrap(`<div class="label">Add to Plan</div><h2>${esc(w.name)}</h2>
    <div class="field"><span>Which day?</span><div class="chips">${DAY_SHORT.map((n, i) => chip(n, ui.assignDay === i, 'assignDay', i, `aria-label="${DAY_NAMES[i]}"`)).join('')}</div></div>
    <button class="btn" data-act="assign" data-arg="${esc(id)}">Add to ${DAY_NAMES[ui.assignDay]}</button>`);
}

// ---------- progress ----------
function dayStats(key) {
  const rec = S.days[key];
  if (!rec || !rec.items || !rec.items.length) return null;
  const done = rec.items.filter(i => rec.done[i.id]).length;
  return { done, total: rec.items.length, frac: done / rec.items.length };
}
function streaks() {
  const keys = Object.keys(S.days).filter(k => (dayStats(k)?.frac || 0) >= 0.5).sort();
  const good = new Set(keys);
  let best = 0, run = 0, prev = null;
  for (const k of keys) { run = prev && addDays(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; }
  let cur = 0, k = good.has(today()) ? today() : addDays(today(), -1);
  while (good.has(k)) { cur++; k = addDays(k, -1); }
  return { cur, best };
}
function viewProgress() {
  syncToday();
  const { cur, best } = streaks();
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6));
  let dSum = 0, tSum = 0;
  const areas = {};
  last7.forEach(k => { const rec = S.days[k]; if (!rec?.items) return; rec.items.forEach(i => { const a = areas[i.area] ||= { d: 0, t: 0 }; a.t++; tSum++; if (rec.done[i.id]) { a.d++; dSum++; } }); });
  const week = `<section class="card plain" style="display:flex;flex-direction:column;gap:10px" aria-label="Last 7 days">
    <div class="row-between"><strong>Last 7 days</strong><span class="muted small">${tSum ? Math.round(dSum / tSum * 100) + '% of tasks done' : 'No data yet'}</span></div>
    <div class="bars">${last7.map(k => { const st = dayStats(k); const isT = k === today();
      return `<button class="${isT ? 'today' : ''}" data-act="openDay" data-arg="${k}" aria-label="See ${parseKey(k).toLocaleDateString(undefined, { weekday: 'long' })}">
        <span class="muted" style="font-size:11px">${st ? `${st.done}/${st.total}` : '\u2013'}</span><span class="bar" style="height:${st ? Math.max(4, Math.round(st.frac * 70)) : 4}px"></span>
        <span style="font-size:12px;font-weight:${isT ? 700 : 400}">${DAY_SHORT[weekdayIndex(k)]}</span></button>`; }).join('')}</div>
    <span class="muted small">Tap a day to see what you did and what you wrote.</span></section>`;
  const base = new Date(parseKey(today()).getFullYear(), parseKey(today()).getMonth() + ui.monthOff, 1);
  const y = base.getFullYear(), m = base.getMonth(), n = new Date(y, m + 1, 0).getDate(), lead = (base.getDay() + 6) % 7;
  const cells = [...Array(lead).fill('<span></span>'), ...Array.from({ length: n }, (_, i) => {
    const k = todayKey(new Date(y, m, i + 1)); const st = dayStats(k); const future = k > today();
    const lvl = !st ? '' : st.frac === 1 ? 'l3' : st.frac >= 0.66 ? 'l2' : st.frac > 0 ? 'l1' : '';
    return `<button class="${lvl}${k === today() ? ' today' : ''}" ${future || !st ? 'disabled' : ''} data-act="openDay" data-arg="${k}" aria-label="${MONTHS[m]} ${i + 1}${st ? `: ${st.done} of ${st.total} done` : ''}">${i + 1}</button>`; })];
  const month = `<section class="card plain" style="display:flex;flex-direction:column;gap:10px" aria-label="Month">
    <div class="row-between"><button class="icon-btn" data-act="month" data-arg="-1" aria-label="Previous month">${icon.back}</button><strong>${MONTHS[m]} ${y}</strong>
      <button class="icon-btn" data-act="month" data-arg="1" aria-label="Next month" ${ui.monthOff >= 0 ? 'disabled style="opacity:.3"' : ''}>${icon.chev}</button></div>
    <div class="cal">${DAY_SHORT.map(d => `<span class="dow">${d}</span>`).join('')}${cells.join('')}</div>
    <div class="chips muted small" style="gap:12px"><span><span class="box on" style="width:12px;height:12px;border-radius:3px;vertical-align:middle"></span> All done</span><span><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:var(--quiet);vertical-align:middle"></span> Most</span><span><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:var(--line);vertical-align:middle"></span> Some</span></div></section>`;
  return `<main class="screen" aria-label="Progress"><h1>Progress</h1>
    <div class="stats"><div class="card"><div class="muted small">Current streak</div><div class="stat-num" data-testid="streak">${cur} ${cur === 1 ? 'day' : 'days'}</div></div>
      <div class="card plain"><div class="muted small">Best streak</div><div class="stat-num">${best} ${best === 1 ? 'day' : 'days'}</div></div></div>
    <p class="muted small" style="margin:-6px 0 0">A day counts toward your streak when at least half of it is done.</p>
    ${seg([['Week', ui.progView === 'week', 'progView', 'week'], ['Month', ui.progView === 'month', 'progView', 'month']], 2)}
    ${ui.progView === 'week' ? week : month}
    <section class="field" aria-label="This week by area"><strong>Last 7 days by area</strong>
      ${Object.keys(areas).length ? Object.entries(areas).map(([a, v]) => `<div class="field" style="gap:6px"><div class="row-between" style="font-size:14px"><span>${esc(a)}</span><span class="muted">${v.d} of ${v.t}</span></div><div class="meter"><div style="width:${Math.round(v.d / v.t * 100)}%"></div></div></div>`).join('') : '<p class="muted">Check things off on Today to see progress here.</p>'}
    </section></main>`;
}
function daySheet(key) {
  const rec = S.days[key];
  if (!rec) return '';
  const done = rec.items.filter(i => rec.done[i.id]).length;
  const note = i => i.kind === 'reflection' ? [rec.answers.reflectionVerse ? `Verse: \u201c${rec.answers.reflectionVerse}\u201d` : '', rec.answers.reflection ? `${rec.answers.reflectionVerse ? 'Quote: ' : ''}\u201c${rec.answers.reflection}\u201d` : ''].filter(Boolean).join(' ') || 'No answer'
    : i.kind === 'review' ? [rec.answers.energy ? `Energy ${rec.answers.energy}/5` : '', rec.answers.review || ''].filter(Boolean).join('. ') || 'Not filled in'
    : i.note || (rec.done[i.id] ? 'Done' : 'Not done');
  return sheetWrap(`<div class="label">${parseKey(key).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}${key === today() ? ' (today)' : ''}</div><h2>${done} of ${rec.items.length} done</h2>
    <div class="list">${rec.items.map(i => { const d = !!rec.done[i.id]; return `<div class="hist-item"><span class="box${d ? ' on' : ''}">${d ? '\u2713' : ''}</span><span style="display:flex;flex-direction:column;gap:3px"><strong style="font-weight:500">${esc(i.label)}</strong><span class="muted">${esc(note(i))}</span></span></div>`; }).join('')}</div>`);
}

// ---------- sheet + layout ----------
const sheetWrap = inner => `<div class="overlay" role="dialog" aria-modal="true"><button class="scrim" data-act="closeSheet" aria-label="Close"></button><div class="sheet"><span class="grab"></span>${inner}</div></div>`;
function viewSheet() {
  const s = ui.sheet;
  if (!s) return '';
  const [kind, arg] = [s.slice(0, s.indexOf(':')), s.slice(s.indexOf(':') + 1)];
  if (kind === 'task') return taskSheet(arg);
  if (kind === 'read') return readSheet(arg);
  if (kind === 'filters') return filtersSheet(arg);
  if (kind === 'block') return blockSheet(arg);
  if (kind === 'ex') return exSheet(arg);
  if (kind === 'pre') return preSheet(arg);
  if (kind === 'assign') return assignSheet(arg);
  if (kind === 'day') return daySheet(arg);
  if (kind === 'ask') return sheetWrap('<div class="label">Coming in a later version</div><h2>Ask anything</h2><p class="body">Stuck on a workout, a meal plan, or your schedule? The AI helper will answer questions using your goals and equipment.</p>');
  return '';
}

function render() {
  document.documentElement.dataset.theme = S.theme;
  const bar = document.querySelector('meta[name="theme-color"]');
  if (bar) bar.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#ffffff';
  const root = document.getElementById('app');
  const active = document.activeElement;
  const focusKey = active?.dataset?.key;
  const caret = focusKey && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  let main;
  if (ui.view === 'welcome') main = viewWelcome();
  else if (ui.view === 'goals') main = viewGoals();
  else if (ui.view === 'settings') main = viewSettings();
  else main = { today: viewToday, plan: viewPlan, workouts: viewWorkouts, progress: viewProgress }[ui.tab]();
  const tabbar = ui.view ? '' : `<nav class="tabbar" aria-label="Main">${[['today', 'Today'], ['plan', 'Plan'], ['workouts', 'Workouts'], ['progress', 'Progress']].map(([k, n]) =>
    `<button class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-arg="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav>`;
  root.innerHTML = main + tabbar + viewSheet() + (ui.toast ? `<div class="toast" role="status">${esc(ui.toast)}</div>` : '');
  if (focusKey) {
    const el = root.querySelector(`[data-key="${focusKey}"]`);
    if (el) { el.focus(); if (caret && el.setSelectionRange) try { el.setSelectionRange(...caret); } catch { /* time inputs */ } }
  }
}

// Adds a block an hour after the day's last one, so it lands at the end of the list.
function addBlockTo(s, kind, label, area) {
  const day = s.plan[ui.pday];
  const last = day.length ? Math.max(...day.map(b => toMinutes(b.time))) : 420;
  const b = newBlock(kind, label, area, toHM(Math.min(1425, last + 60)));
  day.push(b);
  return b;
}

// ---------- actions ----------
const actions = {
  tab: k => set({ tab: k, sheet: null, picking: false }),
  openSettings: () => set({ view: 'settings', sheet: null, resetArmed: false }),
  closeSettings: () => set({ view: null }),
  openGoals: from => set({ view: 'goals', goalsFrom: from }),
  closeGoals: () => set({ view: ui.goalsFrom === 'settings' ? 'settings' : null }),
  closeSheet: () => set({ sheet: null }),
  openAsk: () => set({ sheet: 'ask:' }),
  quoteIdx: n => set({ quoteIdx: Number(n) }),
  toggleDone: id => update(() => {
    const r = dayRecord(today());
    const it = r.items.find(i => i.id === id);
    if (it?.kind === 'bible') { const due = readingsDue(); if (due.length) markRead(due[0]); else unmarkLastRead(); syncBibleDone(r, r.items); return; }
    r.done[id] = !r.done[id];
  }),
  readOne: n => update(() => { markRead(Number(n)); const r = dayRecord(today()); syncBibleDone(r, r.items); }),
  openRead: n => set({ sheet: 'read:' + n }),
  openBible: () => { const it = dayRecord(today()).items.find(i => i.kind === 'bible'); set({ sheet: it ? 'task:' + it.id : null }); },
  openTask: id => set({ sheet: 'task:' + id }),
  energy: n => update(() => { dayRecord(today()).answers.energy = Number(n); }),
  goWorkouts: () => set({ tab: 'workouts', wtab: 'pre', sheet: null }),
  mode: m => update(s => { s.mode = m; if (s.setupDone) s.plan = mergePlan(s.plan, s.goals, m, s.planHidden); }),
  startSetup: () => set({ view: 'goals' }),
  theme: t => update(s => { s.theme = t; }),
  // goals
  goal: arg => update(s => { const [k, v] = arg.split('|'); s.goals[k] = v; }),
  goalNum: arg => update(s => { const [k, v] = arg.split('|'); s.goals[k] = Number(v); }),
  goalBool: arg => update(s => { const [k, v] = arg.split('|'); s.goals[k] = v === '1'; }),
  goalToggle: arg => update(s => { const [k, v] = arg.split('|'); const a = s.goals[k]; s.goals[k] = a.includes(v) ? a.filter(x => x !== v) : [...a, v]; }),
  restToggle: i => update(s => { i = Number(i); const a = s.goals.restDays; s.goals.restDays = a.includes(i) ? a.filter(x => x !== i) : [...a, i].sort(); }),
  workToggle: i => update(s => { const w = s.goals.work[Number(i)]; w.on = !w.on; }),
  copyWork: () => update(s => { const f = s.goals.work.find(w => w.on); if (f) s.goals.work.forEach(w => { if (w.on) { w.start = f.start; w.end = f.end; } }); }),
  toggleCustom: key => set({ customOpen: { ...ui.customOpen, [key]: !ui.customOpen[key] } }),
  addCustom: key => {
    const v = (ui.typed[key] || '').trim();
    if (!v) return;
    update(s => {
      if (key === 'plan') { if (!s.goals.readingPlans.includes(v)) s.goals.readingPlans.push(v); s.goals.readingPlan = v; }
      if (key === 'skill') { if (!s.goals.skillOptions.includes(v)) s.goals.skillOptions.push(v); if (!s.goals.skills.includes(v)) s.goals.skills.push(v); }
      if (key === 'block') { s.customBlocks ||= []; if (!s.customBlocks.some(x => x.toLowerCase() === v.toLowerCase())) s.customBlocks.push(v); ui.sheet = 'block:' + addBlockTo(s, 'custom', v, 'Other').id; }
    });
    if (key === 'block') toastMsg(`${v} added. Set its time`);
    set({ typed: { ...ui.typed, [key]: '' }, customOpen: { ...ui.customOpen, [key]: false } });
  },
  rebuild: () => {
    const first = !S.setupDone;
    update(s => { s.plan = first ? buildPlan(s.goals, s.mode) : mergePlan(s.plan, s.goals, s.mode, s.planHidden); s.setupDone = true; if (first) { s.planStart = todayKey(); s.reading = {}; } });
    set({ view: null, tab: first ? 'today' : 'plan' });
    toastMsg(first ? 'Your plan is ready' : 'Plan updated. Your changes were kept');
  },
  // plan
  pday: i => set({ pday: Number(i) }),
  openBlock: id => set({ sheet: 'block:' + id }),
  removeBlock: id => update(s => {
    const b = s.plan[ui.pday].find(x => x.id === id);
    const k = b && keyOf(b);
    if (k) (s.planHidden[ui.pday] ||= []).push(k);
    s.plan[ui.pday] = s.plan[ui.pday].filter(x => x.id !== id);
  }),
  addBlock: arg => update(s => {
    const [kind, label, area] = arg.split('|');
    addBlockTo(s, kind, kind === 'skill' ? (s.goals.skills[0] || label) : label, area);
  }),
  addCustomBlock: i => { const n = (S.customBlocks || [])[Number(i)]; if (!n) return; update(s => { ui.sheet = 'block:' + addBlockTo(s, 'custom', n, 'Other').id; }); toastMsg(`${n} added. Set its time`); },
  editBlocks: () => set({ editBlocks: !ui.editBlocks, customOpen: { ...ui.customOpen, block: false } }),
  deleteCustomBlock: i => update(s => { s.customBlocks.splice(Number(i), 1); }),
  copyDay: () => {
    const targets = [0, 1, 2, 3, 4].filter(d => d !== ui.pday && !S.goals.restDays.includes(d));
    update(s => {
      const src = s.plan[ui.pday];
      targets.forEach(d => {
        // Reuse the ids of matching blocks already on that day, so today's checkmarks stay.
        const old = [...s.plan[d]];
        const match = b => { const k = keyOf(b); const i = old.findIndex(o => (k ? keyOf(o) === k : o.kind === b.kind && o.label === b.label)); return i < 0 ? null : old.splice(i, 1)[0]; };
        s.plan[d] = src.map(b => {
          const o = match(b);
          return { ...newBlock(b.kind, b.label, b.area, b.time), ...(o ? { id: o.id } : {}), ...(keyOf(b) ? { auto: keyOf(b), edited: true } : {}), ...(b.workoutId ? { workoutId: b.workoutId } : {}) };
        });
        s.planHidden[d] = [...(s.planHidden[ui.pday] || [])];
      });
    });
    toastMsg(targets.length ? `Copied ${DAY_NAMES[ui.pday]} to ${targets.map(d => DAY_SHORT[d]).join(', ')}` : 'No other weekdays to copy to');
  },
  // workouts
  wtab: k => set({ wtab: k }),
  eq: k => set({ eq: k, exLimit: 40 }),
  moreEx: () => set({ exLimit: ui.exLimit + 40 }),
  openEx: id => set({ sheet: 'ex:' + id }),
  toggleEx: id => {
    if (ui.picking && ui.editor) {
      const items = ui.editor.items;
      ui.editor.items = items.some(x => x.exId === id) ? items.filter(x => x.exId !== id) : [...items, newItem(id)];
      render();
    } else set({ draft: ui.draft.includes(id) ? ui.draft.filter(x => x !== id) : [...ui.draft, id] });
  },
  clearDraft: () => set({ draft: [] }),
  draftNext: () => set({ editor: { index: -1, id: null, name: `My workout ${S.workouts.length + 1}`, items: ui.draft.map(newItem) }, draft: [] }),
  newWorkout: () => set({ editor: { index: -1, id: null, name: `My workout ${S.workouts.length + 1}`, items: [] }, picking: true, wtab: 'lib' }),
  openPre: id => set({ sheet: 'pre:' + id }),
  copyPre: id => { const p = PREMADE.find(x => x.id === id); set({ sheet: null, editor: { index: -1, id: null, name: `${p.name} (my version)`, items: p.items.map(premadeItem) } }); },
  editMine: i => { const w = S.workouts[Number(i)]; set({ editor: { index: Number(i), id: w.id, name: w.name, items: w.items.map(x => ({ ...x })) } }); },
  openAssign: id => set({ sheet: 'assign:' + id, assignDay: ui.pday }),
  assignDay: i => set({ assignDay: Number(i) }),
  assign: id => {
    const w = workoutById(id);
    update(s => {
      const day = s.plan || (s.plan = buildPlan(s.goals, s.mode));
      const blocks = day[ui.assignDay];
      const existing = blocks.find(b => b.kind === 'workout');
      if (existing) existing.workoutId = id;
      else { const b = newBlock('workout', 'Workout', 'Body', toHM({ morning: 360, lunch: 720, evening: 1050 }[s.goals.workoutTime] || 360)); b.workoutId = id; blocks.push(b); }
    });
    ui.sheet = null;
    toastMsg(`${w.name} added to ${DAY_NAMES[ui.assignDay]}`);
  },
  step: arg => { const [i, f, d] = arg.split('|'); const it = ui.editor.items[Number(i)]; const [by, lo, hi] = STEP[f]; it[f] = Math.min(hi, Math.max(lo, (it[f] || 0) + by * Number(d))); render(); },
  toggleSide: i => { const it = ui.editor.items[Number(i)]; it.side = !it.side; render(); },
  toggleUnit: i => { const it = ui.editor.items[Number(i)]; const sec = it.unit !== 'sec'; it.unit = sec ? 'sec' : 'reps'; it.reps = sec ? 30 : 10; render(); },
  area: k => set({ area: k, sub: 'all', exLimit: 40 }),
  sub: k => set({ sub: k, exLimit: 40 }),
  preArea: k => set({ preArea: k }),
  preEq: k => set({ preEq: k }),
  openFilters: where => set({ sheet: 'filters:' + where }),
  clearFilters: where => set(where === 'lib' ? { eq: 'all', area: 'all', sub: 'all', exLimit: 40 } : { preEq: 'all', preArea: 'all' }),
  install: async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; render(); },
  planRange: arg => { const [from, to] = arg.split('|'); Object.assign(draftPlan(), { from, to }); render(); },
  planPerDay: n => { draftPlan().perDay = Number(n); render(); },
  addPlan: () => {
    const d = draftPlan();
    const name = d.name.trim() || autoPlanName(d);
    update(s => {
      (s.goals.customPlans ||= {})[name] = { from: d.from, to: d.to, perDay: d.perDay };
      if (!s.goals.readingPlans.includes(name)) s.goals.readingPlans.push(name);
      s.goals.readingPlan = name;
    });
    ui.planDraft = null;
    set({ customOpen: { ...ui.customOpen, plan: false } });
  },
  showTimes: v => update(s => { s.showTimes = v === '1'; }),
  moveUp: i => { i = Number(i); if (i > 0) { const a = ui.editor.items; [a[i - 1], a[i]] = [a[i], a[i - 1]]; render(); } },
  removeItem: i => { ui.editor.items.splice(Number(i), 1); render(); },
  addMore: () => set({ picking: true, wtab: 'lib' }),
  donePicking: () => set({ picking: false }),
  cancelEdit: () => set({ editor: null, picking: false }),
  saveEdit: () => {
    const ed = ui.editor;
    const w = { id: ed.id || `w-${Date.now().toString(36)}`, name: ed.name.trim() || 'My workout', items: ed.items };
    update(s => { if (ed.index >= 0) s.workouts[ed.index] = w; else s.workouts.push(w); });
    set({ editor: null, picking: false, wtab: 'mine' });
    toastMsg('Workout saved');
  },
  deleteWorkout: () => { const ed = ui.editor; update(s => { s.workouts.splice(ed.index, 1); }); set({ editor: null, wtab: 'mine' }); },
  // progress
  progView: v => set({ progView: v }),
  month: d => set({ monthOff: Math.min(0, ui.monthOff + Number(d)) }),
  openDay: k => set({ sheet: 'day:' + k }),
  // data
  exportData: () => {
    const blob = new Blob([exportJson(S)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `faith-and-fitness-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  },
  reset: () => {
    if (!ui.resetArmed) return set({ resetArmed: true });
    S = defaultState(); persist();
    set({ resetArmed: false, view: 'welcome', tab: 'today', sheet: null, editor: null, draft: [] });
  }
};

const inputs = {
  q: v => { ui.q = v; ui.exLimit = 40; render(); },
  typed: (v, key) => { ui.typed[key] = v; },
  answer: (v, field) => { dayRecord(today()).answers[field] = v; persist(); },
  planDraft: (v, field) => {
    const d = draftPlan();
    d[field] = v;
    if (field === 'from' && BOOKS.indexOf(d.to) < BOOKS.indexOf(v)) d.to = v;
    if (field !== 'name') render();
  },
  blockName: (v, id) => { const b = S.plan[ui.pday].find(x => x.id === id); if (b && v.trim()) { b.label = v.trim(); persist(); } },
  blockTime: (v, id) => { if (!/^\d{2}:\d{2}$/.test(v)) return; update(s => { const b = s.plan[ui.pday].find(x => x.id === id); if (b) { b.time = v; b.edited = true; } }); },
  work: (v, arg) => { const [i, f] = arg.split('|'); if (v) { S.goals.work[Number(i)][f] = v; persist(); } },
  edName: v => { ui.editor.name = v; },
  importFile: async (_, __, el) => {
    const file = el.files[0];
    if (!file) return;
    try { S = importJson(await file.text()); persist(); set({ view: null, tab: 'today' }); toastMsg('Backup imported'); }
    catch (e) { toastMsg(e.message || 'Could not read that file'); }
  }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (!fn) return;
  if (el.dataset.close) ui.sheet = null;
  fn(el.dataset.arg ?? '');
  if (el.dataset.next === 'bible') actions.openBible();
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-in]');
  if (!el || el.type === 'file' || el.type === 'time') return;
  inputs[el.dataset.in]?.(el.value, el.dataset.arg, el);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-in]');
  if (!el || (el.type !== 'file' && el.type !== 'time')) return;
  inputs[el.dataset.in]?.(el.value, el.dataset.arg, el);
});

async function loadExercises() {
  try {
    const res = await fetch('data/exercises.json');
    EX = await res.json();
    EX_BY_ID = new Map(EX.map(e => [e.id, e]));
  } catch { /* the app still works without the library */ }
  render();
}

render();
loadExercises();
