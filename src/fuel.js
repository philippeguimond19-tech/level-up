/* ===== FUEL — nutrition engine + UI (research/09_nutrition_spec.md). The app only does arithmetic; the plan comes from hub/nutrition. ===== */
const SLOT_KINDS = ['breakfast', 'lunch', 'dinner', 'snack', 'pre-gym', 'post-gym'];
const DEF_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'];
const ID_RE = /^[a-z0-9_]{2,40}$/, HM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAYKEY_RE = /^(work|off|library|training|rest|mon|tue|wed|thu|fri|sat|sun|\d{8})$/;
const MAC = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar'];
const GOAL = { kcal: 'calories', protein: 'protein_g', carbs: 'carbs_g', fat: 'fat_g', fiber: 'fiber_g', sugar: 'sugar_g' };
const SHARE_DEF = { breakfast: 1, lunch: 1, dinner: 1, 'post-gym': 1.2, 'pre-gym': 0.25, snack: 0.4 };
const CATS = ['fruit', 'vegetable', 'protein', 'dairy', 'grain', 'fat', 'sweet', 'drink', 'condiment', 'other'];
const ymd8 = d => d.replace(/-/g, '');
const r5 = m => Math.round(m / 5) * 5;

/* ---------- §6 validation ---------- */
function nutValidate(raw, opts) {
  try { return nutValidate0(raw, opts); } catch (e) { return { ok: false, fatal: 'malformed doc: ' + (e && e.message || e), warnings: [] }; }   // never let a bad hub doc crash the app
}
function nutValidate0(raw, opts) {
  const fatal = r => ({ ok: false, fatal: r, warnings: [] }), CAP = opts && opts.merged ? 409600 : 204800;   // main + hub/nutrition_recipes merged: 400 KB
  let doc = raw;
  if (typeof raw === 'string') { if (raw.length > CAP) return fatal('size > ' + CAP / 1024 + ' KB'); try { doc = JSON.parse(raw); } catch (e) { return fatal('not JSON'); } }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return fatal('not an object');
  let size = 0; try { size = JSON.stringify(doc).length; } catch (e) { return fatal('not serialisable'); }
  if (size > CAP) return fatal('size > ' + CAP / 1024 + ' KB' + (CAP === 204800 ? ' — split recipes into hub/nutrition_recipes' : ''));
  if (doc.schemaVersion !== 1) return fatal('schemaVersion ' + doc.schemaVersion + ' unsupported — update the app');
  if (!doc.updatedAt || isNaN(Date.parse(doc.updatedAt))) return fatal('updatedAt missing or not ISO');
  doc = clone(doc); const W = [];
  const idErr = (arr, label) => { const seen = new Set(); for (const x of (Array.isArray(arr) ? arr : [])) {
    if (!x || !ID_RE.test(x.id || '')) return label + ' id invalid: ' + (x && x.id); if (/^u_/.test(x.id)) return label + ' id uses the reserved u_ prefix: ' + x.id;
    if (seen.has(x.id)) return 'duplicate ' + label + ' id: ' + x.id; seen.add(x.id); } return null; };
  const e = idErr(doc.ingredients, 'ingredient') || idErr(doc.recipes, 'recipe'); if (e) return fatal(e);
  const num = v => typeof v === 'number' && isFinite(v);
  doc.ingredients = (Array.isArray(doc.ingredients) ? doc.ingredients : []).filter(i => {
    const c = nutCheckIng(i);
    if (c.errs.length) { W.push(c.errs[0].msg); return false; }
    c.warns.forEach(w => W.push(w.msg)); return true;
  });
  const ing = {}; doc.ingredients.forEach(i => { ing[i.id] = i; });
  doc.recipes = (Array.isArray(doc.recipes) ? doc.recipes : []).filter(r => {
    if (!r.name || !Array.isArray(r.ingredients) || !r.ingredients.length) { W.push('recipe ' + r.id + ': no name/ingredients — dropped'); return false; }
    for (const l of r.ingredients) {
      if (!l || typeof l !== 'object') { W.push('recipe ' + r.id + ': empty ingredient line — dropped'); return false; }
      if (!ing[l.id]) { W.push('recipe ' + r.id + ': unknown ingredient "' + l.id + '" — dropped'); return false; }
      const am = ['g', 'ml', 'units'].filter(k => l[k] != null);
      if (am.length !== 1) { W.push('recipe ' + r.id + ': line ' + l.id + ' needs exactly one of g|ml|units — dropped'); return false; }
      if (!num(l[am[0]]) || l[am[0]] < 0) { W.push('recipe ' + r.id + ': negative amount — dropped'); return false; }
      if (am[0] === 'units' && !(ing[l.id].gramsPerUnit > 0)) W.push('recipe ' + r.id + ': ' + l.id + ' in units without gramsPerUnit — macros partial');
    }
    if (r.slots != null && !Array.isArray(r.slots)) { W.push('recipe ' + r.id + ': slots must be an array — dropped'); return false; }
    if (r.slots) { const bad = r.slots.filter(s => !SLOT_KINDS.includes(s)); if (bad.length) { W.push('recipe ' + r.id + ': unknown slot kind ' + bad.join(',') + ' — dropped'); return false; } }
    if (r.prepMin != null && (!num(r.prepMin) || r.prepMin < 0)) { W.push('recipe ' + r.id + ': negative prepMin — dropped'); return false; }
    return true;
  });
  const RL = doc.rules; if (RL && RL.maxPerDayByTag != null) {
    const M = RL.maxPerDayByTag;
    if (!M || typeof M !== 'object' || Array.isArray(M)) { W.push('rules.maxPerDayByTag not an object — dropped'); delete RL.maxPerDayByTag; }
    else Object.keys(M).forEach(k => { const v = M[k]; if (!ID_RE.test(k) || !Number.isInteger(v) || v < 0 || v > 20) { W.push('rules.maxPerDayByTag.' + k + ' invalid — dropped'); delete M[k]; } });
  }
  ['goals', 'fasting', 'timing'].forEach(sec => { const o = doc[sec] && doc[sec].overrides; if (o && typeof o === 'object') Object.keys(o).forEach(k => { if (!DAYKEY_RE.test(k)) { W.push(sec + '.overrides: invalid day key "' + k + '" — dropped'); delete o[k]; } }); });
  const g = doc.goals; if (g) Object.values(GOAL).concat(['hydration_l']).forEach(k => { if (g[k] != null && (!num(g[k]) || g[k] < 0)) { W.push('goals.' + k + ' invalid — dropped'); delete g[k]; } });
  if (g && num(g.calories) && num(g.protein_g) && num(g.carbs_g) && num(g.fat_g)) { const est = 4 * g.protein_g + 4 * g.carbs_g + 9 * g.fat_g; if (Math.abs(est - g.calories) / g.calories > 0.10) W.push('soft: goals 4P+4C+9F = ' + Math.round(est) + ' vs calories ' + g.calories); }
  const chkF = (F, where) => { if (!F) return; ['eatStart', 'eatEnd'].forEach(k => { if (F[k] != null && !HM_RE.test(F[k])) { W.push(where + '.' + k + ' not HH:MM — dropped'); delete F[k]; } });
    if (F.eatStart && F.eatEnd && hm2m(F.eatStart) >= hm2m(F.eatEnd)) { W.push(where + ': eatStart ≥ eatEnd — fasting disabled'); F.enabled = false; } };
  if (doc.fasting) { chkF(doc.fasting, 'fasting'); Object.keys(doc.fasting.overrides || {}).forEach(k => chkF(doc.fasting.overrides[k], 'fasting.' + k)); }
  const T = doc.timing; if (T && T.preGym && T.preGym.minBeforeMin != null && T.preGym.maxBeforeMin != null && T.preGym.minBeforeMin > T.preGym.maxBeforeMin) { W.push('timing.preGym min > max — pre-gym dropped'); delete T.preGym; }
  if (doc.fasting && doc.fasting.mode === 'window' && doc.fasting.eatEnd) { const cut = hm2m((S && S.settings && S.settings.bed) || '23:00') - 60 * ((T && T.lastMealBeforeBedH) || 3); if (cut - hm2m(doc.fasting.eatStart || '00:00') < 120) W.push('soft: fasting window leaves < 2 h before the last-meal cutoff'); }
  return { ok: true, doc, warnings: W };
}

/* one ingredient (hub or MY FOODS): {errs, warns} — hub drops on errs; the MY FOODS form blocks save. Unknown/invalid micros are removed (hub: warn; form: error) */
const MICRO_CAP = { satFat_g: 100, sodium_mg: 50000, potassium_mg: 10000, calcium_mg: 5000, iron_mg: 200, cholesterol_mg: 5000, magnesium_mg: 2000, zinc_mg: 200, vitC_mg: 5000, vitA_ug: 50000, vitD_ug: 1000, b12_ug: 1000 };
const MICRO_MAIN = ['satFat_g', 'sodium_mg', 'potassium_mg', 'calcium_mg', 'iron_mg', 'cholesterol_mg'];
const MICRO_LBL = { satFat_g: 'Sat fat g', sodium_mg: 'Sodium mg', potassium_mg: 'Potassium mg', calcium_mg: 'Calcium mg', iron_mg: 'Iron mg', cholesterol_mg: 'Cholesterol mg', magnesium_mg: 'Magnesium mg', zinc_mg: 'Zinc mg', vitC_mg: 'Vit C mg', vitA_ug: 'Vit A µg', vitD_ug: 'Vit D µg', b12_ug: 'B12 µg' };
function nutCheckIng(i, o) {
  const errs = [], warns = [], form = !!(o && o.form), num = v => typeof v === 'number' && isFinite(v), id = i && i.id;
  if (!i || !i.name) { errs.push({ k: 'name', msg: 'ingredient ' + id + ': no name — dropped' }); return { errs, warns }; }
  const p = i.per100g || {};
  for (const k of MAC) { const v = p[k]; if (v == null) continue;
    if (!num(v) || v < 0) { errs.push({ k, msg: 'ingredient ' + id + ': ' + k + ' negative/invalid — dropped' }); continue; }
    if (k === 'kcal' ? v > 900 : v > 100) errs.push({ k, msg: 'ingredient ' + id + ': ' + k + ' > ' + (k === 'kcal' ? 900 : 100) + '/100 g — dropped' }); }
  if (i.qty != null && (!num(i.qty) || i.qty < 0)) errs.push({ k: 'qty', msg: 'ingredient ' + id + ': negative qty — dropped' });
  if (i.gramsPerUnit != null && (!num(i.gramsPerUnit) || i.gramsPerUnit <= 0)) { if (form) errs.push({ k: 'gramsPerUnit', msg: 'grams per unit must be > 0' }); else { warns.push({ k: 'gramsPerUnit', msg: 'ingredient ' + id + ': gramsPerUnit invalid — dropped' }); delete i.gramsPerUnit; } }
  if (i.category && !CATS.includes(i.category)) i.category = 'other';
  const mi = p.micros;
  if (mi != null) {
    if (typeof mi !== 'object' || Array.isArray(mi)) { warns.push({ k: 'micros', msg: 'ingredient ' + id + ': micros not an object — dropped' }); delete p.micros; }
    else Object.keys(mi).forEach(k => { const v = mi[k];
      if (!(k in MICRO_CAP)) { warns.push({ k, msg: 'ingredient ' + id + ': unknown micro "' + k + '" — dropped' }); delete mi[k]; return; }
      if (!num(v) || v < 0 || v > MICRO_CAP[k]) { const m = 'ingredient ' + id + ': ' + k + ' must be 0–' + MICRO_CAP[k]; if (form) errs.push({ k, msg: m }); else { warns.push({ k, msg: m + ' — dropped' }); delete mi[k]; } } });
  }
  if (num(p.kcal) && num(p.protein) && num(p.carbs) && num(p.fat) && p.kcal > 0) { const est = 4 * p.protein + 4 * p.carbs + 9 * p.fat; if (Math.abs(p.kcal - est) / p.kcal > 0.15) warns.push({ k: 'kcal', msg: 'soft: ' + id + ' kcal vs 4P+4C+9F differs ' + Math.round(100 * Math.abs(p.kcal - est) / p.kcal) + '%' }); }
  return { errs, warns };
}

/* hub/nutrition_recipes: {schemaVersion:1, updatedAt, recipes:[…]} — extra recipes merged into hub/nutrition (main wins on duplicate ids) */
function nutValidateRecipes(raw) {
  const bad = r => ({ ok: false, fatal: r });
  try {
    let doc = raw; if (typeof raw === 'string') { if (raw.length > 204800) return bad('size > 200 KB'); doc = JSON.parse(raw); }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return bad('not an object');
    if (JSON.stringify(doc).length > 204800) return bad('size > 200 KB');
    if (doc.schemaVersion !== 1) return bad('schemaVersion ' + doc.schemaVersion + ' unsupported');
    if (!doc.updatedAt || isNaN(Date.parse(doc.updatedAt))) return bad('updatedAt missing or not ISO');
    if (!Array.isArray(doc.recipes)) return bad('recipes must be an array');
    const seen = new Set(); for (const r of doc.recipes) { if (!r || !ID_RE.test(r.id || '') || /^u_/.test(r.id) || seen.has(r.id)) return bad('recipe id invalid/duplicate: ' + (r && r.id)); seen.add(r.id); }
    return { ok: true, doc };
  } catch (e) { return bad('malformed'); }
}
function nutMergeRecipes(main, rec) {
  if (!main || typeof main !== 'object' || Array.isArray(main) || !rec || !Array.isArray(rec.recipes)) return main;
  const m = clone(main), ids = new Set((Array.isArray(m.recipes) ? m.recipes : []).map(r => r && r.id));
  m.recipes = (Array.isArray(m.recipes) ? m.recipes : []).concat(clone(rec.recipes).filter(r => !ids.has(r.id)));
  if (Date.parse(rec.updatedAt) > (Date.parse(m.updatedAt) || 0)) m.updatedAt = rec.updatedAt;
  return m;
}

