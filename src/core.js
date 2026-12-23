/* ===== CORE: utils, dates, units, store, schedule, morning, engine ===== */
const VERSION = '3.5.0';
const KEY = 'lvlup.v1', KEY_PREV = 'lvlup.v1.prev', KEY_ACTIVE = 'lvlup.v1.activeSession';
const LBK = 0.45359237;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2 = n => String(n).padStart(2, '0');
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
const clone = o => JSON.parse(JSON.stringify(o));
const iso = () => new Date(now()).toISOString();
const sum = a => a.reduce((x, y) => x + y, 0);
const maxOf = a => a.length ? Math.max(...a) : null;
const near = (a, b) => Math.abs(a - b) < 0.01;
/* deterministic string hash (FNV-1a) → uint32 / [0,1) — used for tie-breaks and seeded shuffles, never Math.random */
const hashStr = s => { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
const hash01 = s => hashStr(s) / 4294967296;

/* --- clock (supports ?now=YYYY-MM-DDTHH:MM for testing) --- */
let NOW_OFFSET = 0;
try {
  const q = new URLSearchParams(location.search).get('now');
  const m = q && q.match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/);
  if (m) NOW_OFFSET = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 8), +(m[5] || 0)).getTime() - Date.now();
} catch (e) {}
const now = () => Date.now() + NOW_OFFSET;

/* --- Dates: LOCAL calendar dates only (device tz = America/Toronto). Never toISOString().slice --- */
const DOW = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const D = {
  ymd(d) { d = d || new Date(now()); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); },
  today() { return D.ymd(new Date(now())); },
  parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0); },
  add(s, n) { const d = D.parse(s); d.setDate(d.getDate() + n); return D.ymd(d); },
  diff(a, b) { const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5); },
  dow(s) { return D.parse(s).getDay(); },
  label(s) { const d = D.parse(s); return DOW[d.getDay()] + ' ' + p2(d.getDate()) + ' ' + MON[d.getMonth()]; },
  short(s) { const d = D.parse(s); return DOW[d.getDay()].slice(0, 1) + d.getDate(); },
  nowMin() { const d = new Date(now()); return d.getHours() * 60 + d.getMinutes(); },
  ymdOfIso(isoStr) { return D.ymd(new Date(isoStr)); },
  hmOfIso(isoStr) { const d = new Date(isoStr); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
};
const hm2m = s => { if (!s) return 0; const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); };
const m2hm = m => p2(Math.floor(m / 60) % 24) + ':' + p2(m % 60);
const fmtClock = sec => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + p2(s); };

/* --- Exercise DB --- */
const EX = {};
EXERCISES.concat(OPTIONAL_ADDS).forEach(e => { EX[e.id] = e; });
const PRIMARY = EXERCISES.filter(e => e.isPrimary);
const LOWER_ORDER = { rdl: 1, leg_extension: 2, leg_curl: 3, calf_raise: 4 }; // 03 §A order (curl before calves)
const BARBELLISH = ['barbell', 'smith', 'barbell_or_smith'];
const rirMax = r => r === '0' ? 0 : r === '0-1' ? 1 : r === '1-2' ? 2 : r === '2' ? 2 : r === '3' ? 3 : 1;
const setsPlanned = s => s === '1' ? 1 : 2;

/* --- State --- */
let S = null;        // root
let A = null;        // active session
const UI = { tab: 'today', open: {}, histSeg: 'sessions', planDate: null, exOpen: null, painOpen: null, chipsAt: {}, scroll: {}, swapConfirm: null };

function defaultSettings() {
  return { unit: 'kg', barKg: { barbell: 20, smith: 15 }, platesKg: [25, 20, 15, 10, 5, 2.5, 1.25], platesLb: [45, 35, 25, 10, 5, 2.5],
    incrementOverrideKg: {}, balancePhase: 1, shortRoutine: false, examWeek: false, examWeekUntil: null, deloadUntil: null, lastDeloadAt: null,
    weekdayDefault: { 0: 'off', 1: 'off', 2: 'off', 3: 'off', 4: 'off', 5: 'off', 6: 'off' },
    themeUrl: '', moveArmsToLower: false, fifthLowerSlot: null, haptic: false, rdlUndulation: false, // master: OFF by default (opt-in in Settings)
    benchUndulation: true, choiceLast: {}, deloadClockFrom: null,   // v3.5: bench heavy/light ON; either/or picks; deload clock restart (moveArmsToLower kept readable, inert)
    wake: '07:00', bed: '23:00', windDown: '21:00', defaultGymTime: '16:00', workRoutineTime: '13:00', shiftStart: '09:00', shiftEnd: '17:00', installDismissed: false, planHorizon: 14, persist: null,
    gymByDow: { 0: '', 1: '', 2: '', 3: '', 4: '', 5: '', 6: '' }, baselineDates: [], bwUnit: 'lb',
    baselineStart: null, routineV34From: null };   // workRoutineTime / baselineDates / windDown: v3.3 settings, kept readable (inert in v3.4)
}
function ev(title, start, end, kind, locked, note) { return { id: uid(), title, start, end, kind, locked: !!locked, note: note || '' }; }
/* Public build: no personal schedule is seeded. A real schedule arrives with the synced state (private data repo) or is built in PLAN. */
function seedDays() { return {}; }
function newSlot(id, day, order, from) {
  return { id, day, order, currentExerciseId: id.replace(/^opt_/, ''),
    history: [{ exerciseId: id.replace(/^opt_/, ''), from, to: null, reason: 'start' }],
    state: { calibrationLeft: 2, noProgressCount: 0, stallFlags: [], resetActive: null, fatigueValveLeft: 0, regressionStreak: 0, painStreak: 0, lastPain: 0,
      rdlVariantNext: 'heavy', loadOverride: null, extraSet: false, rdlStalled: false, benchVariantNext: 'heavy', benchDeloadLeft: 0, benchDeloaded: false } };
}
function buildSlots(from) {
  return PRIMARY.map(e => newSlot(e.id, e.day, e.day === 'lower' ? (LOWER_ORDER[e.id] || e.order) : e.order, from));
}
function defaultState() {
  const t = D.today();
  return { schemaVersion: 1, seedRev: SEED_REV, createdAt: iso(), createdDate: t, updatedAt: iso(), lastBackupAt: null,
    settings: defaultSettings(), slots: buildSlots(t),
    schedule: { days: seedDays(), anchor: { date: t, session: 'upper' } },
    daylog: {}, sessions: [], flags: [], gear: {}, notes: {}, runtime: { run: null },
    reading: defaultReading(), mind: defaultMind(), nutrition: defaultNutrition(), chats: defaultChats(), weight: defaultWeight(), appliedPatches: {} };
}
function defaultReading() { return { book: '', log: {} }; }
function defaultMind() { return { v: 1, dayIndex: 1, streak: 0, bestStreak: 0, freezes: 0, lastDay: null, frozenDays: [], xp: 0, missedQueue: [], seen: {}, pb: {}, dossier: [], results: [], sleepOn: [], cur: null, swap: {}, boss: null }; }
function defaultNutrition() { return { hubCache: null, pantry: {}, customIngredients: [], log: {}, plans: {}, shopping: { manual: [], checked: {} }, water: {}, prefs: { showMacros: true, libraryToday: {} } }; }
function defaultChats() { return { items: CHAT_SEED.map(c => Object.assign({ url: '', lastUsed: null, updatedAt: '2026-11-26T00:00:00.000Z' }, c)), hubSeenAt: null }; }
/* Seed revisions 1–3 were personal-schedule migrations (already applied to every existing state). New states start at SEED_REV. */
const SEED_REV = 3;
function validRoot(st) { return st && st.schemaVersion === 1 && st.settings && Array.isArray(st.slots) && st.schedule && st.schedule.days && Array.isArray(st.sessions); }
function migrate(st) {
  // schema v1: fill any missing keys from defaults (forward-compatible hook)
  const def = defaultSettings();
  st.settings = Object.assign(def, st.settings || {});
  ['daylog', 'gear', 'notes'].forEach(k => { if (!st[k]) st[k] = {}; });
  if (!st.flags) st.flags = [];
  if (!st.appliedPatches || typeof st.appliedPatches !== 'object') st.appliedPatches = {};
  if (!st.runtime) st.runtime = { run: null };
  if (!st.createdDate) st.createdDate = D.today();
  if (!st.schedule.anchor) st.schedule.anchor = { date: st.createdDate || D.today(), session: 'upper' };
  if (!st.settings.choiceLast || typeof st.settings.choiceLast !== 'object') st.settings.choiceLast = {};
  migrateUpperV35(st);
  PRIMARY.forEach(e => { if (!st.slots.find(s => s.id === e.id)) st.slots.push(newSlot(e.id, e.day, e.order, st.createdDate)); });
  // round-2 keys (lossless: only fill what's missing)
  const fill = (k, f) => { if (!st[k] || typeof st[k] !== 'object') st[k] = f(); else { const d = f(); Object.keys(d).forEach(x => { if (st[k][x] === undefined) st[k][x] = d[x]; }); } };
  fill('reading', defaultReading); fill('mind', defaultMind); fill('nutrition', defaultNutrition); fill('chats', defaultChats);
  if (!st.reading.log) st.reading.log = {};
  ['pantry', 'log', 'plans', 'water'].forEach(k => { if (!st.nutrition[k]) st.nutrition[k] = {}; });
  if (!st.nutrition.shopping) st.nutrition.shopping = { manual: [], checked: {} };
  if (!st.nutrition.prefs) st.nutrition.prefs = { showMacros: true, libraryToday: {} };
  if (!st.nutrition.prefs.libraryToday) st.nutrition.prefs.libraryToday = {};
  if (!Array.isArray(st.chats.items)) st.chats.items = defaultChats().items;
  migrateWeight(st);
  // v3.4 routine cut-over: days before this date keep their v3.3 completion (LEGACY_MORNING_V33)
  // cut-over date: never moves forward over days already logged with v3.4-only items (e.g. importing an old backup)
  if (!isYmd(st.settings.routineV34From)) { const v34 = /^(b0_lights|b1_(hops|golf|squat|seiza|breath)|b2_toeyoga|b4_bearcrawl|b6_cold)$/;
    const first = Object.keys(st.daylog || {}).sort().find(d => Object.keys((st.daylog[d] || {}).checks || {}).some(id => v34.test(id)));
    st.settings.routineV34From = first && first < D.today() ? first : D.today(); }
  if (!(st.seedRev >= SEED_REV)) st.seedRev = SEED_REV;
  return st;
}