/* ---------- context ---------- */
function nutDoc() { const c = S.nutrition.hubCache; return c && c.doc ? c.doc : null; }
function effectivePantry(doc, nut) {
  const out = {};
  ((doc && doc.ingredients) || []).concat(nut.customIngredients || []).forEach(i => {
    const chatT = Date.parse(i.stockUpdatedAt || (doc && doc.updatedAt) || 0) || 0, ed = nut.pantry[i.id];
    const use = ed && Date.parse(ed.updatedAt || 0) > chatT ? ed : { inStock: i.inStock !== false, qty: i.qty };
    out[i.id] = { inStock: use.inStock !== false, qty: use.qty == null ? null : use.qty };
  });
  return out;
}
function nutCtx(over) {
  const doc = over && 'doc' in over ? over.doc : nutDoc(); const nut = S.nutrition;
  const ctx = { doc, log: nut.log, plans: nut.plans, prefs: nut.prefs, custom: nut.customIngredients || [] };
  Object.assign(ctx, over || {});
  ctx.ing = {}; ((ctx.doc && ctx.doc.ingredients) || []).concat(ctx.custom).forEach(i => { ctx.ing[i.id] = i; });
  ctx.recipes = (ctx.doc && ctx.doc.recipes) || [];
  ctx.recipe = {}; ctx.recipes.forEach(r => { ctx.recipe[r.id] = r; });
  if (!ctx.pantry) ctx.pantry = effectivePantry(ctx.doc, Object.assign({}, nut, { customIngredients: ctx.custom }));
  return ctx;
}
function nutIsLibrary(date, day, prefs) {
  const lt = prefs && prefs.libraryToday ? prefs.libraryToday[date] : undefined;
  if (lt === true || day.location === 'library') return true; if (lt === false) return false;
  return sum(day.events.filter(e => e.kind === 'study').map(e => Math.max(0, hm2m(e.end || e.start) - hm2m(e.start)))) >= 180;
}
function nutDayKeys(date, day, prefs) {
  const k = [DOW[D.dow(date)].toLowerCase(), isWork(day) ? 'work' : 'off'];
  if (nutIsLibrary(date, day, prefs)) k.push('library');
  k.push(day.session !== 'rest' ? 'training' : 'rest'); k.push(ymd8(date)); return k;
}
function nutResolve(base, ov, keys) {
  const acc = Object.assign({}, base || {}); delete acc.overrides;
  keys.forEach(k => { const o = ov && ov[k]; if (!o) return; Object.keys(o).forEach(f => { const v = o[f];
    if (v === null) delete acc[f];
    else if (v && typeof v === 'object' && !Array.isArray(v) && acc[f] && typeof acc[f] === 'object' && !Array.isArray(acc[f])) acc[f] = Object.assign({}, acc[f], v);
    else acc[f] = v; }); });
  return acc;
}
function nutBusy(date, day) {
  const B = [], away = []; let shift = null, gym = null;
  const rs = hm2m(routineStart(day)), routine = { s: rs, e: rs + routineMins(day) + DRESS_MIN, title: 'Morning routine + dress', kind: 'routine' };   // no meal while dressing
  B.push(routine);
  if (isWork(day)) { shift = { s: hm2m(shiftStart()), e: hm2m(shiftEnd()), title: 'Shift', kind: 'shift' }; B.push(shift); }
  if (day.session !== 'rest' && day.gymTime) { gym = { s: hm2m(day.gymTime), e: hm2m(day.gymTime) + estMinutes(day.session), title: 'Gym', kind: 'gym' }; B.push(gym); }
  day.events.forEach(e => { const o = { s: hm2m(e.start), e: hm2m(e.end || e.start), title: e.title, kind: e.kind };
    if (e.kind === 'shift' || e.locked) B.push(o); else if (e.kind === 'study') away.push(o); });
  return { B, away, shift, gym, routine };
}
const inside = (t, ev) => t >= ev.s && t < ev.e;
function todLabel(t) { return t < hm2m('10:30') ? 'breakfast' : t < hm2m('15:00') ? 'lunch' : t >= hm2m('16:30') ? 'dinner' : 'snack'; }

/* ---------- §2.2 when to eat ---------- */
function nutBuildSlots(date, day, keys, F, T, R, settings) {
  const wake = hm2m(settings.wake), bed = hm2m(settings.bed), cutoff = bed - 60 * (T.lastMealBeforeBedH != null ? T.lastMealBeforeBedH : 3);
  const bz = nutBusy(date, day), B = bz.B, gym = bz.gym, notes = [];
  const free = t => !B.some(b => inside(t, b)), busyAt = t => B.find(b => inside(t, b));
  let winStart = wake + 15, winEnd = cutoff;
  if (T.firstMealAfterRoutine !== false && bz.routine) winStart = Math.max(winStart, bz.routine.e);   // v3.4: routine at wake on every day
  let fastLine = null;
  if (F.enabled) {
    if (F.mode === 'window') { if (F.eatStart) winStart = Math.max(winStart, hm2m(F.eatStart)); if (F.eatEnd) winEnd = Math.min(winEnd, hm2m(F.eatEnd)); }
    if (F.mode === 'afterWake') { if (F.firstMealAfterWakeH != null) winStart = Math.max(winStart, wake + 60 * F.firstMealAfterWakeH); if (F.eatingWindowH) winEnd = Math.min(winEnd, winStart + 60 * F.eatingWindowH); }
    fastLine = { s: wake, e: winStart, allow: F.allowDuringFast || [] };
  }
  if (winEnd - winStart < 30) return { slots: [], notes: ['No eating window today, fasting day'], win: { s: winStart, e: winEnd }, fastLine, fastDay: true, bz };
  const gap = 60 * (T.minGapH != null ? T.minGapH : 2);
  const S0 = [];
  const mk = (role, kind, t, flex, prio, accepts, tags) => ({ role, kind, t, flex, prio, accepts, tags: tags || [], share: 0, notes: [] });
  if (gym && T.preGym && T.preGym.enabled !== false) {
    const lo = gym.s - (T.preGym.maxBeforeMin != null ? T.preGym.maxBeforeMin : 60), hi = gym.s - (T.preGym.minBeforeMin != null ? T.preGym.minBeforeMin : 30);
    S0.push(mk('pre', 'pre-gym', r5((lo + hi) / 2), [lo, hi], 2, ['pre-gym'], T.preGym.recipeTags || ['pre-gym']));
  }
  if (gym && T.postGym && T.postGym.enabled !== false) {
    const lo = gym.e, hi = gym.e + 60 * (T.postGym.withinH != null ? T.postGym.withinH : 2), t = r5(gym.e + (T.postGym.targetAfterMin != null ? T.postGym.targetAfterMin : 30));
    S0.push(mk('post', 'post-gym', t, [lo, hi], 1, ['post-gym', todLabel(t)], T.postGym.recipeTags || ['post-gym']));
  }
  S0.push(mk('first', null, winStart, [winStart, winStart + 90], 3, []));
  S0.push(mk('last', null, winEnd - 30, [winEnd - 120, winEnd], 3, []));
  // de-conflict
  S0.forEach(s => {
    if (free(s.t)) return;
    const lo = s.flex ? s.flex[0] : s.t - 90, hi = s.flex ? s.flex[1] : s.t + 90;
    for (let d = 0; d <= 240; d += 5) { for (const t of [s.t + d, s.t - d]) { if (t >= lo && t <= hi && free(t)) { s.t = t; return; } } }
    const b = busyAt(s.t);
    if (b) { const after = b.e, before = b.s - 5; if (free(after) && after <= winEnd) { s.t = after; return; } if (free(before) && before >= winStart) { s.t = before; return; } s.conflict = 'during ' + b.title; }
  });
  // window
  let slots = S0.filter(s => {
    if (s.t >= winStart && s.t <= winEnd) return true;
    if (s.role === 'pre' && F.enabled && F.preGymException) { s.notes.push('outside window, allowed'); return true; }
    notes.push(m2hm(s.t) + ' ' + (s.kind || s.role) + ' dropped (' + (F.enabled ? 'fasting window' : 'outside eating window') + ')'); return false;
  });
  // merge
  const isMain = s => s.role !== 'pre' && s.kind !== 'snack';
  let changed = true;
  while (changed) {
    changed = false; slots.sort((a, b) => a.t - b.t);
    for (let i = 0; i < slots.length - 1; i++) {
      const a = slots[i], b = slots[i + 1]; if (b.t - a.t >= gap) continue;
      const roles = [a.role, b.role].sort().join();
      if (roles === 'post,pre') continue;
      if (b.role === 'pre' && isMain(a)) { a.accepts = [...new Set(a.accepts.concat(['pre-gym']))]; a.preGymTag = true; a.tags = a.tags.concat(b.tags); slots.splice(i + 1, 1); changed = true; break; }
      const keep = a.prio <= b.prio ? a : b, drop = keep === a ? b : a;
      keep.accepts = [...new Set(keep.accepts.concat(drop.accepts))]; keep.mergedShare = (keep.mergedShare || 0) + 1; keep.mergedKinds = (keep.mergedKinds || []).concat([drop.kind || drop.role]);
      slots.splice(slots.indexOf(drop), 1); changed = true; break;
    }
  }
  // gap-fill
  const auto = Math.max(1, Math.min(4, Math.floor((winEnd - winStart) / 240) + 1));
  const target = T.mealsPerDay != null ? T.mealsPerDay : auto;
  for (let guard = 0; guard < 6 && slots.filter(isMain).length < target; guard++) {
    slots.sort((a, b) => a.t - b.t); let best = null;
    for (let i = 0; i < slots.length - 1; i++) {
      const lo = slots[i].t + gap, hi = slots[i + 1].t - gap; if (hi < lo) continue;
      let ivs = [[lo, hi]];
      B.forEach(b => { ivs = ivs.flatMap(([x, y]) => { if (b.e <= x || b.s > y) return [[x, y]]; const o = []; if (b.s - 1 >= x) o.push([x, b.s - 1]); if (b.e <= y) o.push([b.e, y]); return o; }); });
      ivs.forEach(iv => { if (!best || iv[1] - iv[0] > best[1] - best[0]) best = iv; });
    }
    if (!best) break;
    slots.push(mk('gap', null, r5((best[0] + best[1]) / 2), null, 4, []));
  }
  // constraints
  const lib = keys.includes('library');
  slots.sort((a, b) => a.t - b.t);
  slots.forEach((s, i) => {
    if (!s.kind) s.kind = todLabel(s.t);
    if (s.role !== 'pre' && s.role !== 'post') { s.accepts = [...new Set([s.kind].concat(s.accepts))]; }
    s.portable = (R.portableOnLibraryDays !== false && lib && bz.away.some(a => inside(s.t, a))) || (R.portableDuringShift !== false && !!bz.shift && inside(s.t, bz.shift));
    const mp = R.maxPrepMin || {};
    if (bz.shift && s.t < bz.shift.s && mp.beforeShift != null) s.maxPrep = mp.beforeShift;
    else { const k = keys.slice().reverse().find(x => mp[x] != null); s.maxPrep = k ? mp[k] : (mp.default != null ? mp.default : Infinity); }
    s.time = m2hm(s.t); s.id = date + ':' + s.kind + ':' + i;
  });
  return { slots, notes, win: { s: winStart, e: winEnd }, fastLine, bz };
}