/* v3.5 Upper day (guarded once by appliedPatches['upper-v35']; generic: any state that still has an old Upper slot).
   Retires 4 slots (history kept), adds the new slots, re-orders, resets the states the change invalidates. Never deletes sessions or slots. */
const UPPER_V35_RETIRE = ['incline_db_curl', 'upper_back_row', 'cable_preacher_curl', 'pushdown_a'];
function migrateUpperV35(st) {
  if (st.appliedPatches['upper-v35'] || !st.slots.some(s => UPPER_V35_RETIRE.includes(s.id) && !s.retired)) return false;
  const t = D.today();
  st.slots.forEach(s => {
    if (!UPPER_V35_RETIRE.includes(s.id) || s.retired) return;
    s.retired = true; s.retiredAt = t;
    const cur = s.history && s.history[s.history.length - 1]; if (cur && !cur.to) cur.to = t;
  });
  PRIMARY.filter(e => e.day === 'upper').forEach(e => {
    let s = st.slots.find(x => x.id === e.id);
    if (!s) { s = newSlot(e.id, 'upper', e.order, t); st.slots.push(s); }
    if (!s.retired) { s.day = 'upper'; s.order = e.order; }
  });
  const sl = id => st.slots.find(x => x.id === id);
  if (sl('lateral_raise')) Object.assign(sl('lateral_raise').state, { calibrationLeft: 1, regressionStreak: 0 });   // now DB (old loads may be cable)
  if (sl('bb_bench')) Object.assign(sl('bb_bench').state, { noProgressCount: 0, benchVariantNext: 'heavy', benchDeloadLeft: 0, benchDeloaded: false });
  if (sl('rear_delt_fly_cable')) sl('rear_delt_fly_cable').state.fatigueValveLeft = 0;   // the valve can't act on a 1-set exercise
  st.settings.deloadClockFrom = t;
  st.appliedPatches['upper-v35'] = iso();
  return true;
}