/* ---------- macros + stock ---------- */
function lineGrams(l, ing) { if (l.g != null) return l.g; if (l.ml != null) return l.ml; if (l.units != null) return ing && ing.gramsPerUnit > 0 ? l.units * ing.gramsPerUnit : NaN; return NaN; }
function recipeMacros(r, ctx, opts) {
  if (r.macros) return { m: Object.assign({}, r.macros), partial: MAC.slice(0, 4).some(k => r.macros[k] == null) };
  const sv = r.servings || 1, lines = r.ingredients.filter(l => !l.optional || (opts && opts.withOptional && opts.withOptional.includes(l.id)));
  return linesMacros(lines, ctx, sv);
}
/* Σ per100g × grams/100 / sv over lines ({id, g|ml|units}); micros summed into m.micros (only when some line has them; a line without → m.microsPartial) */
function linesMacros(lines, ctx, sv) {
  const m = {}, mi = {}; let partial = false, anyMi = false, miPartial = false;
  lines.forEach(l => {
    const ing = ctx.ing[l.id], g = lineGrams(l, ing), p = ing && ing.per100g;
    if (!p || isNaN(g)) { partial = true; miPartial = true; return; }
    MAC.forEach(k => { if (p[k] == null) { if (k !== 'sugar' && k !== 'fiber') partial = true; return; } m[k] = (m[k] || 0) + p[k] * g / 100 / sv; });
    if (p.micros && Object.keys(p.micros).length) { anyMi = true; Object.keys(p.micros).forEach(k => { mi[k] = (mi[k] || 0) + p.micros[k] * g / 100 / sv; }); } else miPartial = true;
  });
  const unknown = !Object.keys(m).length;
  if (anyMi) { m.micros = mi; if (miPartial) m.microsPartial = true; }
  return { m, partial, unknown };
}
/* plate items {id, g?, units?}: g wins (ml counted as g), else units × gramsPerUnit */
function plateMacros(items, ctx) { return linesMacros((items || []).map(it => it.g != null ? { id: it.id, g: it.g } : { id: it.id, units: it.units }), ctx, 1); }
const scaleM = (m, x) => { const o = {}; Object.keys(m || {}).forEach(k => { const v = m[k]; o[k] = typeof v === 'number' ? v * x : v && typeof v === 'object' ? scaleM(v, x) : v; }); return o; };
function addM(a, b) {
  const o = Object.assign({}, a || {}); b = b || {};
  Object.keys(b).forEach(k => { const v = b[k];
    if (typeof v === 'number') o[k] = (o[k] || 0) + v;
    else if (k === 'micros') o.micros = addM(o.micros, v);
    else if (v === true) o[k] = true; });
  if (Object.keys(b).length && o.micros && !!(a && a.micros) !== !!b.micros) o.microsPartial = true;   // adding nothing never makes it partial
  return o;
}
function lineNeed(l, ing, x, sv) {
  const f = x / (sv || 1); if (!ing) return null;
  const u = ing.unit || 'g';
  if (u === 'unit') { if (l.units != null) return l.units * f; if (ing.gramsPerUnit > 0) return (l.g != null ? l.g : l.ml) / ing.gramsPerUnit * f; return null; }
  if (l.units != null) return ing.gramsPerUnit > 0 ? l.units * ing.gramsPerUnit * f : null;
  return (l.g != null ? l.g : l.ml) * f;
}
function missingLines(r, x, stock, ctx) {
  return r.ingredients.filter(l => !l.optional).filter(l => { const st = stock[l.id]; if (!st || !st.inStock) return true;
    if (st.qty == null) return false; const need = lineNeed(l, ctx.ing[l.id], x, r.servings); return need != null && st.qty + 1e-9 < need; });
}
function consume(stock, r, x, ctx) { r.ingredients.filter(l => !l.optional).forEach(l => { const st = stock[l.id]; if (!st || st.qty == null) return; const need = lineNeed(l, ctx.ing[l.id], x, r.servings); if (need != null) st.qty = Math.max(0, st.qty - need); }); }
function steps(sc) { sc = sc || {}; const a = sc.min != null ? sc.min : 1, b = sc.max != null ? sc.max : 1, st = sc.step || 0.25, o = []; for (let x = a; x <= b + 1e-9; x += st) o.push(Math.round(x * 100) / 100); return o.length ? o : [1]; }

/* ---------- §2.3 what to eat ---------- */
function slotFilter(r, s, R, week, usedToday, ignoreRepeat, cap) {
  if (!(r.slots || DEF_SLOTS).some(k => s.accepts.includes(k))) return false;
  const tg = r.tags || [];
  if (cap && capBlocks(r, cap)) return false;   // rules.maxPerDayByTag — applies even when ignoreRepeat (swap)
  if (s.portable && !tg.some(t => t === 'portable' || t === 'library' || t === 'no-cook')) return false;
  if ((r.prepMin != null ? r.prepMin : 15) > s.maxPrep) return false;
  if ((R.avoidTags || []).some(t => tg.includes(t))) return false;
  if (!ignoreRepeat) {
    if ((week[r.id] || 0) >= (R.maxRepeatsPerWeek != null ? R.maxRepeatsPerWeek : 3)) return false;
    if ((usedToday[r.id] || 0) >= (R.maxRepeatsPerDay != null ? R.maxRepeatsPerDay : 1) && !tg.includes('staple')) return false;
  }
  return true;
}
/* ---------- rules.maxPerDayByTag ---------- */
/* hits of one tag in a log entry: recipe entry = 1 (a recipe is one portion of that thing); items: units, else ceil(g / gramsPerUnit), else 1 */
function nutTagHits(e, ctx, tag) {
  let n = 0; const r = e.recipeId && ctx.recipe[e.recipeId];
  if (r && (r.tags || []).includes(tag)) n += Math.max(1, Math.ceil((e.servings || 1) - 1e-9));   // 2 servings of a 1-can recipe = 2 cans
  (e.items || []).forEach(it => { const ing = ctx.ing[it.id]; if (!ing || !(ing.tags || []).includes(tag)) return;
    n += it.units != null ? it.units : it.g != null && ing.gramsPerUnit > 0 ? Math.ceil(it.g / ing.gramsPerUnit - 1e-9) : 1; });
  return n;
}
/* {tag: n} for capped tags: eaten today + 1 per extra recipe id carrying the tag (planned fills) */
function nutTagCount(ctx, date, caps, extraIds) {
  const c = {}; Object.keys(caps || {}).forEach(t => { c[t] = 0;
    eatenToday(ctx.log, date).forEach(e => { c[t] += nutTagHits(e, ctx, t); });
    (extraIds || []).forEach(id => { const r = ctx.recipe[id]; if (r && (r.tags || []).includes(t)) c[t]++; }); });
  return c;
}
function capBlocks(r, cap, x) { const n = Math.max(1, Math.ceil((x || 1) - 1e-9)); return (r.tags || []).some(t => cap.caps[t] != null && (cap.count[t] || 0) + n > cap.caps[t]); }
function capAdd(r, cap, x) { const n = Math.max(1, Math.ceil((x || 1) - 1e-9)); (r.tags || []).forEach(t => { if (cap.caps[t] != null) cap.count[t] = (cap.count[t] || 0) + n; }); }
function capOf(ctx, date, extraIds) { const caps = ctx.doc && ctx.doc.rules && ctx.doc.rules.maxPerDayByTag; return caps && Object.keys(caps).length ? { caps, count: nutTagCount(ctx, date, caps, extraIds) } : undefined; }
/* amber hint when logging this would go over a cap ("3rd tuna today (cap 2)"); never blocks */
const ORD = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function nutCapHint(date, recipeId, items, ctx) {
  ctx = ctx || nutCtx(); const cap = capOf(ctx, date, []); if (!cap) return '';
  const e = { recipeId, items }, out = [];
  Object.keys(cap.caps).forEach(t => { const h = nutTagHits(e, ctx, t), n = cap.count[t] + h; if (h && n > cap.caps[t]) out.push(ORD(n) + ' ' + t + ' today (cap ' + cap.caps[t] + ')'); });
  return out.join(' · ');
}
function prefTags(R, keys) { const p = R.preferTags || {}; let o = (p.default || []).slice(); keys.forEach(k => { if (p[k]) o = o.concat(p[k]); }); return o; }
function costOf(r, x, t, goals, R, keys, week, date, ctx, s) {
  const mm = recipeMacros(r, ctx), m = scaleM(mm.m, x); let c = 0;
  const w = (k, wt) => t && t[k] ? wt * Math.abs((m[k] || 0) - t[k]) / t[k] : 0;
  if (t && MAC.some(k => t[k])) {
    c += w('kcal', 1) + w('protein', 1.5) + w('carbs', .5) + w('fat', .5) + w('fiber', .3);
    if (goals.sugarMode === 'cap' && t.sugar) c += 3 * Math.max(0, ((m.sugar || 0) - t.sugar) / t.sugar);
    if (mm.unknown || mm.partial) c += 0.5;
  } else c += Math.abs(x - 1);
  const tg = r.tags || [];
  c -= 0.2 * prefTags(R, keys).filter(p => tg.includes(p)).length;
  if (s && s.tags) c -= 0.3 * s.tags.filter(p => tg.includes(p)).length;
  c += 0.15 * (week[r.id] || 0);
  c += 0.001 * hash01(date + r.id);
  return c;
}
function eatenToday(log, date) { return (log[date] || []).filter(e => e.status === 'eaten' || e.status === 'extra' || e.status === 'swapped'); }
function weekUses(ctx, date) {
  const w = {};
  for (let i = 1; i <= 6; i++) {
    const d = D.add(date, -i), lg = ctx.log[d] || [], pl = ctx.plans[d];
    const bySlot = {}; lg.forEach(e => { if (e.slotId) bySlot[e.slotId] = e; if (e.status === 'extra' && e.recipeId) w[e.recipeId] = (w[e.recipeId] || 0) + 1; });
    (pl && pl.slots || []).forEach(s => { const e = bySlot[s.id]; const rid = e ? (e.status === 'skipped' ? null : e.recipeId) : s.recipeId; if (rid) w[rid] = (w[rid] || 0) + 1; });
  }
  return w;
}
function nutPlanDay(date, ctx, opts) {
  opts = opts || {};
  const doc = ctx.doc; if (!doc) return { empty: true, date };
  const day = opts.day || getDay(date), keys = nutDayKeys(date, day, ctx.prefs);
  const goals = bwGoals(nutResolve(doc.goals, doc.goals && doc.goals.overrides, keys));
  const F = nutResolve(doc.fasting, doc.fasting && doc.fasting.overrides, keys);
  const T = nutResolve(doc.timing, doc.timing && doc.timing.overrides, keys);
  const R = doc.rules || {};
  const settings = { wake: S.settings.wake, bed: S.settings.bed };
  const built = nutBuildSlots(date, day, keys, F, T, R, settings);
  const slots = built.slots, log = ctx.log[date] || [], locks = opts.locks || {};
  // eaten / skipped are history
  log.forEach(e => { if (e.status === 'extra' || !e.slotId) return; let s = slots.find(x => x.id === e.slotId);
    if (!s) { s = { id: e.slotId, t: hm2m(e.time), time: e.time, kind: e.kind, role: 'logged', accepts: [e.kind], tags: [], notes: ['from log'], portable: false, maxPrep: Infinity }; slots.push(s); }
    s.logged = e; });
  slots.sort((a, b) => a.t - b.t);
  // targets
  const goalOn = MAC.some(k => typeof goals[GOAL[k]] === 'number');
  const eaten = {}; eatenToday(ctx.log, date).forEach(e => MAC.forEach(k => { if (e.macros && e.macros[k] != null) eaten[k] = (eaten[k] || 0) + e.macros[k]; }));
  const shares = Object.assign({}, SHARE_DEF, T.slotShares || {});
  const open = slots.filter(s => !s.logged);
  const shareOf = s => (shares[s.kind] != null ? shares[s.kind] : 1) + (s.mergedShare ? (s.mergedKinds || []).reduce((a, k) => a + (shares[k] != null ? shares[k] : 1), 0) : 0);
  const tot = sum(open.map(shareOf)) || 1, targets = {};
  open.forEach(s => { const t = {}; if (goalOn) MAC.forEach(k => { const g = goals[GOAL[k]]; if (typeof g === 'number') t[k] = Math.max(0, g - (eaten[k] || 0)) * shareOf(s) / tot; }); targets[s.id] = t; });
  // fill
  const week = weekUses(ctx, date), usedToday = {}, stock = clone(ctx.pantry), cap = capOf(ctx, date, []);
  slots.filter(s => s.logged).forEach(s => { const r = ctx.recipe[s.logged.recipeId]; if (r && s.logged.status !== 'skipped') { consume(stock, r, s.logged.servings || 1, ctx); usedToday[r.id] = (usedToday[r.id] || 0) + 1; } });
  const rank = s => s.role === 'post' ? 0 : s.role === 'first' ? 1 : s.role === 'last' ? 2 : s.role === 'pre' ? 4 : s.kind === 'snack' ? 5 : 3;
  const order = open.slice().sort((a, b) => rank(a) - rank(b) || a.t - b.t);
  // locks (his swap picks) are counted toward tag caps FIRST, in time order; a lock that would break a cap is dropped (safety: e.g. a 3rd tuna)
  const lockOk = {};
  if (cap) open.slice().sort((a, b) => a.t - b.t).forEach(s => { const lk = locks[s.id], lr = lk && ctx.recipe[lk.recipeId]; if (!lr) return;
    if (capBlocks(lr, cap, lk.servings || 1)) { s.notes.push('cap reached (' + Object.keys(cap.caps).filter(t => (lr.tags || []).includes(t)).map(t => t + ' ' + cap.caps[t] + '/day').join(', ') + ') — your pick was replaced'); return; }
    capAdd(lr, cap, lk.servings || 1); lockOk[s.id] = true; });
  order.forEach((s, oi) => {
    const t = targets[s.id];
    let best = null;
    const lk = cap && !lockOk[s.id] ? null : locks[s.id], lr = lk && ctx.recipe[lk.recipeId];
    if (lr && !missingLines(lr, lk.servings || 1, stock, ctx).length) best = { r: lr, x: lk.servings || 1, locked: true };
    else {
      if (lk) s.notes.push('out of ' + (lr ? missingLines(lr, lk.servings || 1, stock, ctx).map(l => (ctx.ing[l.id] || {}).name).join(', ') : 'recipe'));
      ctx.recipes.forEach(r => { if (!slotFilter(r, s, R, week, usedToday, false, cap)) return; steps(r.scale).forEach(x => {
        if (cap && capBlocks(r, cap, goalOn ? x : 1)) return; if (missingLines(r, x, stock, ctx).length) return; const c = costOf(r, x, t, goals, R, keys, week, date, ctx, s);
        if (!best || c < best.c) best = { r, x: goalOn ? x : 1, c }; }); });
      if (best && !goalOn) best.x = 1;
    }
    if (!best) { s.fill = null; s.missing = nearestMissing(s, ctx, R, week, usedToday, stock, t, goals, keys, date, cap); return; }
    const mm = recipeMacros(best.r, ctx);
    s.fill = { recipeId: best.r.id, servings: best.x, macros: scaleM(mm.m, best.x), partial: mm.partial || mm.unknown, locked: !!best.locked };
    consume(stock, best.r, best.x, ctx); usedToday[best.r.id] = (usedToday[best.r.id] || 0) + 1; week[best.r.id] = (week[best.r.id] || 0) + 1;
    // tag caps count planned fills too (kept locks were already counted above)
    if (cap && !best.locked) capAdd(best.r, cap, best.x);
    // carry error into the remaining open slots
    const rest = order.slice(oi + 1), rs = sum(rest.map(shareOf)) || 1;
    if (goalOn && !mm.unknown) MAC.forEach(k => { if (t[k] == null) return; const err = t[k] - (s.fill.macros[k] || 0); rest.forEach(o => { if (targets[o.id][k] != null) targets[o.id][k] = Math.max(0, targets[o.id][k] + err * shareOf(o) / rs); }); });
  });
  const totals = {}; slots.forEach(s => { const m = s.logged ? (s.logged.status === 'skipped' ? null : s.logged.macros) : s.fill && s.fill.macros; if (m) MAC.forEach(k => { if (m[k] != null) totals[k] = (totals[k] || 0) + m[k]; }); });
  return { date, keys, goals, goalOn, fasting: F, timing: T, win: built.win, fastLine: built.fastLine, fastDay: !!built.fastDay,
    slots: slots.map(s => ({ id: s.id, t: s.t, time: s.time || m2hm(s.t), kind: s.kind, role: s.role, portable: !!s.portable, maxPrep: s.maxPrep === Infinity ? null : s.maxPrep, conflict: s.conflict || null, preGymTag: !!s.preGymTag,
      accepts: s.accepts, tags: s.tags, notes: s.notes, fill: s.fill || null, missing: s.missing || null, logged: s.logged || null })),
    totals, notes: built.notes };
}
function nearestMissing(s, ctx, R, week, usedToday, stock, t, goals, keys, date, cap) {
  let best = null;
  ctx.recipes.forEach(r => { if (!slotFilter(r, s, R, week, usedToday, false, cap)) return; const miss = missingLines(r, 1, stock, ctx); const c = costOf(r, 1, t, goals, R, keys, week, date, ctx, s);
    if (!best || miss.length < best.miss.length || (miss.length === best.miss.length && c < best.c)) best = { r, miss, c }; });
  if (!best) {
    const capped = cap && ctx.recipes.some(r => slotFilter(r, s, R, week, usedToday, false) && capBlocks(r, cap));
    const why = [s.portable ? 'portable' : '', s.maxPrep !== Infinity && s.maxPrep != null ? '≤ ' + s.maxPrep + ' min' : ''].filter(Boolean).join(' · ');
    return { recipeId: null, missing: [], ids: [], suggestion: capped ? 'Daily cap reached (' + Object.keys(cap.caps).map(t => t + ' ' + cap.caps[t] + '/day').join(', ') + ') and no other recipe fits this slot' + (why ? ' (' + why + ')' : '') + '. Ask the Nutrition chat for one.' : 'No recipe fits this slot' + (why ? ' (' + why + ')' : '') + '. Ask the Nutrition chat for one.' };
  }
  const names = best.miss.map(l => (ctx.ing[l.id] || {}).name || l.id);
  return { recipeId: best.r.id, ids: best.miss.map(l => l.id), missing: names, suggestion: 'Buy: ' + names.join(', ') };
}
/* swap candidates; otherIds = recipe ids filling the OTHER open slots (this slot's own fill excluded) → counted toward tag caps. Returns {list, hidden} */
function nutCandidates(slot, ctx, date, otherIds) {
  const doc = ctx.doc, R = doc.rules || {}, day = getDay(date), keys = nutDayKeys(date, day, ctx.prefs), goals = bwGoals(nutResolve(doc.goals, doc.goals && doc.goals.overrides, keys));
  const s = Object.assign({}, slot, { maxPrep: slot.maxPrep == null ? Infinity : slot.maxPrep }), week = weekUses(ctx, date), out = [], cap = capOf(ctx, date, otherIds || []);
  let hidden = 0, hidTags = {};
  ctx.recipes.forEach(r => { if (!slotFilter(r, s, R, week, {}, true)) return;
    if (cap && capBlocks(r, cap)) { hidden++; (r.tags || []).forEach(t => { if (cap.caps[t] != null && cap.count[t] + 1 > cap.caps[t]) hidTags[t] = cap.caps[t]; }); return; }
    const miss = missingLines(r, 1, ctx.pantry, ctx); out.push({ r, miss, c: costOf(r, 1, null, goals, R, keys, week, date, ctx, s) + miss.length }); });
  return { list: out.sort((a, b) => a.c - b.c).slice(0, 5), hidden, hidTags };
}
/* §2.8 frozen plans */
function nutInputsHash(date, ctx) { return hashStr([ctx.doc.updatedAt, hashStr(JSON.stringify(ctx.pantry)), hashStr(JSON.stringify(ctx.custom || [])), JSON.stringify(getDay(date)), S.settings.wake, S.settings.bed, S.settings.shiftStart, S.settings.shiftEnd, routineMins(getDay(date)), JSON.stringify(ctx.prefs.libraryToday[date] || null), bwSig()].join('|')); }
function nutGetPlan(date) {
  const ctx = nutCtx(); if (!ctx.doc) return { empty: true, date };
  const P = S.nutrition.plans, st = P[date], h = nutInputsHash(date, ctx);
  if (st && st.inputsHash === h && st.result && st.logN === (ctx.log[date] || []).length) return st.result;
  const locks = (st && st.locks) || {};
  const res = nutPlanDay(date, ctx, { locks });
  P[date] = { inputsHash: h, logN: (ctx.log[date] || []).length, locks, slots: res.slots.map(s => ({ id: s.id, time: s.time, kind: s.kind, recipeId: s.fill ? s.fill.recipeId : null, servings: s.fill ? s.fill.servings : null })), result: res };
  Object.keys(P).forEach(k => { if (D.diff(k, D.today()) > 14) delete P[k]; });
  return res;
}
/* §2.9 shopping */
function nutShopping(from, ctxOver) {
  const ctx = nutCtx(Object.assign({ plans: clone(S.nutrition.plans) }, ctxOver || {})); if (!ctx.doc) return [];
  const R = ctx.doc.rules || {}, H = R.planHorizonDays || 7, rows = {};
  const add = (id, why) => { const i = ctx.ing[id]; if (!i) return; rows[id] = rows[id] || { id, name: i.name, why: [], shop: i.shop || null }; if (!rows[id].why.includes(why)) rows[id].why.push(why); };
  for (let i = 0; i < H; i++) { const d = D.add(from || D.today(), i), p = nutPlanDay(d, ctx);
    (p.slots || []).forEach(s => { if (s.missing && s.missing.ids) s.missing.ids.forEach(id => add(id, D.short(d) + ' ' + s.kind + (s.missing.recipeId ? ' · ' + ctx.recipe[s.missing.recipeId].name : ''))); });
    ctx.plans[d] = { slots: p.slots.map(s => ({ id: s.id, recipeId: s.fill ? s.fill.recipeId : null })) }; }
  Object.keys(ctx.ing).forEach(id => { const i = ctx.ing[id], st = ctx.pantry[id] || {};
    const low = i.lowStockAt != null ? i.lowStockAt : (R.lowStockDefault || 0);
    if (st.qty != null && st.qty <= low) add(id, 'low stock');
    if (!st.inStock && ctx.recipes.some(r => r.ingredients.some(l => l.id === id))) add(id, 'out of stock'); });
  return Object.values(rows);
}
/* §2.7 build from what I have */
function buildFromHave(P, ctx) {
  ctx = ctx || nutCtx(); P = P || Object.keys(ctx.pantry).filter(id => ctx.pantry[id].inStock);
  const have = new Set(P), ready = [], almost = [];
  ctx.recipes.forEach(r => { const miss = r.ingredients.filter(l => !l.optional && !have.has(l.id)); if (!miss.length) ready.push({ r, miss }); else if (miss.length <= 2) almost.push({ r, miss }); });
  const sortF = (a, b) => (a.r.prepMin || 15) - (b.r.prepMin || 15) || a.r.name.localeCompare(b.r.name);
  const combos = ((ctx.doc && ctx.doc.combos) || []).map(cb => { const plate = [];
    for (const p of cb.pick || []) { const c = P.map(id => ctx.ing[id]).filter(i => i && (!p.category || i.category === p.category) && (!p.tag || (i.tags || []).includes(p.tag)))
      .sort((a, b) => ((ctx.pantry[b.id] || {}).qty || 0) - ((ctx.pantry[a.id] || {}).qty || 0) || a.name.localeCompare(b.name));
      if (!c.length) return null; plate.push({ id: c[0].id, name: c[0].name, g: p.g, n: p.n }); }
    return { id: cb.id, name: cb.name, plate }; }).filter(Boolean);
  return { ready: ready.sort(sortF), almost: almost.sort(sortF), combos };
}

/* ---------- logging ---------- */
function nutLog(date, entry) { const L = S.nutrition.log; (L[date] = L[date] || []).push(Object.assign({ at: iso() }, entry)); nutChanged(); }
function nutChanged() { Store.save(); if (typeof SyncMgr !== 'undefined') SyncMgr.queueSlim(); }
function nutSlim() {
  const n = S.nutrition, cut = D.add(D.today(), -21), keep = o => { const r = {}; Object.keys(o || {}).forEach(k => { if (k >= cut) r[k] = o[k]; }); return r; };
  return { updatedAt: iso(), hubUpdatedAtSeen: n.hubCache && n.hubCache.doc ? n.hubCache.doc.updatedAt : null, hubIsExample: !!(n.hubCache && n.hubCache.doc && n.hubCache.doc.example),
    pantry: n.pantry, customIngredients: n.customIngredients, log: keep(n.log), shoppingOpen: n.shopping.manual.filter(m => !n.shopping.checked[m.id]), water: keep(n.water), weight: bwSlim() };
}
function nutApplyHub(raw, source, opts) {
  const v = nutValidate(raw, opts); const n = S.nutrition;
  if (!v.ok) { n.hubError = { reason: v.fatal, at: iso(), source }; return false; }
  const cur = n.hubCache && n.hubCache.doc;
  if (v.doc.example && source !== 'example') { n.hubError = { reason: 'remote doc has example:true — ignored', at: iso(), source }; return false; }
  if (cur && !cur.example && source !== 'example' && Date.parse(cur.updatedAt) >= Date.parse(v.doc.updatedAt)) { n.hubCache.fetchedAt = iso(); return false; }
  n.hubCache = { doc: v.doc, source, fetchedAt: iso(), warnings: v.warnings }; n.hubError = null;
  return true;
}
/* the example fixture never replaces a real hub doc */
function nutLoadExample() { const c = S.nutrition.hubCache; if (c && c.doc && !c.doc.example) return false; nutApplyHub(NUTRITION_EXAMPLE, 'example'); S.nutrition.plans = {}; nutChanged(); return true; }
function nutClearExample() { const c = S.nutrition.hubCache; if (c && c.doc && c.doc.example) { S.nutrition.hubCache = null; S.nutrition.plans = {}; nutChanged(); } }

/* log a planned slot as eaten: o = {servings, omitted (optional line ids left out), note}; macros scaled to what was actually eaten */
function nutEatLog(d, s, o) {
  const ctx = nutCtx(), r = ctx.recipe[s.fill.recipeId]; o = o || {};
  const opt = r ? r.ingredients.filter(l => l.optional).map(l => l.id) : [], omitted = o.omitted || opt, x = o.servings || s.fill.servings || 1;
  let macros = s.fill.macros;
  if (r) { const mm = r.macros ? { m: r.macros } : recipeMacros(r, ctx, { withOptional: opt.filter(id => !omitted.includes(id)) }); macros = scaleM(mm.m, x); }
  const items = (o.items || []).filter(it => it && ctx.ing[it.id]);
  if (items.length) macros = addM(macros, plateMacros(items, ctx).m);   // "+ add ingredient (grams)" lines from the eat editor (pantry NOT decremented)
  const e = { slotId: s.id, time: s.time, kind: s.kind, status: 'eaten', recipeId: s.fill.recipeId, servings: x, omitted: omitted.slice(), macros };
  if (items.length) e.items = clone(items);
  if (o.note) e.note = o.note;
  nutLog(d, e); return e;
}