/* --- Store: single root key, rolling prev copy, try/catch everywhere --- */
const Store = {
  failed: false, disabled: false,
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { if (this.disabled) return true; try { localStorage.setItem(k, v); return true; } catch (e) { this.failed = true; return false; } },
  del(k) { if (this.disabled) return; try { localStorage.removeItem(k); } catch (e) {} },
  load() {
    let st = null;
    try { const r = this.get(KEY); st = r && JSON.parse(r); } catch (e) { st = null; }
    if (!validRoot(st)) { try { const p = this.get(KEY_PREV); st = p && JSON.parse(p); } catch (e) { st = null; } }
    if (!validRoot(st)) st = defaultState();
    return migrate(st);
  },
  save() {
    if (this.disabled) return;
    S.updatedAt = iso();
    const cur = this.get(KEY);
    if (cur) this.set(KEY_PREV, cur);
    const ok = this.set(KEY, JSON.stringify(S));
    this.failed = !ok;
    if (!ok && typeof renderDock === 'function') renderDock();
  },
  saveActive() { if (this.disabled) return; if (A) { if (!this.set(KEY_ACTIVE, JSON.stringify(A))) this.failed = true; } else this.del(KEY_ACTIVE); },
  loadActive() { try { const r = this.get(KEY_ACTIVE); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
};

/* --- Units --- */
const U = {
  lb() { return S.settings.unit === 'lb'; },
  toD(kg) { return U.lb() ? kg / LBK : kg; },
  fromD(v) { return U.lb() ? v * LBK : v; },
  n(v) { if (v == null || isNaN(v)) return '—'; const r = Math.round(v * 10) / 10; return (Math.abs(r - Math.round(r)) < 1e-9 ? String(Math.round(r)) : r.toFixed(1)); },
  f(kg) { return kg == null ? '—' : U.n(U.toD(kg)); },
  u() { return U.lb() ? 'lb' : 'kg'; },
  jumpD(kg) { if (!U.lb()) return kg; return Math.max(2.5, Math.round((kg / LBK) / 2.5) * 2.5); },
  // equipment increment in display units
  inc(exId, slot) {
    const ex = EX[exId], st = S.settings, ov = st.incrementOverrideKg[exId];
    if (ov) return U.lb() ? Math.max(2.5, Math.round(ov / LBK / 2.5) * 2.5) : ov;
    if (U.lb()) { if (BARBELLISH.includes(ex.equipment)) return 2 * Math.min(...st.platesLb); return jumpKg(exId, slot) <= 1.25 ? 2.5 : 5; }
    if (BARBELLISH.includes(ex.equipment)) return Math.min(2 * Math.min(...st.platesKg), jumpKg(exId, slot));
    if (ex.equipment === 'dumbbell') return 2;
    return Math.min(2.5, jumpKg(exId, slot));
  },
  roundTo(v, inc) { return Math.round(v / inc) * inc; },
  floorTo(v, inc) { return Math.floor(v / inc + 1e-9) * inc; }
};

/* --- Schedule --- */
function altSession(date) {
  const a = S.schedule.anchor, d = D.diff(a.date, date);
  return (((d % 2) + 2) % 2 === 0) ? a.session : (a.session === 'upper' ? 'lower' : 'upper');
}
function getDay(date) {
  const st = S.schedule.days[date], dow = D.dow(date);
  const gd = (S.settings.gymByDow && S.settings.gymByDow[dow]) || S.settings.defaultGymTime;
  const base = st ? Object.assign({}, st) : { date, dayType: S.settings.weekdayDefault[dow] || 'off', session: altSession(date), gymTime: gd, events: [], generated: true };
  if (base.flex === undefined) base.flex = dow === 0;
  if (!base.flexTime) base.flexTime = '20:30';
  if (!base.gymTime) base.gymTime = gd;
  if (!base.events) base.events = [];
  return base;
}
function materialize(date) {
  if (!S.schedule.days[date]) { const d = getDay(date); S.schedule.days[date] = { date, dayType: d.dayType, session: d.session, gymTime: d.gymTime, events: [], flex: d.flex, flexTime: d.flexTime }; if (d.routineTime) S.schedule.days[date].routineTime = d.routineTime; }
  return S.schedule.days[date];
}
function reanchor(date, session) {
  S.schedule.anchor = { date, session };
  Object.keys(S.schedule.days).forEach(k => { const d = S.schedule.days[k]; if (k > date && !d.sessionLocked) d.session = altSession(k); });
  materialize(date).session = session;
}
/* Settings → per-weekday gym times: re-time stored FUTURE days that were never hand-edited. Returns the number changed. */
function applyGymDow() {
  const t = D.today(), G = S.settings.gymByDow || {}; let n = 0;
  Object.keys(S.schedule.days).forEach(k => { const d = S.schedule.days[k], g = G[D.dow(k)];
    if (k > t && !d.gymTimeEdited && g && d.gymTime !== g) { d.gymTime = g; n++; } });
  return n;
}
/* --- Private plan patches (hub/patches, private data repo only): {schemaVersion:1, updatedAt, patches:[{id, ops:[…]}]}.
   Each patch applies once (S.appliedPatches[id]); guards (ifEquals / hand-edited days) skip an op, never the bookkeeping. --- */
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/, PATCH_ID_RE = /^[\w-]{1,40}$/;
const isYmd = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && D.ymd(D.parse(v)) === v;
const PATCH_KEYS = {
  workRoutineTime: v => HHMM_RE.test(v), shiftStart: v => HHMM_RE.test(v), shiftEnd: v => HHMM_RE.test(v), defaultGymTime: v => HHMM_RE.test(v),
  gymByDow: v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => /^[0-6]$/.test(k) && (v[k] === '' || HHMM_RE.test(v[k]))),
  baselineDates: v => Array.isArray(v) && v.length <= 60 && v.every(isYmd),
  wake: v => HHMM_RE.test(v), bed: v => HHMM_RE.test(v), baselineStart: v => isYmd(v),
  benchUndulation: v => typeof v === 'boolean'
};
function patchDocOk(doc) { return !!doc && typeof doc === 'object' && doc.schemaVersion === 1 && typeof doc.updatedAt === 'string' && /^\d{4}-\d\d-\d\dT/.test(doc.updatedAt) && !isNaN(Date.parse(doc.updatedAt)) && Array.isArray(doc.patches); }
function applyPatchOp(op) {
  if (!op || typeof op !== 'object') return 0;
  if (op.op === 'setDay') {
    if (!isYmd(op.date) || !['gymTime', 'routineTime'].includes(op.field) || !HHMM_RE.test(op.value) || !HHMM_RE.test(op.ifEquals)) return 0;
    const st = S.schedule.days[op.date];
    if (op.field === 'gymTime' && st && st.gymTimeEdited) return 0;
    if (getDay(op.date)[op.field] !== op.ifEquals || op.value === op.ifEquals) return 0;
    materialize(op.date)[op.field] = op.value; return 1;
  }
  if (op.op === 'setEvent') {
    if (!isYmd(op.date) || typeof op.id !== 'string' || !['note', 'title', 'start', 'end'].includes(op.field) || typeof op.value !== 'string' || op.value.length > 120 || typeof op.ifEquals !== 'string') return 0;
    if ((op.field === 'start' || op.field === 'end') && !HHMM_RE.test(op.value)) return 0;
    const st = S.schedule.days[op.date], e = st && Array.isArray(st.events) ? st.events.find(x => x && x.id === op.id) : null;
    if (!e || (e[op.field] == null ? '' : e[op.field]) !== op.ifEquals || op.value === op.ifEquals) return 0;
    e[op.field] = op.value; if (op.field === 'start') st.events.sort((a, b) => hm2m(a.start) - hm2m(b.start)); return 1;
  }
  if (op.op === 'setSetting') {
    const chk = PATCH_KEYS[op.key]; if (!chk || !chk(op.value)) return 0;
    if ('ifEquals' in op && JSON.stringify(S.settings[op.key]) !== JSON.stringify(op.ifEquals)) return 0;
    const v = op.key === 'gymByDow' ? Object.assign({ 0: '', 1: '', 2: '', 3: '', 4: '', 5: '', 6: '' }, op.value) : clone(op.value);
    if (JSON.stringify(S.settings[op.key]) === JSON.stringify(v)) return 0;
    S.settings[op.key] = v; return 1;
  }
  return 0;   // unknown ops are ignored
}
function applyPatches(doc) {
  if (!patchDocOk(doc)) return 0;
  const AP = S.appliedPatches = S.appliedPatches || {}; let n = 0;
  doc.patches.forEach(p => {
    if (!p || typeof p.id !== 'string' || !PATCH_ID_RE.test(p.id) || !Array.isArray(p.ops) || AP[p.id]) return;
    p.ops.forEach(op => { n += applyPatchOp(op); });
    AP[p.id] = iso();
  });
  return n;
}
function fuelRule(day) {
  if (day.session === 'rest') return { k: 'FUEL', v: 'No coffee after 14:00', coffee: false, txt: 'Rest day. Last coffee by 14:00.' };
  const ok = hm2m(day.gymTime) <= hm2m('14:00');
  return ok ? { k: 'PRE-GYM · ' + day.gymTime, v: 'Coffee OK', coffee: true, txt: 'Coffee OK pre-gym (gym ' + day.gymTime + '). Inside the 400 mg cap; last cup by 14:00.' }
            : { k: 'PRE-GYM · ' + day.gymTime, v: 'OJ + dark chocolate', coffee: false, txt: 'OJ + dark chocolate pre-gym (gym ' + day.gymTime + '). No coffee after 14:00.' };
}
function dayLog(date) { if (!S.daylog[date]) S.daylog[date] = { checks: {} }; if (!S.daylog[date].checks) S.daylog[date].checks = {}; return S.daylog[date]; }
function peekLog(date) { const l = S.daylog[date]; return l ? (l.checks ? l : Object.assign({ checks: {} }, l)) : { checks: {} }; }
function hasPresentation(day) { return day.events.some(e => /PRESENTATION/i.test(e.title)); }

/* --- Morning (v3.4: ONE routine every day at settings.wake — 45 min, short 20; dayType never changes it) --- */
const HOLD_CAP_S = 30, LIFT_SOON_MIN = 120, CAP_CUE = 'Lifting soon — keep holds short';
function isWork(day) { return day.dayType === 'work'; }
function routineMins() { return S.settings.shortRoutine ? 20 : 45; }
function routineStart() { return S.settings.wake; }
function routineEnd(day) { return m2hm(hm2m(routineStart(day)) + routineMins(day)); }
function dressEnd(day) { return m2hm(hm2m(routineEnd(day)) + DRESS_MIN); }
function shiftEnd() { return S.settings.shiftEnd || '17:00'; }
function shiftStart() { return S.settings.shiftStart || '09:00'; }
/* the day's lift comes BEFORE the routine (gym before wake — practically never in v3.4; kept for the cold guard) */
function gymFirst(day) { return day.session !== 'rest' && !!day.gymTime && !!routineStart(day) && hm2m(day.gymTime) < hm2m(routineStart(day)); }
const hh = t => String(t || '').slice(0, 2);
/* gym starts within 2 h AFTER the routine ends → Block 4 static holds capped (dynamic emphasis); a gym before the routine never caps */
function liftSoon(day) {
  if (day.session === 'rest') return false;
  const g = hm2m(day.gymTime), e = hm2m(routineStart(day)) + routineMins(day);
  return g >= hm2m(routineStart(day)) && g - e <= LIFT_SOON_MIN;   // a gym that starts during or ≤2 h after the routine
}
function hasLockedPresentation(day) { return day.events.some(e => e && e.locked && /PRESENT/i.test(e.title || '')); }
/* block clock times for the day (only blocks that have timed items) → [{n, s, e}] in HH:MM */
function blockTimes(date, items) {
  items = items || morningItems(date); const short = S.settings.shortRoutine;
  let t = hm2m(routineStart(getDay(date))); const out = [];
  BLOCKS.forEach(bl => { if (!items.some(i => i.b === bl.n && !i.untimed)) return; const m = short ? (bl.shortMins || 0) : bl.mins; out.push({ n: bl.n, s: m2hm(t), e: m2hm(t + m) }); t += m; });
  return out;
}
function morningItems(date, shortOverride) {
  const day = getDay(date), st = S.settings;
  const sess = day.session === 'lower' ? 'lower' : 'upper';
  const short = shortOverride != null ? !!shortOverride : st.shortRoutine, cap = liftSoon(day), pres = hasLockedPresentation(day);
  return MORNING.filter(i => {
    if (i.only === 'present' && !pres) return false;
    if (i.phase && i.phase !== st.balancePhase) return false;
    if (i.sess && i.sess !== sess) return false;
    if (short && !i.short && !i.untimed) return false;
    return true;
  }).map(i => {
    const o = Object.assign({}, i);
    if (i.textBySession && i.textBySession[sess]) o.text = i.textBySession[sess];
    if (i.durBySession && i.durBySession[sess]) o.dur = i.durBySession[sess];
    if (i.secsBySession && i.secsBySession[sess] != null) o.secs = i.secsBySession[sess];
    if (i.cuesBySession && i.cuesBySession[sess]) o.cues = i.cuesBySession[sess].concat(i.cues);
    if (short && i.short && typeof i.short === 'object') Object.keys(i.short).forEach(k => { o[k] = i.short[k]; });
    if (cap && i.cap) { o.text = i.cap.text || o.text; o.dur = i.cap.dur; o.secs = i.cap.secs; o.holdCap = HOLD_CAP_S; o.capCue = CAP_CUE;
      o.cues = [CAP_CUE].concat(i.cap.cues || [], (o.cues || []).filter(c => !/45–60 s|≤30 s/.test(c))); }
    return o;
  });
}
/* v3.3 item list for a day logged before the v3.4 cut-over (ids only) */
function legacyMorningIds(date, short) {
  const day = getDay(date), st = S.settings, sess = day.session === 'lower' ? 'lower' : 'upper', aw = isWork(day);
  const trip = aw && hm2m(day.routineTime || st.workRoutineTime || '12:15') - hm2m(shiftEnd()) <= 30;
  return LEGACY_MORNING_V33.filter(i => !(i.only && i.only !== (trip ? 'trip' : 'notrip')) && !(i.offOnly && aw) && !(i.phase && i.phase !== st.balancePhase) && !(i.sess && i.sess !== sess) && !(short && !i.s)).map(i => i.id);
}
function isLegacyDay(date) { const c = S.settings.routineV34From; return !!c && date < c; }
/* Routine at ≥80% claims the day (full OR short list — toggling SHORT later never rewrites history). Untimed items don't count. */
function morningDone(date) {
  const c = peekLog(date).checks, r = ids => ids.length > 0 && ids.filter(id => c[id]).length / ids.length >= 0.8;
  if (isLegacyDay(date)) return r(legacyMorningIds(date, false)) || r(legacyMorningIds(date, true));
  const ids = sh => morningItems(date, sh).filter(i => !i.untimed).map(i => i.id);
  return r(ids(false)) || r(ids(true));
}
/* baseline test (v3.1 fields): first routine on/after settings.baselineStart, retest 14 days after the capture */
function baselineCaptured(lg) { return !!lg && (lg.eyesClosedHoldL != null || lg.eyesClosedHoldR != null || lg.deepSquatHeelsDown != null); }
function baselineDue(date) {
  const bs = S.settings.baselineStart; if (!isYmd(bs) || date < bs) return null;
  const caps = Object.keys(S.daylog).filter(d => d >= bs && baselineCaptured(S.daylog[d])).sort();
  if (!caps.length) return 'test';
  const t = caps[0]; if (date <= t) return 'test';
  const re = D.add(t, 14); if (date < re) return null;
  const r2 = caps.find(d => d >= re); return !r2 || date <= r2 ? 'retest' : null;
}
/* --- Evening (v3.4: derived from settings.bed — reading = the 45 min before bed, wind-down starts 2 h before) --- */
function wdTime(w) { return w.t || m2hm(hm2m(S.settings.bed) + (w.rel || 0)); }
function readStart() { return m2hm(hm2m(S.settings.bed) - READ_MIN); }
function windStart() { return m2hm(hm2m(S.settings.bed) - WIND_MIN); }
function wdFill(t) { return typeof t === 'string' ? t.replace(/\{bed\}/g, S.settings.bed).replace(/\{wake\}/g, S.settings.wake).replace(/\{read\}/g, readStart()) : t; }
function windItems() { return WINDDOWN.map(w => Object.assign({}, w, { t: wdTime(w), text: wdFill(w.text), dur: wdFill(w.dur), cues: (w.cues || []).map(wdFill) })); }
function lastLiftEndMs() {
  let t = 0;
  S.sessions.forEach(s => { const f = Date.parse(s.finishedAt || s.startedAt); if (f > t) t = f; });
  if (A) A.entries.forEach(e => e.sets.forEach(x => { const f = Date.parse(x.doneAt); if (f > t) t = f; }));
  return t || null;
}
function coldGuard() { const t = lastLiftEndMs(); if (!t) return null; const h = (now() - t) / 3.6e6; return h < 6 && h >= 0 ? h : null; }

/* --- Streaks --- */
function streakBack(test, skip) {
  let d = D.today(), n = 0;
  if (!test(d)) d = D.add(d, -1); // today not done yet doesn't break the streak
  for (let i = 0; i < 800; i++) {
    if (d < S.createdDate) break;
    if (skip && skip(d)) { d = D.add(d, -1); continue; }
    if (test(d)) n++; else break;
    d = D.add(d, -1);
  }
  return n;
}
function sessionDates() { const s = new Set(); S.sessions.forEach(x => s.add(x.date)); return s; }
function streaks() {
  const sd = sessionDates();
  return {
    morning: streakBack(d => morningDone(d)), // v3.4: same routine every day; pre-cut-over days use the v3.3 list
    training: streakBack(d => sd.has(d)),
    wake: streakBack(d => !!peekLog(d).wake715),
    sleep: streakBack(d => !!peekLog(d).bedOnTime),
    read: streakBack(d => { const r = S.reading && S.reading.log[d]; return !!(r && r.min > 0); })
  };
}
function sleepAvg(date) {
  date = date || D.today(); const v = [];
  for (let i = 0; i < 7; i++) { const l = S.daylog[D.add(date, -i)]; if (l && typeof l.sleptH === 'number') v.push(l.sleptH); }
  return v.length ? sum(v) / v.length : null;
}
function isExamWeek(date) { return !!S.settings.examWeek && (!S.settings.examWeekUntil || (date || D.today()) <= S.settings.examWeekUntil); }
function isDeload(date) { const u = S.settings.deloadUntil; return !!u && (date || D.today()) <= u; }

/* ===== ENGINE (pure-ish; operate on a state object) ===== */
function e1rm(load, reps) { return load * (1 + Math.min(reps, 12) / 30); }
function metric(ex, set) { if (!set) return 0; if (ex.equipment === 'bodyweight' && !(set.loadKg > 0)) return set.reps; return e1rm(set.loadKg, set.reps); }
function variantRange(ex, variant) { if (ex.variants && ex.variants[variant]) return ex.variants[variant].range.slice(); if (variant === 'heavy') return [3, 5]; if (variant === 'moderate') return [6, 8]; return [ex.repMin, ex.repMax]; }
function exposuresIn(sessions, exId, variant) {
  const out = [];
  sessions.forEach(s => s.entries.forEach(e => {
    if (e.exerciseId === exId && e.sets && e.sets.length && (!variant || (e.variant || 'heavy') === variant))
      out.push({ date: s.date, at: s.startedAt, sets: e.sets, top: e.sets[0], variant: e.variant, sessionId: s.id, slotId: e.slotId });
  }));
  out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return out;
}
function exposures(exId, variant) { return exposuresIn(S.sessions, exId, variant); }
function slotById(id, st) { return (st || S).slots.find(s => s.id === id); }
function jumpKg(exId, slot) {
  const ov = S.settings.incrementOverrideKg[exId]; if (ov) return ov;
  if (exId === 'rdl') return (slot && (slot.state.rdlStalled || (slot.state.stallFlags || []).length)) ? 2.5 : 5;
  return EX[exId].loadJumpKg;
}
function rdlVariant(slot, exId) { return (exId === 'rdl' && S.settings.rdlUndulation) ? ((slot && slot.state.rdlVariantNext) || 'heavy') : undefined; }
/* --- Bench heavy/light (v3.5; RDL variant pattern). Variant-less (old) entries = heavy. Light never feeds stall / regression / PR / calibration. --- */
const BENCH = 'bb_bench';
function benchOn(exId) { return exId === BENCH && !!(EX[exId] && EX[exId].variants); }
function benchStep() { return U.lb() ? 5 : 2.5; }
/* derived bench loads are FLOORED to the plate step in display units (lb 5) before display, so suggestDisplayKg's nearest-step rounding can't move them */
function benchFloor(kg) { return U.fromD(U.floorTo(Math.round(U.toD(kg) * 100) / 100, benchStep())); }
function benchRound(kg) { return U.fromD(U.roundTo(U.toD(kg), benchStep())); }
function benchUp(kg) { return U.fromD(U.toD(kg) + benchStep()); }
function benchBackoffKg(topKg) { return topKg == null ? null : benchFloor(topKg * EX[BENCH].variants.heavy.backoff.pct); }
function slotVariant(slot, exId) {
  if (benchOn(exId)) return S.settings.benchUndulation ? ((slot && slot.state.benchVariantNext) || 'heavy') : 'heavy';
  return rdlVariant(slot, exId);
}
function suggestBench(slot, variant, res) {
  const V = EX[BENCH].variants, st = slot ? slot.state : null, t = D.today(), u = U.u();
  const heavy = exposures(BENCH, 'heavy'), last = heavy.length ? heavy[heavy.length - 1] : null;
  const dl = isDeload(), bdl = !!(st && st.benchDeloadLeft > 0);
  res.computed = true;
  if (variant === 'light') {
    const L = V.light; res.repTarget = L.range.slice(); res.sets = L.sets; res.rir = '3–4'; res.kind = 'light';
    if (!last) { res.computed = false; res.kind = 'find'; res.reason = 'LIGHT · FIND LOAD · no heavy history yet'; }
    else { res.loadKg = benchFloor(L.pctE1rm * e1rm(last.top.loadKg, last.top.reps)); res.reason = 'LIGHT · ' + Math.round(L.pctE1rm * 100) + '% of heavy e1RM · paused reps'; }
    if (dl || bdl) { res.sets = 1; res.kind = dl ? 'deload' : 'deload-bench'; res.reason = (dl ? 'DELOAD' : 'BENCH DELOAD') + ' · light 1×5 @RIR 3–4'; }
    return res;
  }
  const H = V.heavy; res.repTarget = H.range.slice(); res.rir = H.rir; res.sets = 2; res.backoff = true;
  if (st && st.loadOverride && st.loadOverride.exId === BENCH) {
    res.loadKg = st.loadOverride.loadKg; res.kind = 'reset'; res.reason = 'STALL RESET −10% · rebuild';
  } else if (!last) {
    res.computed = false; res.kind = 'find'; res.reason = 'HEAVY · FIND LOAD · no history';
  } else if (D.diff(last.date, t) >= 14) {
    res.loadKg = benchRound(last.top.loadKg * 0.95); res.kind = 'reentry'; res.rir = '2'; res.preGapKg = last.top.loadKg;
    res.reason = 'RE-ENTRY · ' + D.diff(last.date, t) + ' days since the last heavy day · 95% · 3–5 @RIR2';
  } else {
    const top = last.top, prev = heavy.length > 1 ? heavy[heavy.length - 2] : null, rirS = top.rir != null ? ' @RIR' + top.rir : '';
    if (prev && D.diff(prev.date, last.date) >= 14) {   // the last heavy day was a re-entry → exit rule
      if (top.reps >= 4 && top.rir != null && top.rir >= 2) { res.loadKg = Math.max(prev.top.loadKg, top.loadKg); res.kind = 'exit'; res.reason = 'Re-entry ' + top.reps + rirS + ' · back to ' + U.f(benchFloor(prev.top.loadKg)) + ' ' + u; }
      else { res.loadKg = benchUp(top.loadKg); res.kind = 'exit'; res.reason = 'Re-entry ' + top.reps + (top.rir != null ? rirS : ' (no RIR)') + ' · +' + benchStep() + ' ' + u; }
    } else if (top.reps >= 5 && top.rir != null && top.rir >= 2) { res.loadKg = benchUp(top.loadKg); res.kind = 'jump'; res.reason = '+' + benchStep() + ' ' + u + ' · hit ' + top.reps + rirS + ' last time'; }
    else if (top.reps >= 3) { res.loadKg = top.loadKg; res.kind = 'reps'; res.reason = 'Same load · ' + top.reps + (top.rir != null ? rirS : ' (no RIR)') + ' last time'; }
    else { const back = prev && prev.top.loadKg < top.loadKg - 0.01; res.loadKg = back ? prev.top.loadKg : top.loadKg * 0.95; res.kind = 'revert'; res.reason = 'Under 3 · back to ' + (back ? U.f(benchFloor(prev.top.loadKg)) + ' ' + u : '−5%'); }
  }
  if (res.loadKg != null) res.loadKg = benchFloor(res.loadKg);
  // a deload inside a long gap keeps the re-entry load
  if (dl) { res.sets = 1; res.backoff = false; res.repTarget = [3, 3]; res.rir = '3'; if (last && res.kind !== 'reentry') res.loadKg = benchFloor(last.top.loadKg); res.kind = 'deload'; res.reason = 'DELOAD · heavy 1×3 · same load · no back-off'; }
  else if (bdl) { res.sets = 1; res.backoff = false; res.kind = 'deload-bench'; res.reason = 'BENCH DELOAD ' + (3 - st.benchDeloadLeft) + '/2 · top set only, no back-off · ' + res.reason; }
  return res;
}
function progressEvent(ex, top, prev3, rMin) {
  if (!prev3.length) return false;
  const m = metric(ex, top), best = Math.max(...prev3.map(x => metric(ex, x.top)));
  if (m >= best * 1.005) return true;
  const same = prev3.filter(x => near(x.top.loadKg, top.loadKg));
  if (same.length && top.reps >= Math.max(...same.map(x => x.top.reps)) + 1) return true;
  const maxLoad = Math.max(...prev3.map(x => x.top.loadKg));
  if (top.loadKg > maxLoad + 0.01 && top.reps >= rMin) return true;
  return false;
}
/* Progression (03 §D) → suggestion for next exposure */
function suggest(exId, slot, opts) {
  opts = opts || {};
  const ex = EX[exId], variant = opts.variant !== undefined ? opts.variant : slotVariant(slot, exId);
  const [rMin, rMax] = variantRange(ex, variant);
  const hist = exposures(exId, variant);
  const res = { loadKg: null, repTarget: [rMin, rMax], sets: setsPlanned(ex.sets), rir: ex.targetRIR, reason: '', kind: 'find', variant, computed: false };
  const st = slot ? slot.state : null;
  const last = hist.length ? hist[hist.length - 1].top : null;
  if (benchOn(exId) && (variant === 'heavy' || variant === 'light')) return suggestBench(slot, variant, res);
  if (st && st.loadOverride && st.loadOverride.exId === exId) {
    res.loadKg = st.loadOverride.loadKg; res.kind = 'reset'; res.computed = true; res.reason = 'STALL RESET −10% · rebuild with double progression';
  } else if (!hist.length) {
    if (variant === 'moderate') {
      const heavy = exposures(exId, 'heavy');
      if (heavy.length) { res.loadKg = U.floorTo(heavy[heavy.length - 1].top.loadKg * 0.85, 2.5); res.kind = 'moderate'; res.computed = true; res.reason = 'Moderate day · ~85% of heavy'; }
    }
    if (res.loadKg == null) res.reason = 'FIND LOAD · no history';
  } else {
    const prevE = hist.length > 1 ? hist[hist.length - 2].top : null;
    const jump = jumpKg(exId, slot);
    if (last.reps >= rMax && (last.rir == null || last.rir <= rirMax(ex.targetRIR))) {
      const failedJump = hist.some(h => near(h.top.loadKg, last.loadKg + jump) && h.top.reps < rMin);
      if (ex.equipment === 'dumbbell' && failedJump && last.reps < rMax + 2) {
        res.loadKg = last.loadKg; res.repTarget = [last.reps + 1, rMax + 2]; res.kind = 'extend'; res.reason = 'Next DB too big · extend to ' + (rMax + 2) + ' reps first';
      } else {
        res.loadKg = last.loadKg + jump; res.kind = 'jump'; res.computed = true;
        res.reason = '+' + U.n(U.jumpD(jump)) + ' · hit ' + last.reps + (last.rir != null ? ' @RIR' + last.rir : '') + ' last time';
      }
    } else if (last.reps < rMin && prevE && last.loadKg > prevE.loadKg + 0.01) {
      res.loadKg = prevE.loadKg; res.kind = 'revert';
      res.repTarget = [Math.min(rMax, Math.max(rMin, prevE.reps + 1)), rMax];
      res.reason = 'Under ' + rMin + ' after the jump · back to ' + U.f(prevE.loadKg) + ', add reps';
    } else {
      res.loadKg = last.loadKg; res.kind = 'reps';
      res.repTarget = [Math.max(rMin, Math.min(rMax, last.reps + 1)), rMax];
      res.reason = last.reps >= rMax ? 'Hit ' + last.reps + ' but RIR ' + last.rir + ' > target · own it' : 'Same load · beat ' + last.reps + ' reps';
    }
  }
  if (ex.sets === '1-2') {
    if (st && st.fatigueValveLeft > 0) { res.sets = 1; res.rir = '2'; res.reason += ' · FATIGUE: 1 set @RIR2'; }
    else { const sa = sleepAvg(); if (sa != null && sa < 7) { res.sets = 1; res.reason += ' · sleep ' + U.n(sa) + ' h avg → 1 set'; } }
    if (st && st.extraSet) { res.sets = 2; res.reason += ' · +1 set (stall response)'; }
  }
  if (isDeload()) { res.sets = 1; res.rir = '3'; res.repTarget = [rMin, rMax]; if (last) res.loadKg = last.loadKg; res.computed = false; res.reason = 'DELOAD · 1 set @RIR3 · same load'; res.kind = 'deload'; }
  return res;
}
function suggestDisplayKg(sug, exId, slot) {
  if (sug.loadKg == null) return null;
  if (U.lb()) return U.fromD(U.roundTo(U.toD(sug.loadKg), U.inc(exId, slot)));
  return sug.computed ? U.roundTo(sug.loadKg, U.inc(exId, slot)) : sug.loadKg;
}
function rotateTarget(slot) {
  const prim = EX[slot.id.replace(/^opt_/, '')];
  const alts = (prim.alternatives || []).map(a => a.id).filter(id => id !== slot.currentExerciseId && EX[id]);
  const prevEx = slot.history.length > 1 ? slot.history[slot.history.length - 2].exerciseId : null;
  if (!alts.length) return null;
  return (alts[0] === prevEx && alts[1]) ? alts[1] : alts[0];
}
/* Rotation + progression state engine (03 §B), run on Finish. st = {slots, flags, sessions, settings}. Returns raised flags. */
function runEngines(st, sess) {
  const raised = [], today = sess.date;
  const sa = sleepAvg(today);
  const exam = st.settings.examWeek && (!st.settings.examWeekUntil || today <= st.settings.examWeekUntil), fuel = bwFuelCtx(today, st.weight || S.weight);
  const fatigueCtx = exam || (sa != null && sa < 7) || !!fuel;
  const ctxWhy = exam ? 'exam week' : (sa != null && sa < 7) ? 'sleep < 7 h' : fuel ? 'bodyweight falling ' + sgnPct(fuel.pct) + '/wk: likely under-fuelled, eat the FUEL plan' : '';
  sess.entries.forEach(e => {
    if (!e.sets.length || !e.slotId || e.slotId.indexOf('opt:') === 0) return;
    const slot = st.slots.find(s => s.id === e.slotId); if (!slot) return;
    const ex = EX[e.exerciseId], s = slot.state;
    const isBench = benchOn(ex.id) && slot.id === BENCH, bv = isBench ? (e.variant || 'heavy') : e.variant;
    const prev = exposuresIn(st.sessions, e.exerciseId, bv).filter(x => x.sessionId !== sess.id);
    const top = e.sets[0], m = metric(ex, top);
    const [rMin] = variantRange(ex, bv);
    const isComp = ex.kind === 'compound', thr = ex.stallAfter || (isComp ? 6 : 4);
    const flag = (kind, detail) => { const f = { date: today, slotId: slot.id, exerciseId: ex.id, kind, detail, resolved: false }; st.flags.push(f); raised.push(f); return f; };
    const resolve = kinds => st.flags.forEach(f => { if (f.slotId === slot.id && !f.resolved && kinds.includes(f.kind)) f.resolved = true; });
    const pain = () => {
      const maxPain = Math.max(0, ...e.sets.map(x => x.pain || 0));
      s.painStreak = maxPain > 0 ? (s.painStreak || 0) + 1 : 0;
      if (maxPain >= 3 || (maxPain > 0 && (s.lastPain || 0) > 0)) flag('pain', 'Pain ' + maxPain + '/10 — SWAP NOW to a joint-friendly alternative');
      else if (maxPain === 0) resolve(['pain']);
      s.lastPain = maxPain;
    };
    // BENCH: alternation advances only on saved sessions with a bench set; a bench-deload day counts down either variant
    const wasBdl = isBench && s.benchDeloadLeft > 0;
    if (wasBdl) s.benchDeloadLeft--;
    if (isBench && st.settings.benchUndulation) s.benchVariantNext = bv === 'light' ? 'heavy' : 'light';
    if (isBench && bv === 'light') { pain(); return; }   // light: pain only — no progression, stall, regression, PR or calibration effects
    // heavy re-entry / deload / bench-deload days don't count toward stall or regression
    const sk = (e.suggestion || {}).kind;
    const noCount = isBench && (!!sess.deload || wasBdl || ['reentry', 'deload', 'deload-bench'].includes(sk) || (prev.length > 0 && D.diff(prev[prev.length - 1].date, today) >= 14));
    if (s.loadOverride && s.loadOverride.exId === ex.id) s.loadOverride = null;
    if (s.fatigueValveLeft > 0) s.fatigueValveLeft--;
    // PAIN
    pain();
    if (noCount) return;
    // REGRESSION (B5)
    const win = prev.filter(x => D.diff(x.date, today) <= 28);
    const best4 = win.length ? Math.max(...win.map(x => metric(ex, x.top))) : null;
    s.regressionStreak = (best4 != null && m <= best4 * 0.95) ? (s.regressionStreak || 0) + 1 : 0;
    if (s.regressionStreak >= 2) { s.fatigueValveLeft = 2; s.regressionStreak = 0; flag('fatigue', '≥5% under 4-wk best twice — 1 set @RIR2 for the next 2 exposures'); }
    // PROGRESS / STALL (B1-B3)
    const prog = progressEvent(ex, top, prev.slice(-3), rMin);
    let stalled = false;
    if (s.calibrationLeft > 0) { s.calibrationLeft--; s.noProgressCount = 0; }
    else if (prog) { s.noProgressCount = 0; s.resetActive = null; s.extraSet = false; if (isBench) s.benchDeloaded = false; resolve(['stall', 'fatigue', 'deload-bench']); }
    else {
      s.noProgressCount = (s.noProgressCount || 0) + 1;
      if (s.resetActive) s.resetActive.exposuresSince++;
      if (s.resetActive && s.resetActive.exposuresSince >= thr) {
        s.resetActive = null; s.noProgressCount = 0; const alt = rotateTarget(slot);
        flag('rotate', 'Still stalled ' + thr + ' exposures after reset — swap to ' + (alt ? EX[alt].name : 'an alternative'));
      } else if (s.noProgressCount >= thr) {
        stalled = true; s.noProgressCount = 0;
        if (fatigueCtx) {
          flag('stall', 'STALL — likely ' + (fuel && !exam && !(sa != null && sa < 7) ? 'fuel' : 'fatigue') + ', not exercise (' + ctxWhy + '). Not counted toward rotation.').fatigue = true;
        } else if (isBench && !s.benchDeloaded) {
          // bench: first stall (3 flat heavy days) → 2 lighter Upper days; a further 3 flat → the −10% reset below
          s.benchDeloaded = true; s.benchDeloadLeft = 2;
          flag('deload-bench', 'BENCH STALL · ' + thr + ' heavy days flat → next 2 Upper days: heavy top set only (no back-off), light 1×5');
        } else {
          s.stallFlags = (s.stallFlags || []).concat([today]);
          if (ex.id === 'rdl') s.rdlStalled = true;
          const recent = s.stallFlags.filter(d => D.diff(d, today) <= 42);
          if (recent.length >= 2) {
            const alt = rotateTarget(slot); flag('rotate', 'Second stall in 6 weeks — swap to ' + (alt ? EX[alt].name : 'an alternative'));
          } else if (isComp) {
            const j = jumpKg(ex.id, slot), nl = isBench ? benchFloor(top.loadKg * 0.9) : Math.max(0, U.floorTo(top.loadKg * 0.9, j));
            s.loadOverride = { exId: ex.id, loadKg: nl }; s.resetActive = { since: today, exposuresSince: 0 };
            flag('stall', 'STALL. RESET LOAD −10% → ' + U.f(nl) + ' ' + U.u() + ', rebuild.');
          } else {
            if (ex.sets === '1-2') { s.extraSet = true; flag('stall', 'STALL. Keep load, add set 2 next time.'); }
            else flag('stall', 'STALL. Keep load, add 2–4 lengthened partials after failure.');
          }
        }
      }
    }
    // FRESH (B8)
    if (!isComp && prog && !stalled) {
      const cur = slot.history[slot.history.length - 1];
      if (D.diff(cur.from, today) >= 70 && !st.flags.some(f => f.slotId === slot.id && f.kind === 'fresh' && f.date >= cur.from))
        flag('fresh', 'Still progressing at 10 weeks — optional fresh-stimulus swap');
    }
    if (ex.id === 'rdl' && st.settings.rdlUndulation) s.rdlVariantNext = (e.variant === 'heavy' || !e.variant) ? 'moderate' : 'heavy';
  });
  // DELOAD suggestion: ≥3 slots tripped fatigue within 7 days
  const fatSlots = new Set(st.flags.filter(f => f.kind === 'fatigue' && D.diff(f.date, today) <= 7).map(f => f.slotId));
  if (fatSlots.size >= 3 && !st.flags.some(f => f.kind === 'deload' && D.diff(f.date, today) <= 7)) {
    const f = { date: today, slotId: '*', exerciseId: '*', kind: 'deload', detail: '3+ lifts regressing this week — deload: 1 set @RIR3, same loads', resolved: false };
    st.flags.push(f); raised.push(f);
  }
  return raised;
}
function computePRs(sess, sessions) {
  const prs = [];
  sess.entries.forEach(e => {
    if (!e.sets.length) return;
    const ex = EX[e.exerciseId], vb = !!ex.variants;   // bench: PRs only from HEAVY TOP sets (no back-off, no light)
    if (vb && (e.variant || 'heavy') !== 'heavy') return;
    const prev = exposuresIn(sessions, e.exerciseId, vb ? 'heavy' : undefined).filter(x => x.sessionId !== sess.id);
    if (!prev.length) return;
    const top = e.sets[0], m = metric(ex, top);
    if (m > Math.max(...prev.map(x => metric(ex, x.top))) + 1e-9) prs.push({ exerciseId: ex.id, kind: 'e1rm', value: m });
    const allSets = []; prev.forEach(x => (vb ? [x.top] : x.sets).forEach(y => { if (!y.backoff) allSets.push(y); }));
    const work = vb ? [top] : e.sets.filter(y => !y.backoff);
    const bestSet = work.reduce((a, b) => (b.loadKg > a.loadKg ? b : a), work[0]);
    if (bestSet.loadKg > Math.max(...allSets.map(y => y.loadKg)) + 0.01) prs.push({ exerciseId: ex.id, kind: 'load', value: bestSet.loadKg });
    else {
      const same = allSets.filter(y => near(y.loadKg, top.loadKg));
      if (same.length && top.reps > Math.max(...same.map(y => y.reps))) prs.push({ exerciseId: ex.id, kind: 'reps@load', value: top.reps, loadKg: top.loadKg });
    }
  });
  return prs;
}
function livePR(entry) {
  if (!entry.sets.length) return false;
  const ex = EX[entry.exerciseId]; if (ex.variants && (entry.variant || 'heavy') !== 'heavy') return false;
  const prev = exposures(entry.exerciseId, ex.variants ? 'heavy' : undefined);
  if (!prev.length) return false;
  return metric(ex, entry.sets[0]) > Math.max(...prev.map(x => metric(ex, x.top))) + 1e-9;
}

/* --- Slots for a session --- */
function ensureOptSlot(exId) {
  let s = S.slots.find(x => x.id === 'opt_' + exId);
  if (!s) { s = newSlot('opt_' + exId, 'lower', EX[exId].order, D.today()); S.slots.push(s); }
  return s;
}
/* v3.5: slot meta lives on the slot's PRIMARY exercise (survives swaps): superset 'ss6' + ssPos 1/2, either/or choiceGroup 'press8' */
const slotEx = sl => EX[sl.id.replace(/^opt_/, '')] || {};
const slotSort = (a, b) => a.order - b.order || (slotEx(a).ssPos || 0) - (slotEx(b).ssPos || 0);
function choiceMembers(g) { return S.slots.filter(s => !s.retired && s.id.indexOf('opt_') !== 0 && slotEx(s).choiceGroup === g); }
function choicePick(g) {
  const m = choiceMembers(g), last = (S.settings.choiceLast || {})[g];
  return m.find(s => s.id === last) || m.find(s => slotEx(s).choiceDefault) || m[0] || null;
}
function slotsFor(type) {
  // v3.5: moveArmsToLower is inert (its ids are gone / repurposed); retired slots never appear; one member per either/or group
  const st = S.settings;
  const base = S.slots.filter(s => s.id.indexOf('opt_') !== 0 && !s.retired);
  if (type === 'upper') return base.filter(s => s.day === 'upper' && (!slotEx(s).choiceGroup || choicePick(slotEx(s).choiceGroup) === s)).sort(slotSort);
  let res = base.filter(s => s.day === 'lower').sort((a, b) => a.order - b.order);
  if (st.fifthLowerSlot && EX[st.fifthLowerSlot]) {
    const sl = ensureOptSlot(st.fifthLowerSlot);
    const pos = (st.fifthLowerSlot === 'hack_squat' || st.fifthLowerSlot === 'bulgarian_split_squat') ? 1 : res.length;
    res.splice(pos, 0, sl);
  }
  return res;
}
/* positions shown to him: a superset pair counts once (12 Upper slots = 13 exercises) */
function slotPositions(list) { return list.filter(sl => (slotEx(sl).ssPos || 1) === 1 || !list.some(x => x !== sl && slotEx(x).superset === slotEx(sl).superset)).length; }
function estMinutes(type) {
  return Math.round(sum(slotsFor(type).map(sl => { const ex = EX[sl.currentExerciseId], se = slotEx(sl);
    const rest = se.ssPos === 1 ? 15 : (ex.variants && ex.variants.heavy ? ex.variants.heavy.restSec : ex.restSec);
    return setsPlanned(ex.sets) * (45 + rest) + ex.warmupSets * 75; })) / 60);
}

/* --- Warm-up ramp (03 §A) --- */
function warmups(exId, topKg, slot, variant) {
  const ex = EX[exId]; if (!ex.warmupSets) return [];
  const isBar = BARBELLISH.includes(ex.equipment);
  const bar = isBar ? U.fromD(barD(ex)) : 0;
  let plan;
  if (variant === 'light' && ex.variants) plan = [[0, 10], [.5, 5], [.7, 3]];   // v3.5 light bench: short ramp
  else if (ex.warmupSets >= 4) plan = [[0, exId === 'rdl' || ex.id.indexOf('rdl') >= 0 ? 8 : 10], [.4, 6], [.6, 4], [.75, 2], [.875, 1]];
  else if (exId === 'leg_extension' || exId === 'single_leg_extension') plan = [[.5, 10], [.7, 5]];
  else if (ex.warmupSets === 2) plan = [[.5, 8], [.75, 4]];
  else if (ex.kind === 'compound') plan = /row/.test(exId) ? [[.6, 5]] : [[.7, 4]];
  else plan = [[.5, 8]];
  const inc = U.inc(exId, slot);
  return plan.map(([p, r]) => {
    if (topKg == null) return { pct: p, reps: r, kg: null, label: (p === 0 ? 'BAR' : Math.round(p * 100) + '%') + '×' + r };
    let d = p === 0 ? U.toD(bar) : U.floorTo(U.toD(topKg) * p, inc);
    if (isBar) d = Math.max(d, U.toD(bar));
    const kg = U.fromD(d);
    return { pct: p, reps: r, kg, label: U.n(d) + '×' + r };
  });
}
/* bar weight in display units (lb: nearest 5 → 20 kg bar = 45 lb) */
function barD(ex) { const kg = ex.equipment === 'smith' ? S.settings.barKg.smith : S.settings.barKg.barbell; return U.lb() ? Math.round(kg / LBK / 5) * 5 : kg; }
/* --- Plates per side --- */
function plates(exId, kg) {
  const ex = EX[exId]; if (!BARBELLISH.includes(ex.equipment) || kg == null) return '';
  const lb = U.lb(), bar = barD(ex);
  let side = (U.toD(kg) - bar) / 2;
  if (side < -0.01) return 'below bar (' + U.n(bar) + ')';
  if (side < 0.01) return 'bar only';
  const inv = (lb ? S.settings.platesLb : S.settings.platesKg).slice().sort((a, b) => b - a), out = [];
  inv.forEach(p => { while (side >= p - 1e-6) { out.push(p); side -= p; } });
  return out.map(x => String(Math.round(x * 100) / 100)).join(' · ') + ' /side' + (side > 0.05 ? ' (+' + U.n(side) + ')' : '');
}