/* ---------- UI ---------- */
const isExample = () => { const d = nutDoc(); return !!(d && d.example); };
const EXB = () => isExample() ? '<span class="badge a">EXAMPLE DATA</span>' : '';
function recipeName(id) { const r = nutCtx().recipe[id]; return r ? r.name : id; }
function macroLine(m, partial) { if (!m || !Object.keys(m).length) return partial ? 'macros ?' : ''; return '≈ ' + Math.round(m.kcal || 0) + ' kcal · ' + Math.round(m.protein || 0) + ' P' + (partial ? ' +?' : ''); }
function ago(isoS) { if (!isoS) return ''; const m = Math.round((now() - Date.parse(isoS)) / 60000); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; }
function mealRowHtml(date, s, compact) {
  const ex = isExample(), lg = s.logged, f = lg ? { recipeId: lg.recipeId, servings: lg.servings, macros: lg.macros } : s.fill;
  const kindL = (s.kind || '').toUpperCase() + (s.portable ? ' · PORTABLE' : '') + (s.preGymTag ? ' · PRE-GYM' : '');
  let body;
  if (lg && lg.status === 'skipped') body = `<div class="tt dim">Skipped</div>`;
  else if (f && f.recipeId) body = `<div class="tt" ${lg ? 'style="color:var(--text-2);text-decoration:line-through"' : ''}><button class="link" style="min-height:0;color:inherit;font-size:15px;text-align:left" data-a="nutRecipe" data-v="${esc(f.recipeId)}">${esc(recipeName(f.recipeId))}</button> ×${U.n(f.servings || 1)}</div><div class="sub">${macroLine(f.macros, f.partial)}</div>`;
  else if (s.missing) body = `<div class="tt amber">MISSING: ${esc(s.missing.missing.join(', ') || 'recipe')}</div><div class="sub">${esc(s.missing.suggestion)}</div>`;
  else body = `<div class="tt dim">No recipe yet</div>`;
  const due = date === D.today() && !lg && Math.abs(D.nowMin() - s.t) <= 60;
  const acts = lg ? `<span class="amber" style="font-size:20px">✓</span>` : f && f.recipeId ? `<button class="btn sm ghost" data-a="nutEat" data-v="${esc(s.id)}" data-d="${date}" data-lp="eat:${date}:${esc(s.id)}" aria-label="eaten (hold to edit servings)">✓</button><button class="btn sm ghost" data-a="nutSwap" data-v="${esc(s.id)}" data-d="${date}" aria-label="swap">⇄</button>`
    : `${s.missing && s.missing.ids && s.missing.ids.length ? `<button class="btn sm ghost" data-a="nutShopAdd" data-v="${esc(s.missing.ids.join(','))}">+ SHOP</button>` : ''}<button class="btn sm ghost" data-a="nutSwap" data-v="${esc(s.id)}" data-d="${date}">⇄</button>`;
  return `<div class="ev meal ${due ? 'locked' : ''}" style="${due ? 'border-color:var(--accent)' : compact && !due ? 'opacity:.86' : ''}">${compact ? '' : `<span class="mono small" style="width:44px;flex:0 0 44px;color:${due ? 'var(--accent)' : 'var(--text-2)'}">${s.time}</span>`}<div class="grow"><div class="lbl" style="color:${s.conflict ? 'var(--accent)' : 'var(--text-3)'}">${kindL}${s.conflict ? ' · ' + esc(s.conflict.toUpperCase()) : ''}${s.notes && s.notes.length ? ' · ' + esc(s.notes.join(' · ').toUpperCase()) : ''} ${ex ? '<span class="badge a" style="height:18px">EXAMPLE</span>' : ''}</div>${body}</div>${acts}</div>`;
}
function nutBarsHtml(p) {
  if (!p || p.empty || !p.goalOn) return '';
  const g = p.goals, tol = (g.tolerancePct || 10) / 100, date = p.date, eaten = {};
  eatenToday(S.nutrition.log, date).forEach(e => MAC.forEach(k => { if (e.macros && e.macros[k] != null) eaten[k] = (eaten[k] || 0) + e.macros[k]; }));
  const partial = eatenToday(S.nutrition.log, date).some(e => !e.macros || e.macros.kcal == null);
  const row = (k, lbl) => { const goal = g[GOAL[k]]; if (typeof goal !== 'number') return ''; const e = eaten[k] || 0, pl = p.totals[k] || 0;
    const on = Math.abs(e - goal) <= goal * tol, over = k === 'sugar' && g.sugarMode === 'cap' && e > goal;
    return `<div style="margin:6px 0"><div class="row between mono tiny"><span class="dim">${lbl}</span><span>${Math.round(e)} / ${goal}${partial ? ' · partial' : ''}</span></div><div style="position:relative;height:6px;border-radius:3px;background:var(--bg);border:1px solid var(--line);overflow:hidden"><i style="position:absolute;left:0;top:0;bottom:0;width:${Math.min(100, pl / goal * 100)}%;background:var(--card-2)"></i><i style="position:absolute;left:0;top:0;bottom:0;width:${Math.min(100, e / goal * 100)}%;background:${over ? 'var(--danger)' : on ? 'var(--accent)' : 'var(--text-2)'}"></i></div></div>`; };
  let h = `<div class="card nutbars">${row('kcal', 'KCAL')}${row('protein', 'PROTEIN g')}${row('carbs', 'CARBS g')}${row('fat', 'FAT g')}${row('fiber', 'FIBER g')}${row('sugar', 'SUGAR g')}`;
  if (g.sugar_policy) h += `<div class="dim tiny" style="margin-top:4px">${esc(g.sugar_policy)}</div>`;
  if (typeof g.hydration_l === 'number') { const w = S.nutrition.water[date] || 0; h += `<div class="row between" style="margin-top:8px"><span class="mono small">WATER ${U.n(w)} / ${g.hydration_l} L</span><button class="btn sm" data-a="nutWater">+250 mL</button></div>`; }
  return h + '</div>';
}
function fuelHeader(date, day) {
  const doc = nutDoc(), c = S.nutrition.hubCache;
  let h = `<header class="hdr2"><h1>FUEL.</h1><button class="btn sm ghost" data-a="nutRefresh" aria-label="refresh">↻</button></header>`;
  h += `<div class="mono small muted">${D.label(date)} · ${isWork(day) ? 'WORK' : 'OFF'} · ${day.session === 'rest' ? 'REST' : day.session.toUpperCase() + ' ' + day.gymTime}${doc ? ` · <button class="chip ${nutIsLibrary(date, day, S.nutrition.prefs) ? 'on' : ''}" data-a="nutLib" style="min-height:28px">LIBRARY</button>` : ''}</div>`;
  if (doc && doc.example) h += `<div class="banner" style="border-color:var(--accent);color:var(--accent);font:600 13px var(--f-mono)">EXAMPLE DATA — test fixture, not your plan.</div>`;
  if (doc) h += `<div class="small" style="margin:6px 0 2px">${esc(doc.approach || '')}</div><div class="dim tiny mono">updated ${ago(doc.updatedAt)}${doc.updatedBy ? ' by ' + esc(doc.updatedBy) : ''} · source ${esc(c.source)}</div>` + (doc.example ? '' : bwFuelLine());
  if (S.nutrition.hubError) h += `<div class="banner bad">Nutrition data invalid: ${esc(S.nutrition.hubError.reason)}</div>`;
  return h;
}
const STARTER = `Hi — you're my Nutrition chat for the LEVEL UP app. Read the "Instructions for the Nutrition chat" section of 09_nutrition_spec.md (in my project / private data repo). Then help me decide my goals, fasting approach and timing rules. Here's what I usually have in my kitchen: ___. Here's what I like to eat: ___. When we agree, write it to \`hub/nutrition\` exactly per the contract so my app can plan my meals around my days (wake time, work shifts, gym, study blocks and bed time are in my app schedule).`;
function renderFuel() {
  const date = D.today(), day = getDay(date), doc = nutDoc(), seg = UI.fuelSeg || 'today';
  let h = fuelHeader(date, day);
  if (!doc) {
    h += `<div class="card"><h2>WAITING FOR YOUR NUTRITION CHAT</h2><div class="small muted">Send it your ingredients and goals. The app plans nothing until that chat writes <span class="mono">hub/nutrition</span>.</div>
      <button class="btn primary big" style="margin-top:12px" data-a="nutStarter">COPY STARTER MESSAGE</button>
      <div class="cues" style="margin:10px 0 0;white-space:pre-wrap">${esc(STARTER)}</div></div>`;
    h += `<div class="card"><h2>PANTRY · OPTIONAL NOW</h2><div class="small muted">Add what's in your kitchen. The Nutrition chat will read it.</div>${pantryList(true)}</div>`;
    h += `<div class="small dim" style="margin:8px 2px">Developer: <button class="link" data-a="nutExample" style="min-height:32px">load example data (test fixture)</button></div>`;
    return h;
  }
  h += `<div class="seg full" style="margin:10px 0 6px">${['today', 'pantry', 'shop'].map(s => `<button class="${seg === s ? 'on' : ''}" data-a="fuelSeg" data-v="${s}">${s.toUpperCase()}</button>`).join('')}</div>`;
  if (seg === 'pantry') return h + `<div class="card">${pantryList(false)}</div>`;
  if (seg === 'shop') return h + shopHtml();
  const p = nutGetPlan(date);
  h += nutBarsHtml(p);
  if (p.fastLine && p.fastLine.e > p.fastLine.s + 15) h += `<div class="ev"><span class="mono small dim" style="width:44px">${m2hm(p.fastLine.s)}</span><div class="grow"><div class="sub">${m2hm(p.fastLine.s)}–${m2hm(p.fastLine.e)} FASTING${p.fastLine.allow.length ? ' · ' + esc(p.fastLine.allow.join(', ')) : ''}</div></div></div>`;
  if (p.fastDay) h += `<div class="card"><h2>FAST DAY</h2><div class="small muted">No eating window today.</div></div>`;
  h += `<div class="card"><div class="row between"><h2 style="margin:0">TODAY'S MEALS</h2>${EXB()}</div>${p.slots.map(s => mealRowHtml(date, s)).join('') || '<div class="muted small">No slots.</div>'}
    ${(p.notes || []).map(n => `<div class="dim tiny mono">${esc(n)}</div>`).join('')}
    <div class="row" style="margin-top:8px"><button class="btn grow" data-a="nutBuild">BUILD FROM WHAT I HAVE</button><button class="btn grow ghost" data-a="nutExtra">+ ATE SOMETHING ELSE</button></div></div>`;
  const extras = (S.nutrition.log[date] || []).filter(e => e.status === 'extra');
  const ctxX = nutCtx(), what = e => e.recipeId ? recipeName(e.recipeId) : e.items && e.items.length ? 'Plate: ' + e.items.map(it => plateItemText(it, ctxX)).join(' + ') + (e.note ? ' · ' + e.note : '') : (e.note || 'item');
  if (extras.length) h += `<div class="card flat"><div class="lbl">EXTRAS</div>${extras.map(e => `<div class="small">${D.hmOfIso(e.at)} · ${esc(what(e))} <span class="dim mono">${macroLine(e.macros)}</span></div>`).join('')}</div>`;
  h += microsCardHtml(date);
  const w = S.nutrition.hubCache.warnings || [];
  h += `<div class="card flat"><button class="blk-h" data-a="exp" data-v="nutabout"><span class="n">ABOUT THIS PLAN</span><span class="f">${w.length ? w.length + ' WARN' : ''} ${UI.open.nutabout ? '−' : '+'}</span></button>${UI.open.nutabout ? `
    ${(doc.notes || []).map(n => `<div class="small" style="margin:4px 0">${esc(n)}</div>`).join('')}
    ${(doc.sources || []).map(s => `<div class="small dim">${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}${s.author ? ' · ' + esc(s.author) : ''}</div>`).join('')}
    ${w.length ? `<div class="lbl" style="margin-top:8px">WARNINGS</div>${w.map(x => `<div class="mono tiny dim">${esc(x)}</div>`).join('')}` : ''}` : ''}</div>`;
  return h;
}
function pantryList(customOnly) {
  const ctx = nutCtx(), q = (UI.pantryQ || '').toLowerCase(), used = new Set(); ctx.recipes.forEach(r => r.ingredients.forEach(l => used.add(l.id)));
  let items = Object.values(ctx.ing); if (customOnly) items = S.nutrition.customIngredients.slice();
  if (UI.pantryUsed && !customOnly) items = items.filter(i => used.has(i.id));
  if (q) items = items.filter(i => i.name.toLowerCase().includes(q));
  let h = customOnly ? '' : `<button class="btn" style="width:100%;margin-bottom:8px" data-a="mfOpen">MY FOODS · LABELS + MICROS</button><div class="row" style="gap:6px"><input class="inp grow" data-in="pantryQ" value="${esc(UI.pantryQ || '')}" placeholder="search"><button class="chip ${UI.pantryUsed ? 'on' : ''}" data-a="pantryUsed">USED IN RECIPES</button></div>`;
  const by = {}; items.forEach(i => { (by[i.category || 'other'] = by[i.category || 'other'] || []).push(i); });
  CATS.forEach(cat => { if (!by[cat]) return; h += `<h3>${cat.toUpperCase()}</h3>`;
    by[cat].sort((a, b) => a.name.localeCompare(b.name)).forEach(i => { const st = ctx.pantry[i.id] || { inStock: true, qty: null };
      const mine = /^u_/.test(i.id);
      h += `<div class="set-row"><span class="k">${mine ? `<button class="link" style="min-height:0;color:inherit;font-size:inherit;text-align:left;padding:0" data-a="mfEdit" data-v="${esc(i.id)}">${esc(i.name)}</button>` : esc(i.name)}${mine ? ' <span class="badge">YOURS</span>' : ''}${mine && !i.per100g ? ' <span class="badge a">NO NUTRITION YET</span>' : ''}<small>${i.unit || 'g'}${st.qty != null ? '' : ' · amount unknown'}</small></span>
      ${st.qty != null ? `<div class="stepper"><button data-a="pQty" data-v="${i.id}" data-d="-1">−</button><span class="val" style="display:grid;place-items:center;width:64px;font-size:16px">${U.n(st.qty)}</span><button data-a="pQty" data-v="${i.id}" data-d="1">+</button></div>` : ''}${sw(st.inStock, 'pStock', i.id)}</div>`; }); });
  if (!items.length) h += `<div class="small muted" style="margin:8px 0">${customOnly ? 'Nothing yet.' : 'No matches.'}</div>`;
  h += `<div class="card flat" style="margin-top:10px"><div class="lbl">+ ADD ITEM · THE NUTRITION CHAT WILL SEE THIS</div><div class="row" style="margin-top:6px;gap:6px"><input class="inp grow" id="pNewN" placeholder="name"><select class="inp" id="pNewC">${CATS.map(c => `<option>${c}</option>`).join('')}</select><select class="inp" id="pNewU"><option>g</option><option>ml</option><option>unit</option></select></div><button class="btn" style="width:100%;margin-top:8px" data-a="pAdd">ADD</button></div>`;
  return h;
}
function shopHtml() {
  const rows = nutShopping(D.today()), sh = S.nutrition.shopping, doc = nutDoc();
  let h = `<div class="card"><div class="row between"><h2 style="margin:0">SHOP</h2>${EXB()}</div>${doc.shoppingNotes ? `<div class="small muted" style="margin:4px 0">${esc(doc.shoppingNotes)}</div>` : ''}`;
  rows.forEach(r => { const k = 'a:' + r.id; h += `<div class="it ${sh.checked[k] ? 'on' : ''}" data-a="shopTick" data-id="${k}"><span class="box"></span><div class="tx"><div class="a">${esc(r.name)}</div><div class="m">${esc(r.why.slice(0, 2).join(' · '))}${r.why.length > 2 ? ' · +' + (r.why.length - 2) + ' more' : ''}${r.shop && r.shop.pack ? ' · ' + esc(r.shop.pack) : ''}</div></div></div>`; });
  sh.manual.forEach(m => { const k = 'm:' + m.id; h += `<div class="it ${sh.checked[k] ? 'on' : ''}" data-a="shopTick" data-id="${k}"><span class="box"></span><div class="tx"><div class="a">${esc(m.name)}</div><div class="m">manual</div></div><button class="btn sm ghost" data-a="shopDel" data-v="${m.id}">✕</button></div>`; });
  if (!rows.length && !sh.manual.length) h += '<div class="muted small">Nothing to buy for the next 7 days.</div>';
  h += `<div class="row" style="margin-top:8px;gap:6px"><input class="inp grow" id="shopNew" placeholder="add item"><button class="btn" data-a="shopAdd">ADD</button></div>
    <div class="row" style="margin-top:8px"><button class="btn primary grow" data-a="shopDone">DONE SHOPPING</button><button class="btn grow" data-a="shopCopy">COPY LIST</button></div></div>`;
  return h;
}
function recipeSheet(id) {
  const ctx = nutCtx(), r = ctx.recipe[id]; if (!r) return '';
  const mm = recipeMacros(r, ctx);
  return `<div class="grab"></div><h2>${esc(r.name)}</h2>${isExample() ? '<div class="banner" style="border-color:var(--accent);color:var(--accent)">EXAMPLE DATA — test fixture, not your plan.</div>' : ''}
    <div class="mono small muted">${r.prepMin != null ? r.prepMin : 15} MIN · ${(r.tags || []).join(' · ')}${r.servings > 1 ? ' · makes ' + r.servings : ''}</div><div class="mono small" style="margin:6px 0">${macroLine(mm.m, mm.partial)} / serving</div>
    <table class="t">${r.ingredients.map(l => `<tr><td>${esc((ctx.ing[l.id] || {}).name || l.id)}${l.optional ? ' <span class="dim">(optional)</span>' : ''}</td><td>${l.g != null ? l.g + ' g' : l.ml != null ? l.ml + ' ml' : l.units + ' ×'}</td></tr>`).join('')}</table>
    ${(r.steps || []).length ? `<ol class="small" style="padding-left:18px">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${r.batch ? `<div class="small dim">Batch: ${esc(r.batch.note || '')} (${r.batch.makesDays || '?'} days)</div>` : ''}
    <button class="btn big" style="margin-top:12px" data-a="closeSheet">CLOSE</button>`;
}
/* long-press ✓ → servings / optional lines / note before logging */
function eatEdOpen(d, sid) {
  const s = findSlot(d, sid); if (!s || !s.fill || s.logged) return false;
  const r = nutCtx().recipe[s.fill.recipeId];
  UI.eatEd = { d, sid, servings: s.fill.servings || 1, omitted: r ? r.ingredients.filter(l => l.optional).map(l => l.id) : [], note: '', items: [] };
  UI.sheet = 'eatEd'; openSheet(eatEdSheet()); return true;
}
function eatEdSheet() {
  const E = UI.eatEd, s = E && findSlot(E.d, E.sid); if (!s || !s.fill) return '';
  const ctx = nutCtx(), r = ctx.recipe[s.fill.recipeId], opt = r ? r.ingredients.filter(l => l.optional) : [];
  const mm = r ? (r.macros ? { m: r.macros } : recipeMacros(r, ctx, { withOptional: opt.map(l => l.id).filter(id => !E.omitted.includes(id)) })) : { m: s.fill.macros || {} };
  return `<div class="grab"></div><h2>${esc(r ? r.name : s.fill.recipeId)}</h2>${EXB()}<div class="mono small muted">${esc(s.kind.toUpperCase())} · ${s.time}</div>
    <div class="set-row"><span class="k">SERVINGS</span><div class="stepper"><button data-a="nutEdServ" data-v="-1">−</button><span class="val" id="eatServ" style="display:grid;place-items:center;width:70px">${U.n(E.servings)}</span><button data-a="nutEdServ" data-v="1">+</button></div></div>
    ${opt.length ? `<div class="lbl" style="margin-top:6px">OPTIONAL · TAP TO ADD</div><div class="row wrap" style="gap:6px;margin-top:4px">${opt.map(l => `<button class="chip ${E.omitted.includes(l.id) ? '' : 'on'}" data-a="nutEdOpt" data-v="${esc(l.id)}">${esc((ctx.ing[l.id] || {}).name || l.id)}</button>`).join('')}</div>` : ''}
    <div class="lbl" style="margin-top:8px">ADDED BY GRAMS</div>${(E.items || []).map((it, k) => `<div class="row between small"><span>${esc(plateItemText(it, ctx))}</span><button class="btn sm ghost" data-a="nutEdItemDel" data-v="${k}" aria-label="remove">×</button></div>`).join('')}
    <button class="btn sm ghost" style="margin-top:4px" data-a="plOpen" data-v="eatEd">+ ADD INGREDIENT (GRAMS)</button>
    <div class="mono small" style="margin:8px 0">${macroLine(addM(scaleM(mm.m || {}, E.servings), (E.items || []).length ? plateMacros(E.items, ctx).m : null), mm.partial || ((E.items || []).length && plateMacros(E.items, ctx).partial))}</div>
    <div class="field"><span class="lbl">NOTE</span><input class="inp" id="eatNote" value="${esc(E.note)}" placeholder="optional" autocomplete="off"></div>
    <button class="btn primary big" data-a="nutEdSave">SAVE</button><button class="link" data-a="closeSheet">Cancel</button>`;
}
function findSlot(date, id) { const p = nutGetPlan(date); return p.slots ? p.slots.find(s => s.id === id) : null; }
function swapSheet(date, id) {
  const s = findSlot(date, id), ctx = nutCtx(); if (!s) return '';
  const others = (nutGetPlan(date).slots || []).filter(x => x.id !== id && !x.logged && x.fill).map(x => x.fill.recipeId);
  const cc = nutCandidates(s, ctx, date, others), c = cc.list;
  const capL = cc.hidden ? `<div class="dim tiny mono" style="margin:4px 0">${esc(Object.keys(cc.hidTags).map(t => t + ' cap ' + cc.hidTags[t] + ' reached').join(' · '))} — ${cc.hidden} hidden</div>` : '';
  return `<div class="grab"></div><h2>${esc(s.kind.toUpperCase())} · ${s.time}</h2>${EXB()}${capL}${c.map(x => `<button class="alt" data-a="nutPick" data-v="${esc(x.r.id)}" data-s="${esc(id)}" data-d="${date}"><div class="t">${esc(x.r.name)}</div><div class="w">${esc((x.r.tags || []).join(' · '))} · ${x.r.prepMin != null ? x.r.prepMin : 15} min</div>${x.miss.length ? `<div class="g">missing: ${esc(x.miss.map(l => (ctx.ing[l.id] || {}).name).join(', '))}</div>` : ''}</button>`).join('') || '<div class="muted small">No other recipe fits this slot.</div>'}
    <div class="row" style="margin-top:8px"><button class="btn grow" data-a="nutBuild">BUILD FROM WHAT I HAVE</button><button class="btn grow ghost" data-a="nutSkip" data-v="${esc(id)}" data-d="${date}">SKIP</button></div><button class="link" data-a="closeSheet">Cancel</button>`;
}
function buildSheet() {
  const b = buildFromHave(), ctx = nutCtx();
  const row = x => { const hint = nutCapHint(D.today(), x.r.id, null, ctx); return `<button class="alt" data-a="nutEatNow" data-v="${esc(x.r.id)}"><div class="t">${esc(x.r.name)}</div><div class="w">${x.r.prepMin != null ? x.r.prepMin : 15} min${x.miss.length ? ' · missing ' + esc(x.miss.map(l => (ctx.ing[l.id] || {}).name).join(', ')) : ''}</div>${hint ? `<div class="g amber">${esc(hint)}</div>` : ''}</button>`; };
  return `<div class="grab"></div><h2>BUILD FROM WHAT I HAVE</h2>${EXB()}<h3>READY NOW</h3>${b.ready.map(row).join('') || '<div class="muted small">None.</div>'}
    <h3>MISSING 1–2</h3>${b.almost.map(row).join('') || '<div class="muted small">None.</div>'}
    ${b.combos.length ? `<h3>COMBOS</h3>${b.combos.map(cb => `<div class="alt"><div class="t">${esc(cb.name)}</div><div class="w">${cb.plate.map(p => esc(p.name) + (p.g ? ' ' + p.g + ' g' : p.n ? ' ×' + p.n : '')).join(' + ')}</div></div>`).join('')}` : ''}
    <div class="dim tiny">Tap a recipe = "eat now" (logged into the next open slot).</div><button class="btn big" style="margin-top:10px" data-a="closeSheet">CLOSE</button>`;
}
function snapMacros(rid, x) { const ctx = nutCtx(), r = ctx.recipe[rid]; if (!r) return null; const mm = recipeMacros(r, ctx); return mm.unknown ? null : scaleM(mm.m, x || 1); }
/* ---------- PLATE builder: log any ingredient with per100g by grams (hub + MY FOODS). Pantry is NOT decremented by grams items. ---------- */
function plateItemText(it, ctx) { const i = ctx.ing[it.id] || { name: it.id }; return it.units != null ? '×' + U.n(it.units) + ' ' + i.name : U.n(it.g) + ' ' + (i.unit === 'ml' ? 'ml' : 'g') + ' ' + i.name; }
function plateSheet() {
  const P = UI.plate, ctx = nutCtx(); if (!P) return '';
  const q = (P.q || '').toLowerCase(), hasN = i => i.per100g && MAC.some(k => i.per100g[k] != null);
  const cand = Object.values(ctx.ing).filter(hasN).filter(i => !q || i.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 12);
  const sel = P.sel && ctx.ing[P.sel], unitL = i => i.unit === 'unit' ? 'units' : i.unit === 'ml' ? 'ml' : 'g';
  const tot = plateMacros(P.items, ctx), hint = P.ret === 'extra' ? nutCapHint(D.today(), null, P.items, ctx) : '';
  return `<div class="grab"></div><h2>PLATE · BY GRAMS</h2><div id="plate">
    ${P.items.map((it, k) => `<div class="row between small" style="min-height:36px"><span>${esc(plateItemText(it, ctx))}</span><button class="btn sm ghost" data-a="plDel" data-v="${k}" aria-label="remove">×</button></div>`).join('') || '<div class="muted small">Nothing on the plate yet.</div>'}
    <div class="mono small" id="plTot" style="margin:6px 0">${P.items.length ? 'TOTAL ' + macroLine(tot.m, tot.partial) + (tot.m.carbs != null ? ' · ' + Math.round(tot.m.carbs) + ' C · ' + Math.round(tot.m.fat || 0) + ' F' : '') : ''}</div>
    ${hint ? `<div class="small amber">${esc(hint)}</div>` : ''}
    <input class="inp" style="width:100%" id="plQ" data-in="plQ" value="${esc(P.q || '')}" placeholder="search any food" autocomplete="off">
    ${sel ? `<div class="card flat" style="margin-top:6px"><div class="small"><b>${esc(sel.name)}</b></div><div class="row" style="gap:6px;margin-top:6px"><input class="inp grow" id="plAmt" inputmode="decimal" placeholder="${unitL(sel)}" autocomplete="off"><span class="mono small">${unitL(sel)}</span><button class="btn" data-a="plAdd">ADD</button></div></div>` : ''}
    ${cand.map(i => `<button class="alt" data-a="plPick" data-v="${esc(i.id)}"><div class="t">${esc(i.name)}${/^u_/.test(i.id) ? ' <span class="badge">YOURS</span>' : ''}</div><div class="w">${Math.round(i.per100g.kcal || 0)} kcal · ${U.n(Math.round((i.per100g.protein || 0) * 10) / 10)} P per 100 ${i.unit === 'ml' ? 'ml' : 'g'}${i.unit === 'unit' ? (i.gramsPerUnit > 0 ? ' · 1 unit = ' + i.gramsPerUnit + ' g' : ' · no grams per unit') : ''}</div></button>`).join('') || '<div class="muted small">No food with nutrition matches. Add it in MY FOODS.</div>'}
    ${P.ret === 'extra' ? `<div class="field"><span class="lbl">NOTE</span><input class="inp" id="plNote" value="${esc(P.note || '')}" placeholder="optional" autocomplete="off"></div>` : ''}
    <button class="btn primary big" data-a="plSave">${P.ret === 'eatEd' ? 'ADD TO MEAL' : 'SAVE'}</button><button class="link" data-a="${P.ret === 'eatEd' ? 'plBack' : 'closeSheet'}">Cancel</button></div>`;
}
function plKeep() { const P = UI.plate; if (P && $('#plNote')) P.note = $('#plNote').value; }

/* ---------- MY FOODS: his own foods (u_ ids) with label → per100g, macros + optional micros ---------- */
const MAC_LBL = { kcal: 'kcal', protein: 'Protein g', carbs: 'Carbs g', fat: 'Fat g', fiber: 'Fiber g', sugar: 'Sugar g' };
function myFoodsSheet() {
  const q = (UI.mfQ || '').toLowerCase(), list = S.nutrition.customIngredients.filter(i => !q || (i.name || '').toLowerCase().includes(q)).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  return `<div class="grab"></div><h2>MY FOODS</h2><div id="myfoods"><div class="small muted">Your own foods. The Nutrition chat sees them. Edits change future logs only.</div>
    <input class="inp" style="width:100%;margin-top:6px" id="mfQ" data-in="mfQ" value="${esc(UI.mfQ || '')}" placeholder="search" autocomplete="off">
    ${list.map(i => `<div class="set-row"><span class="k">${esc(i.name)} <span class="badge">YOURS</span>${i.per100g ? '' : ' <span class="badge a">NO NUTRITION YET</span>'}<small>${esc(i.category || 'other')} · ${esc(i.unit || 'g')}${i.per100g && i.per100g.kcal != null ? ' · ' + Math.round(i.per100g.kcal) + ' kcal/100' : ''}${i.per100g && i.per100g.micros && Object.keys(i.per100g.micros).length ? ' · micros' : ''}</small></span>
      <span class="row gap6"><button class="btn sm ghost" data-a="mfEdit" data-v="${esc(i.id)}">EDIT</button><button class="btn sm ghost" data-a="mfDel" data-v="${esc(i.id)}">${UI.mfDel === i.id ? 'CONFIRM' : 'DELETE'}</button></span></div>`).join('') || `<div class="small muted" style="margin:8px 0">${q ? 'No matches.' : 'Nothing yet.'}</div>`}
    <button class="btn primary big" style="margin-top:10px" data-a="mfNew">+ NEW FOOD</button><button class="link" data-a="closeSheet">Close</button></div>`;
}
function mfDraftOf(i) {
  i = i || {}; const L = i.label, per100 = !L, src = L ? L.perServing || {} : i.per100g || {}, vals = {};
  MAC.forEach(k => { if (src[k] != null) vals[k] = src[k]; }); const mi = src.micros || {}; vals.micros = {}; Object.keys(mi).forEach(k => { vals.micros[k] = mi[k]; });
  return { id: i.id || null, name: i.name || '', category: i.category || 'other', unit: i.unit || 'g', gramsPerUnit: i.gramsPerUnit, per100, servingG: L ? L.servingG : undefined, vals, warnOk: false };
}
const r1 = v => Math.round(v * 10) / 10;
/* draft → ingredient fields (no id). Label values convert to per100g = v × 100 / servingG. No values at all → no per100g ("no nutrition yet") */
function mfToIng(d) {
  const out = { name: (d.name || '').trim(), category: CATS.includes(d.category) ? d.category : 'other', unit: ['g', 'ml', 'unit'].includes(d.unit) ? d.unit : 'g' }, errs = [];
  if (!out.name) errs.push({ k: 'name', msg: 'name required' });
  if (out.unit === 'unit' && d.gramsPerUnit != null) out.gramsPerUnit = d.gramsPerUnit;
  const v = d.vals || {}, mi = v.micros || {}, any = MAC.some(k => v[k] != null) || Object.keys(mi).some(k => mi[k] != null);
  if (any) {
    if (!d.per100 && !(d.servingG > 0)) errs.push({ k: 'servingG', msg: 'serving size must be > 0' });
    const f = d.per100 ? 1 : 100 / (d.servingG > 0 ? d.servingG : 100), conv = x => typeof x === 'number' && isFinite(x) ? r1(x * f) : x;
    const p = {}; MAC.forEach(k => { if (v[k] != null) p[k] = conv(v[k]); });
    const pm = {}; Object.keys(mi).forEach(k => { if (mi[k] != null) pm[k] = conv(mi[k]); }); if (Object.keys(pm).length) p.micros = pm;
    out.per100g = p;
    if (!d.per100) { const ps = {}; MAC.forEach(k => { if (v[k] != null) ps[k] = v[k]; }); const pmi = {}; Object.keys(mi).forEach(k => { if (mi[k] != null) pmi[k] = mi[k]; }); if (Object.keys(pmi).length) ps.micros = pmi; out.label = { servingG: d.servingG, perServing: ps }; }
  }
  return { ing: out, errs };
}
function mfCheck(d) {
  const t = mfToIng(d), c = nutCheckIng(Object.assign({ id: d.id || 'u_new' }, clone(t.ing)), { form: true }), clean = m => m.replace(/^ingredient [^:]+: /, '').replace(/ — dropped$/, '').replace(/^soft: \S+ /, '');
  return { ing: t.ing, errs: t.errs.concat(c.errs).map(e => ({ k: e.k, msg: clean(e.msg) })), warns: c.warns.map(e => ({ k: e.k, msg: clean(e.msg) })) };
}
function myFoodFormSheet() {
  const d = UI.mfD; if (!d) return ''; const E = {}, Wn = UI.mfWarn || [];
  (UI.mfErr || []).forEach(e => { E[e.k] = E[e.k] || e.msg; });
  const err = k => E[k] ? `<div class="red tiny" data-err="${esc(k)}">${esc(E[k])}</div>` : '';
  const val = x => x == null || (typeof x === 'number' && isNaN(x)) ? '' : String(x);
  const fld = (k, lbl, v) => `<label class="field" style="margin:4px 0"><span class="lbl">${esc(lbl)}</span><input class="inp" id="mf_${k}" style="min-width:0;width:100%" inputmode="decimal" value="${esc(val(v))}" autocomplete="off">${err(k)}</label>`;
  const per = d.per100 ? 'PER 100 ' + (d.unit === 'ml' ? 'ML' : 'G') : 'PER SERVING';
  return `<div class="grab"></div><h2>${d.id ? 'EDIT FOOD' : 'NEW FOOD'}</h2><div id="mfForm">
    <label class="field"><span class="lbl">NAME</span><input class="inp" id="mfName" value="${esc(d.name)}" autocomplete="off">${err('name')}</label>
    <div class="row" style="gap:6px"><select class="inp grow" id="mfCat">${CATS.map(c => `<option ${d.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <select class="inp" id="mfUnit" data-in="mfUnit">${['g', 'ml', 'unit'].map(u => `<option ${d.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
    ${d.unit === 'unit' ? fld('gramsPerUnit', 'GRAMS PER UNIT (1 can, 1 slice…)', d.gramsPerUnit) : ''}
    <div class="set-row"><span class="k">Values are per 100 ${d.unit === 'ml' ? 'ml' : 'g'}<small>${d.per100 ? 'as on a per-100 table' : 'off = type the label serving'}</small></span>${sw(d.per100, 'mfPer100', '1')}</div>
    ${d.per100 ? '' : fld('servingG', 'SERVING SIZE (' + (d.unit === 'ml' ? 'ml' : 'g') + ')', d.servingG)}
    <div class="lbl" style="margin-top:6px">${per}</div>
    <div class="grid2" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 8px">${MAC.map(k => fld(k, MAC_LBL[k], d.vals[k])).join('')}</div>
    <div class="lbl" style="margin-top:6px">MICROS · OPTIONAL</div>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 8px">${MICRO_MAIN.map(k => fld(k, MICRO_LBL[k], d.vals.micros[k])).join('')}</div>
    <button class="blk-h" data-a="mfMore"><span class="n">MORE MICROS</span><span class="f">${UI.mfMore ? '−' : '+'}</span></button>
    <div style="display:${UI.mfMore ? 'grid' : 'none'};grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 8px">${Object.keys(MICRO_CAP).filter(k => !MICRO_MAIN.includes(k)).map(k => fld(k, MICRO_LBL[k], d.vals.micros[k])).join('')}</div>
    ${Wn.map(w => `<div class="amber tiny mono">${esc(w.msg)}</div>`).join('')}
    <button class="btn primary big" style="margin-top:8px" data-a="mfSave">${Wn.length && d.warnOk ? 'SAVE ANYWAY' : 'SAVE'}</button><button class="link" data-a="mfOpen">Back</button></div>`;
}
/* read the form inputs into UI.mfD (keeps what he typed across re-renders) */
function mfRead() {
  const d = UI.mfD; if (!d || !$('#mfName')) return d;
  const n = id => { const el = $('#' + id); if (!el) return undefined; const t = String(el.value).trim().replace(',', '.'); return t === '' ? undefined : parseFloat(t); };
  d.name = $('#mfName').value; d.category = $('#mfCat').value; d.unit = $('#mfUnit').value;
  if ($('#mf_gramsPerUnit')) d.gramsPerUnit = n('mf_gramsPerUnit');
  if ($('#mf_servingG')) d.servingG = n('mf_servingG');
  MAC.forEach(k => { d.vals[k] = n('mf_' + k); }); Object.keys(MICRO_CAP).forEach(k => { if ($('#mf_' + k)) d.vals.micros[k] = n('mf_' + k); });
  return d;
}
function mfShow(form) { UI.sheet = form ? 'mfForm' : 'myFoods'; openSheet(form ? myFoodFormSheet() : myFoodsSheet()); }
function microsCardHtml(date) {
  const ev = eatenToday(S.nutrition.log, date), tot = {}; let any = false, partial = false;
  ev.forEach(e => { const mi = e.macros && e.macros.micros; if (!mi) { partial = true; return; } any = true; if (e.macros.microsPartial) partial = true; Object.keys(mi).forEach(k => { tot[k] = (tot[k] || 0) + mi[k]; }); });
  const doc = nutDoc(), G = (doc && doc.goals && doc.goals.micros) || {};
  const body = any ? Object.keys(MICRO_CAP).filter(k => tot[k] != null).map(k => `<div class="row between mono small"><span class="dim">${esc(MICRO_LBL[k].toUpperCase())}</span><span>${U.n(r1(tot[k]))}${typeof G[k] === 'number' ? ' / ' + G[k] : ''}</span></div>`).join('') + (partial ? '<div class="dim tiny">partial — some things eaten have no micros</div>' : '')
    : '<div class="small muted">No micros logged — add them in MY FOODS.</div>';
  return `<div class="card flat" id="micros"><button class="blk-h" data-a="exp" data-v="nutmicros"><span class="n">MICROS</span><span class="f">${any ? Object.keys(tot).length + (partial ? ' · PARTIAL' : '') : ''} ${UI.open.nutmicros ? '−' : '+'}</span></button>${UI.open.nutmicros ? body : ''}</div>`;
}
const FUEL_ACT = {
  fuelSeg(t) { UI.fuelSeg = t.dataset.v; render(); },
  nutRefresh() { if (typeof SyncMgr !== 'undefined') SyncMgr.refreshHub(true).then(() => render()); toast('REFRESHING…'); },
  nutStarter() { try { navigator.clipboard.writeText(STARTER).then(() => toast('COPIED. PASTE IT INTO THE NUTRITION CHAT.'), () => toast('COPY FAILED — SELECT THE TEXT')); } catch (e) { toast('COPY FAILED — SELECT THE TEXT'); } },
  nutExample() { const ok = nutLoadExample(); render(); toast(ok ? 'EXAMPLE LOADED (TEST FIXTURE)' : 'YOUR PLAN IS LOADED — EXAMPLE NOT NEEDED'); },
  nutClearExample() { nutClearExample(); render(); toast('EXAMPLE CLEARED'); },
  nutLib() { const d = D.today(), day = getDay(d), lt = S.nutrition.prefs.libraryToday; lt[d] = !nutIsLibrary(d, day, S.nutrition.prefs); nutChanged(); render(); },
  nutEat(t) { const d = t.dataset.d, s = findSlot(d, t.dataset.v); if (!s || !s.fill) return; nutEatLog(d, s); haptic(); closeSheet(); render(); },
  nutEdServ(t) { const E = UI.eatEd; if (!E) return; E.note = ($('#eatNote') ? $('#eatNote').value : E.note); E.servings = Math.max(0.25, Math.min(4, Math.round((E.servings + 0.25 * (+t.dataset.v)) * 100) / 100)); openSheet(eatEdSheet()); },
  nutEdOpt(t) { const E = UI.eatEd; if (!E) return; E.note = ($('#eatNote') ? $('#eatNote').value : E.note); const id = t.dataset.v; E.omitted = E.omitted.includes(id) ? E.omitted.filter(x => x !== id) : E.omitted.concat([id]); openSheet(eatEdSheet()); },
  nutEdSave() { const E = UI.eatEd; if (!E) return; const s = findSlot(E.d, E.sid); if (!s || !s.fill) { closeSheet(); return; }
    nutEatLog(E.d, s, { servings: E.servings, omitted: E.omitted, items: E.items, note: (($('#eatNote') || {}).value || '').trim() }); UI.eatEd = null; haptic(); closeSheet(); render(); toast('LOGGED ×' + U.n(E.servings)); },
  nutSkip(t) { const d = t.dataset.d, s = findSlot(d, t.dataset.v); if (!s) return; nutLog(d, { slotId: s.id, time: s.time, kind: s.kind, status: 'skipped' }); closeSheet(); render(); },
  nutSwap(t) { UI.sheet = 'nutSwap'; openSheet(swapSheet(t.dataset.d, t.dataset.v)); },
  nutPick(t) { const d = t.dataset.d, sid = t.dataset.s, P = S.nutrition.plans[d]; if (P) { P.locks = P.locks || {}; P.locks[sid] = { recipeId: t.dataset.v, servings: 1 }; P.inputsHash = null; } nutChanged(); closeSheet(); render(); },
  nutRecipe(t) { openSheet(recipeSheet(t.dataset.v)); },
  nutBuild() { openSheet(buildSheet()); },
  nutExtra() { const ctx = nutCtx(), d = D.today(); UI.sheet = 'nutExtra'; openSheet(`<div class="grab"></div><h2>ATE SOMETHING ELSE</h2><div class="row" style="gap:6px;margin-bottom:6px"><button class="btn grow primary" data-a="plOpen" data-v="extra">+ PLATE (GRAMS)</button><button class="btn grow" data-a="mfOpen">MY FOODS</button></div>${ctx.recipes.map(r => { const hint = nutCapHint(d, r.id, null, ctx); return `<button class="alt" data-a="nutExtraPick" data-v="${esc(r.id)}"><div class="t">${esc(r.name)}</div>${hint ? `<div class="g amber">${esc(hint)}</div>` : ''}</button>`; }).join('')}<div class="field"><span class="lbl">OR A NOTE</span><input class="inp" id="nutExtraNote" placeholder="e.g. 2 bananas"></div><button class="btn big" data-a="nutExtraPick" data-v="">LOG NOTE</button>`); },
  nutExtraPick(t) { const rid = t.dataset.v, note = rid ? '' : (($('#nutExtraNote') || {}).value || '').trim(); if (!rid && !note) { toast('PICK OR TYPE'); return; }
    nutLog(D.today(), { status: 'extra', kind: todLabel(D.nowMin()), time: m2hm(D.nowMin()), recipeId: rid || undefined, servings: 1, macros: rid ? snapMacros(rid) : undefined, note: note || undefined }); closeSheet(); render(); },
  nutEdItemDel(t) { const E = UI.eatEd; if (!E) return; E.note = ($('#eatNote') ? $('#eatNote').value : E.note); E.items.splice(+t.dataset.v, 1); openSheet(eatEdSheet()); },
  plOpen(t) { const ret = t.dataset.v === 'eatEd' ? 'eatEd' : 'extra', E = UI.eatEd; if (ret === 'eatEd' && E) E.note = ($('#eatNote') ? $('#eatNote').value : E.note);
    UI.plate = { items: ret === 'eatEd' && E ? clone(E.items || []) : [], q: '', note: '', sel: null, ret }; UI.sheet = 'plate'; openSheet(plateSheet()); },
  plPick(t) { plKeep(); UI.plate.sel = t.dataset.v; openSheet(plateSheet()); const a = $('#plAmt'); if (a) try { a.focus(); } catch (e) {} },
  plAdd() { plKeep(); const P = UI.plate, ing = nutCtx().ing[P.sel], v = parseFloat(String(($('#plAmt') || {}).value || '').replace(',', '.'));
    if (!ing || !(v > 0)) { toast('AMOUNT?'); return; }
    const it = ing.unit === 'unit' ? Object.assign({ id: ing.id, units: v }, ing.gramsPerUnit > 0 ? { g: r1(v * ing.gramsPerUnit) } : {}) : { id: ing.id, g: v };
    P.items.push(it); P.sel = null; P.q = ''; openSheet(plateSheet()); },
  plDel(t) { plKeep(); UI.plate.items.splice(+t.dataset.v, 1); openSheet(plateSheet()); },
  plBack() { UI.plate = null; if (UI.eatEd) { UI.sheet = 'eatEd'; openSheet(eatEdSheet()); } else closeSheet(); },
  plSave() { plKeep(); const P = UI.plate; if (!P) return;
    if (P.ret === 'eatEd') { if (UI.eatEd) UI.eatEd.items = clone(P.items); UI.plate = null; UI.sheet = 'eatEd'; openSheet(eatEdSheet()); return; }
    if (!P.items.length) { toast('ADD A FOOD'); return; }
    const ctx = nutCtx(), mm = plateMacros(P.items, ctx), e = { status: 'extra', kind: todLabel(D.nowMin()), time: m2hm(D.nowMin()), items: clone(P.items), macros: mm.m };
    if ((P.note || '').trim()) e.note = P.note.trim();
    nutLog(D.today(), e); UI.plate = null; haptic(); closeSheet(); render(); toast('LOGGED.'); },   // pantry NOT decremented by grams items
  mfOpen() { UI.mfD = null; UI.mfErr = null; UI.mfWarn = null; UI.mfDel = null; mfShow(false); },
  mfNew() { UI.mfD = mfDraftOf(null); UI.mfErr = null; UI.mfWarn = null; UI.mfMore = false; mfShow(true); },
  mfEdit(t) { const i = S.nutrition.customIngredients.find(x => x.id === t.dataset.v); if (!i) return; UI.mfD = mfDraftOf(i); UI.mfErr = null; UI.mfWarn = null; UI.mfMore = Object.keys(UI.mfD.vals.micros).some(k => !MICRO_MAIN.includes(k)); mfShow(true); },
  mfPer100() { mfRead(); UI.mfD.per100 = !UI.mfD.per100; mfShow(true); },
  mfMore() { mfRead(); UI.mfMore = !UI.mfMore; mfShow(true); },
  mfSave() { const d = mfRead(); if (!d) return; const c = mfCheck(d);
    UI.mfErr = c.errs; if (c.errs.length) { UI.mfWarn = c.warns; mfShow(true); toast('FIX THE RED FIELDS'); return; }
    if (c.warns.length && !d.warnOk) { UI.mfWarn = c.warns; d.warnOk = true; mfShow(true); return; }   // soft warning: second tap saves
    const L = S.nutrition.customIngredients, ex = d.id && L.find(x => x.id === d.id), now = iso();
    if (ex) { ['gramsPerUnit', 'per100g', 'label'].forEach(k => { delete ex[k]; }); Object.assign(ex, c.ing, { updatedAt: now }); }   // edit: future logs only (logs keep their snapshots)
    else L.push(Object.assign({ id: 'u_' + c.ing.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 30) + '_' + uid().slice(0, 3), inStock: true, addedAt: now, updatedAt: now }, c.ing));
    UI.mfD = null; UI.mfErr = null; UI.mfWarn = null; nutChanged(); render(); mfShow(false); toast('SAVED.'); },
  mfDel(t) { const id = t.dataset.v; if (UI.mfDel !== id) { UI.mfDel = id; mfShow(false); return; }
    S.nutrition.customIngredients = S.nutrition.customIngredients.filter(x => x.id !== id); delete S.nutrition.pantry[id]; UI.mfDel = null; nutChanged(); render(); mfShow(false); toast('DELETED.'); },
  nutEatNow(t) { const d = D.today(), p = nutGetPlan(d), s = (p.slots || []).filter(x => !x.logged && x.t >= D.nowMin() - 90)[0];
    const rid = t.dataset.v; nutLog(d, s ? { slotId: s.id, time: s.time, kind: s.kind, status: 'swapped', recipeId: rid, servings: 1, macros: snapMacros(rid) } : { status: 'extra', kind: todLabel(D.nowMin()), time: m2hm(D.nowMin()), recipeId: rid, servings: 1, macros: snapMacros(rid) });
    closeSheet(); render(); toast('LOGGED.'); },
  nutWater() { const d = D.today(), w = S.nutrition.water; w[d] = Math.round(((w[d] || 0) + 0.25) * 100) / 100; nutChanged(); render(); },
  nutShopAdd(t) { t.dataset.v.split(',').forEach(id => { const ing = nutCtx().ing[id]; if (ing && !S.nutrition.shopping.manual.some(m => m.id === id)) S.nutrition.shopping.manual.push({ id, name: ing.name, addedAt: iso() }); }); nutChanged(); toast('ON THE LIST'); render(); },
  pantryUsed() { UI.pantryUsed = !UI.pantryUsed; render(); },
  pStock(t) { const id = t.dataset.v, st = nutCtx().pantry[id] || {}; S.nutrition.pantry[id] = { inStock: !st.inStock, qty: st.qty, updatedAt: iso() }; nutChanged(); render(); },
  pQty(t) { const id = t.dataset.v, ctx = nutCtx(), ing = ctx.ing[id], st = ctx.pantry[id] || {}; const stp = (ing.unit === 'unit') ? 1 : 50;
    const q = Math.max(0, (st.qty || 0) + stp * (+t.dataset.d)); S.nutrition.pantry[id] = { inStock: q > 0 ? true : st.inStock, qty: q, updatedAt: iso() }; nutChanged(); render(); },
  pAdd() { const n = ($('#pNewN').value || '').trim(); if (!n) { toast('NAME?'); return; } const id = 'u_' + n.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 30) + '_' + uid().slice(0, 3);
    S.nutrition.customIngredients.push({ id, name: n, category: $('#pNewC').value, unit: $('#pNewU').value, inStock: true, addedAt: iso() }); nutChanged(); render(); toast('ADDED.'); },
  shopTick(t) { const k = t.dataset.id, c = S.nutrition.shopping.checked; if (c[k]) delete c[k]; else c[k] = iso(); nutChanged(); render(); },
  shopAdd() { const n = ($('#shopNew').value || '').trim(); if (!n) return; S.nutrition.shopping.manual.push({ id: 'm' + uid(), name: n, addedAt: iso() }); nutChanged(); render(); },
  shopDel(t) { S.nutrition.shopping.manual = S.nutrition.shopping.manual.filter(m => m.id !== t.dataset.v); nutChanged(); render(); },
  shopDone() { const sh = S.nutrition.shopping, ctx = nutCtx();
    Object.keys(sh.checked).forEach(k => { const id = k.slice(2), mid = k[0] === 'm' ? (sh.manual.find(m => m.id === id) || {}).id : id;
      if (mid && ctx.ing[mid]) S.nutrition.pantry[mid] = { inStock: true, qty: (ctx.pantry[mid] || {}).qty, updatedAt: iso() }; });
    sh.manual = sh.manual.filter(m => !sh.checked['m:' + m.id]); sh.checked = {}; nutChanged(); render(); toast('STOCKED. RE-PLANNED.'); },
  shopCopy() { const rows = nutShopping(D.today()).map(r => '- ' + r.name).concat(S.nutrition.shopping.manual.map(m => '- ' + m.name)).join('\n'); try { navigator.clipboard.writeText(rows).then(() => toast('LIST COPIED'), () => toast('COPY FAILED')); } catch (e) { toast('COPY FAILED'); } }
};
