/* ===== BODY WEIGHT (v3.2) — daily weigh-in → trend → FUEL macros + TRAIN context =====
   Evidence (full notes in WEIGHT_WHY below, shown in MORE → WEIGHT → HOW THIS WORKS):
   - Weigh on waking, after the bathroom, before food/drink, same minimal clothing, same scale: the standard
     clinical-trial protocol; Kerr et al. 2017 (Br J Nutr) showed overnight-fasted, rested presentation cuts biological error.
   - Trend = exponentially smoothed moving average, 10 % per weigh-in (Walker, The Hacker's Diet).
   - Weekly weight cycle (heavier Sun/Mon, lighter by Fri): Orsama et al. 2014 (Obes Facts) → decisions compare 7-day averages, never one day.
   - Lean-bulk rate 0.25–0.5 % BW/wk, judged from weekly averages of daily weigh-ins: Iraki, Fitschen, Espinar & Helms 2019 (Sports).
   - Thresholds + ±150 kcal steps = the Nutrition chat's own rules (nutrition-plan §1), expressed as % of body weight so they scale. */
const BW = { alpha: 0.1, minPerWeek: 4, graceDays: 14, cooldownDays: 14,
  lowPct: 0.15, bandLo: 0.25, bandHi: 0.5, highPct: 0.6, stepUp: 150, stepDown: 150, maxDelta: 500,
  proteinGkg: 2.0, fuelDropPct: -0.25, strengthWeeks: 4, qualityBwPct: 1.5 };
const BW_MIN_KG = 30, BW_MAX_KG = 250;
function defaultWeight() { return { log: {}, goalKg: null, adj: { on: true, deltaKcal: 0, baseKcal: null, lastAdjAt: null, history: [] } }; }
function migrateWeight(st) {
  const d = defaultWeight();
  if (!st.weight || typeof st.weight !== 'object') st.weight = d;
  if (!st.weight.log || typeof st.weight.log !== 'object') st.weight.log = {};
  if (st.weight.goalKg === undefined) st.weight.goalKg = null;
  if (!st.weight.adj || typeof st.weight.adj !== 'object') st.weight.adj = d.adj;
  Object.keys(d.adj).forEach(k => { if (st.weight.adj[k] === undefined) st.weight.adj[k] = d.adj[k]; });
  if (!Array.isArray(st.weight.adj.history)) st.weight.adj.history = [];
  if (st.settings.bwUnit !== 'kg' && st.settings.bwUnit !== 'lb') st.settings.bwUnit = 'lb';
}
/* the Nutrition chat may tune the numbers in hub/nutrition.json → "weightRules": { lowPct, highPct, stepUp, … } (numbers only) */
function bwRules() {
  const d = typeof nutDoc === 'function' ? nutDoc() : null, r = d && !d.example && d.weightRules, o = Object.assign({}, BW);
  if (r && typeof r === 'object') Object.keys(BW).forEach(k => { if (typeof r[k] === 'number' && isFinite(r[k])) o[k] = r[k]; });
  return o;
}
/* body-weight units are separate from the lifting units (lb by default) */
const BWU = {
  lb() { return S.settings.bwUnit !== 'kg'; },
  toD(kg) { return BWU.lb() ? kg / LBK : kg; },
  fromD(v) { return BWU.lb() ? v * LBK : v; },
  u() { return BWU.lb() ? 'lb' : 'kg'; },
  f(kg, dp) { return kg == null || isNaN(kg) ? '—' : BWU.toD(kg).toFixed(dp == null ? 1 : dp); },
  sgn(kg, dp) { if (kg == null || isNaN(kg)) return '—'; const v = BWU.toD(kg); return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(dp == null ? 1 : dp); }
};
const sgnPct = p => (p > 0 ? '+' : p < 0 ? '−' : '±') + Math.abs(p).toFixed(2) + '%';

/* --- series --- */
function bwEntries(W, upTo) {
  W = W || S.weight; if (!W || !W.log) return [];
  return Object.keys(W.log).filter(d => isYmd(d) && (!upTo || d <= upTo)).sort()
    .map(d => ({ date: d, kg: W.log[d].kg, std: W.log[d].std !== false, at: W.log[d].at }))
    .filter(e => typeof e.kg === 'number' && e.kg >= BW_MIN_KG && e.kg <= BW_MAX_KG);
}
/* Walker's trend: T = T_prev + 0.1 × (today − T_prev), seeded with the first standard weigh-in; missed days just carry the trend */
function bwTrend(W, upTo) {
  const out = []; let t = null;
  bwEntries(W, upTo).filter(e => e.std).forEach(e => { t = t == null ? e.kg : t + BW.alpha * (e.kg - t); out.push({ date: e.date, kg: e.kg, trend: t }); });
  return out;
}
function bwNow(W, upTo) { const t = bwTrend(W, upTo); return t.length ? t[t.length - 1].trend : null; }
/* rate = this week's average − last week's average (standard weigh-ins, ≥4 in each 7-day window).
   Each window holds every weekday once, so the weekend/weekday cycle (Orsama 2014) cancels out; Iraki 2019 recommends exactly this. */
function bwRate(date, W) {
  date = date || D.today();
  const w0 = bwWeekAvg(date, 0, W), w1 = bwWeekAvg(date, 1, W);
  if (!w0 || !w1 || w0.n < BW.minPerWeek || w1.n < BW.minPerWeek) return null;
  const kgWk = w0.kg - w1.kg;
  return { kgWk, pct: kgWk / w1.kg * 100, n: w0.n + w1.n, mean: (w0.kg + w1.kg) / 2, from: w1.from, to: date, w0, w1 };
}
/* 7-day average ending `back` weeks before date (≥3 standard weigh-ins) */
function bwWeekAvg(date, back, W) {
  const b = D.add(date, -7 * back), a = D.add(b, -6), E = bwEntries(W, b).filter(e => e.std && e.date >= a);
  return E.length >= 3 ? { kg: sum(E.map(e => e.kg)) / E.length, n: E.length, from: a, to: b } : null;
}
function bwStatus(r) {
  const R = bwRules();
  if (!r) return { k: 'collecting', t: 'COLLECTING', c: '' };
  if (r.pct < 0 && r.pct <= R.fuelDropPct) return { k: 'losing', t: 'LOSING', c: 'r' };
  if (r.pct < R.lowPct) return { k: 'slow', t: 'TOO SLOW', c: 'r' };
  if (r.pct < R.bandLo) return { k: 'slowok', t: 'SLOW · OK', c: '' };
  if (r.pct <= R.bandHi) return { k: 'on', t: 'ON TARGET', c: 'a' };
  if (r.pct <= R.highPct) return { k: 'fast', t: 'FAST · OK', c: '' };
  return { k: 'fast2', t: 'TOO FAST', c: 'r' };
}

/* --- FUEL link: the ±150 kcal rule, checked at most every 14 days --- */
function bwCheck(date) {
  const W = S.weight, a = W.adj, R = bwRules(), doc = typeof nutDoc === 'function' ? nutDoc() : null;
  date = date || D.today();
  if (!a.on || !doc || doc.example || !doc.goals || typeof doc.goals.calories !== 'number') return null;
  if (a.baseKcal !== doc.goals.calories) {   // the Nutrition chat re-based the plan → start the weight adjustment over
    if (a.baseKcal != null && a.deltaKcal) a.history.push({ date, change: -a.deltaKcal, delta: 0, reason: 'Nutrition chat changed the calorie target — weight adjustment reset to 0' });
    const rebase = a.baseKcal != null; a.baseKcal = doc.goals.calories; a.deltaKcal = 0; a.lastAdjAt = rebase ? date : null;   // a re-based plan gets its own 14 days
  }
  const E = bwEntries(W, date).filter(e => e.std);
  if (!E.length || D.diff(E[0].date, date) < R.graceDays) return null;                 // first 2 weeks: glycogen + creatine water, no calls
  if (a.lastAdjAt && D.diff(a.lastAdjAt, date) < R.cooldownDays) return null;          // let the last change show up first
  const r = bwRate(date, W); if (!r) return null;
  const cur = bwNow(W, date), goalHit = W.goalKg && cur >= W.goalKg;
  let ch = 0, why = '';
  if (r.pct < R.lowPct && !goalHit) {
    if (a.deltaKcal + R.stepUp <= R.maxDelta) { ch = R.stepUp; why = 'Gaining ' + sgnPct(r.pct) + ' BW/wk week vs week (< ' + R.lowPct + '%) → +' + R.stepUp + ' kcal, carbs'; }
  } else if (r.pct > R.highPct) {
    if (a.deltaKcal - R.stepDown >= -R.maxDelta) { ch = -R.stepDown; why = 'Gaining ' + sgnPct(r.pct) + ' BW/wk week vs week (> ' + R.highPct + '%) → −' + R.stepDown + ' kcal, carbs'; }
  }
  if (!ch) return null;
  a.deltaKcal += ch; a.lastAdjAt = date;
  const h = { date, change: ch, delta: a.deltaKcal, pct: Math.round(r.pct * 100) / 100, kgWk: Math.round(r.kgWk * 1000) / 1000, reason: why };
  a.history.push(h); if (a.history.length > 60) a.history.splice(0, a.history.length - 60);
  return h;
}
function bwDelta() { const W = S.weight, doc = typeof nutDoc === 'function' ? nutDoc() : null; if (!W || !W.adj.on || !doc || doc.example || !doc.goals) return 0; return W.adj.baseKcal === doc.goals.calories ? (W.adj.deltaKcal || 0) : 0; }
/* protein floor: plan's 2.0 g/kg of the CURRENT trend weight (rounded to 5 g so the meal plan doesn't reshuffle daily) */
function bwProteinFloor() { const k = bwNow(); return k ? Math.round(bwRules().proteinGkg * k / 5) * 5 : null; }
function bwSig() { return S.weight && S.weight.adj.on ? [bwDelta(), bwProteinFloor()].join(',') : 'off'; }
/* applied to the resolved day goals inside the FUEL engine. Calories +delta; protein up to the floor; carbs take the difference (fat untouched). */
function bwGoals(goals) {
  const W = S.weight, doc = typeof nutDoc === 'function' ? nutDoc() : null;
  if (!W || !W.adj || !W.adj.on || !doc || doc.example || !goals) return goals;
  const g = Object.assign({}, goals), d = bwDelta(), pf = bwProteinFloor();
  let dp = 0;
  if (typeof g.protein_g === 'number' && pf && pf > g.protein_g) { dp = pf - g.protein_g; g.protein_g = pf; }
  if (typeof g.calories === 'number' && d) g.calories += d;
  if (typeof g.carbs_g === 'number' && (d || dp)) g.carbs_g = Math.max(0, Math.round(g.carbs_g + (d - 4 * dp) / 4));
  if (d || dp) g.weightAdj = { kcal: d, proteinUp: dp };
  return g;
}

/* --- TRAIN link --- */
/* bodyweight falling ≥0.25 %/wk during a bulk → stalls read as under-fuelling (not counted toward swaps). Murphy & Koehler 2022: deficits blunt lean-mass gain. */
function bwFuelCtx(date, W) { const r = bwRate(date, W || S.weight); return r && r.pct <= bwRules().fuelDropPct ? r : null; }
function bestE1rm(exId, from, to) {
  const ex = EX[exId]; if (!ex) return null;
  const v = exposures(exId, ex.variants ? 'heavy' : undefined).filter(x => x.date >= from && x.date <= to).map(x => metric(ex, x.top)).filter(m => m > 0);
  return v.length ? Math.max(...v) : null;
}
/* strength per kg of bodyweight + "is the gain turning into strength?" (Garthe 2013: a bigger surplus added fat, not more lean mass) */
function bwStrength(date) {
  date = date || D.today();
  const R = bwRules(), w = R.strengthWeeks * 7, a1 = D.add(date, -(w - 1)), b0 = D.add(a1, -1), a0 = D.add(b0, -(w - 1));
  const bwN = bwNow(null, date), bwP = bwNow(null, b0);
  const lifts = ['bb_bench', 'rdl'].filter(id => EX[id]).map(id => {
    const cur = bestE1rm(id, a1, date), prev = bestE1rm(id, a0, b0);
    return { id, name: EX[id].name, cur, prev, rel: cur && bwN ? cur / bwN : null, chg: cur && prev ? (cur / prev - 1) * 100 : null };
  });
  const bwChg = bwN && bwP ? (bwN / bwP - 1) * 100 : null;
  const withChg = lifts.filter(l => l.chg != null);
  const flat = bwChg != null && bwChg >= R.qualityBwPct && withChg.length > 0 && withChg.every(l => l.chg <= 0);
  return { lifts, bwNow: bwN, bwChg, flat, weeks: R.strengthWeeks };
}

/* --- logging --- */
/* v3.4: the weigh-in lives in Block 0 every day; work days logged before the cut-over keep the old micro id */
function weighItemId(date) { return isLegacyDay(date) && isWork(getDay(date)) ? 'w_weigh' : 'b0_weigh'; }
function bwLog(date, kg, std) {
  const W = S.weight, lg = dayLog(date), id = weighItemId(date);
  if (kg == null) { delete W.log[date]; delete lg.checks[id]; }
  else { W.log[date] = { kg: Math.round(kg * 1000) / 1000, at: iso(), std: std !== false }; lg.checks[id] = lg.checks[id] || iso(); }
  const h = bwCheck(date);
  Store.save(); if (typeof SyncMgr !== 'undefined' && SyncMgr.queueSlim) SyncMgr.queueSlim();
  return h;
}
function parseBw(v) { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); if (isNaN(n)) return null; const kg = BWU.fromD(n); return kg >= BW_MIN_KG && kg <= BW_MAX_KG ? kg : NaN; }

/* --- UI pieces --- */
/* inline field under the weigh-in item (routine card, micro card, guided run) */
function weighField(date, big) {
  const e = S.weight.log[date], v = e ? BWU.toD(e.kg).toFixed(1) : '', t = bwNow(), r = bwRate(date);
  return `<div class="row wrap weighf" style="gap:6px;margin:6px 0 2px;align-items:center${big ? ';justify-content:center' : ''}">
    <input class="inp" style="width:${big ? 120 : 92}px${big ? ';font-size:22px;text-align:center' : ''}" data-in="weighIn" data-d="${date}" inputmode="decimal" enterkeyhint="done" value="${v}" placeholder="0.0" aria-label="morning weight in ${BWU.u()}">
    <span class="dim small">${BWU.u()}</span>
    ${t ? `<span class="mono tiny dim">trend ${BWU.f(t)}${r ? ' · ' + BWU.sgn(r.kgWk, 2) + '/wk' : ''}</span>` : ''}</div>`;
}
function bwChartSVG(win) {
  const tr = bwTrend(), all = bwEntries(), last = all.length ? all[all.length - 1].date : D.today();
  const from = win ? D.add(last, -(win - 1)) : (all[0] ? all[0].date : last);
  const pts = all.filter(e => e.date >= from), tl = tr.filter(e => e.date >= from);
  if (!pts.length) return '<div class="muted small">No weigh-ins yet. Log one tomorrow morning: bathroom first, then the scale.</div>';
  const W = 340, H = 190, L = 40, Rr = 10, T = 14, B = 22, goal = S.weight.goalKg;
  let d0 = from, d1 = last; if (d0 === d1) { d0 = D.add(d0, -3); d1 = D.add(d1, 3); }
  const span = D.diff(d0, d1) || 1, vs = pts.map(p => BWU.toD(p.kg)).concat(tl.map(p => BWU.toD(p.trend)));
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (goal) { const g = BWU.toD(goal); if (g <= hi + (hi - lo + 2) * 0.6 && g >= lo - 2) { hi = Math.max(hi, g); lo = Math.min(lo, g); } }
  if (hi - lo < 2) { lo -= 1; hi += 1; } const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  const x = d => L + (W - L - Rr) * D.diff(d0, d) / span, y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="body weight chart">`;
  [0, .5, 1].forEach(f => { const yy = T + (H - T - B) * f; s += `<line x1="${L}" x2="${W - Rr}" y1="${yy}" y2="${yy}" stroke="#2F343C" stroke-width="1"/><text x="${L - 4}" y="${yy + 3}" fill="#5E646C" font-size="9" font-family="monospace" text-anchor="end">${(hi - (hi - lo) * f).toFixed(1)}</text>`; });
  s += `<text x="${L}" y="${H - 6}" fill="#5E646C" font-size="9" font-family="monospace">${D.short(d0)}</text><text x="${W - Rr}" y="${H - 6}" fill="#5E646C" font-size="9" font-family="monospace" text-anchor="end">${D.short(d1)}</text>`;
  if (goal) { const g = BWU.toD(goal); if (g >= lo && g <= hi) s += `<line x1="${L}" x2="${W - Rr}" y1="${y(g)}" y2="${y(g)}" stroke="#9AA0A8" stroke-dasharray="4 4" stroke-width="1" opacity=".7"/><text x="${W - Rr}" y="${y(g) - 3}" fill="#9AA0A8" font-size="9" font-family="monospace" text-anchor="end">GOAL ${g.toFixed(0)}</text>`; }
  pts.forEach(p => { s += p.std ? `<circle cx="${x(p.date)}" cy="${y(BWU.toD(p.kg))}" r="2.6" fill="#9AA0A8"/>` : `<circle cx="${x(p.date)}" cy="${y(BWU.toD(p.kg))}" r="2.6" fill="none" stroke="#5E646C"/>`; });
  if (tl.length > 1) s += `<polyline fill="none" stroke="#F5B700" stroke-width="2" points="${tl.map(p => x(p.date) + ',' + y(BWU.toD(p.trend))).join(' ')}"/>`;
  return s + '</svg>';
}
/* FUEL header line */
function bwFuelLine() {
  const t = bwNow(); if (!t) return '';
  const r = bwRate(D.today()), st = bwStatus(r), d = bwDelta(), pf = bwProteinFloor(), on = S.weight.adj.on;
  return `<div class="row wrap" style="gap:6px;margin:6px 0 2px;align-items:center"><button class="chip" data-a="tab" data-v="weight" style="min-height:28px">BW ${BWU.f(t)} ${BWU.u()}${r ? ' · ' + BWU.sgn(r.kgWk, 2) + '/wk' : ''}</button><span class="badge ${st.c}">${st.t}</span>${on && d ? `<span class="badge a">${d > 0 ? '+' : '−'}${Math.abs(d)} KCAL · WEIGHT-ADJUSTED</span>` : ''}${on && pf ? `<span class="dim tiny mono">protein ≥ ${pf} g</span>` : ''}${on ? '' : '<span class="dim tiny mono">auto-adjust off</span>'}</div>`;
}
/* TRAIN card */
function bwTrainCard() {
  const t = bwNow(); if (!t) return '';
  const r = bwRate(D.today()), st = bwStatus(r), fc = bwFuelCtx(D.today()), q = bwStrength(D.today());
  let h = `<div class="card" id="bwTrain"><div class="row between"><h2 style="margin:0">BODYWEIGHT × STRENGTH</h2><button class="btn sm ghost" data-a="tab" data-v="weight">WEIGHT ›</button></div>
    <div class="mono small" style="margin:6px 0">${BWU.f(t)} ${BWU.u()} trend${r ? ' · ' + BWU.sgn(r.kgWk, 2) + ' ' + BWU.u() + '/wk (' + sgnPct(r.pct) + ')' : ''} <span class="badge ${st.c}">${st.t}</span></div>`;
  if (fc) h += `<div class="warn">Bodyweight falling ${sgnPct(fc.pct)}/wk. Stalls now read "likely under-fuelled" and don't count toward exercise swaps. Eat the FUEL plan before blaming the program.</div>`;
  q.lifts.forEach(l => { h += `<div class="set-row"><span class="k">${esc(l.name)}<small>${l.cur ? 'best e1RM ' + U.f(l.cur) + ' ' + U.u() + ' (last ' + q.weeks + ' wk)' : 'no sets in the last ' + q.weeks + ' wk'}${l.chg != null ? ' · ' + (l.chg >= 0 ? '+' : '−') + Math.abs(l.chg).toFixed(1) + '% vs the ' + q.weeks + ' wk before' : ''}</small></span><span class="mono">${l.rel ? l.rel.toFixed(2) + '× BW' : '—'}</span></div>`; });
  if (q.bwChg != null) h += `<div class="dim tiny mono" style="margin-top:4px">Bodyweight ${q.bwChg >= 0 ? '+' : '−'}${Math.abs(q.bwChg).toFixed(1)}% over the same ${q.weeks} weeks.</div>`;
  if (q.flat) h += `<div class="warn" style="margin-top:6px">Weight is up ${q.bwChg.toFixed(1)}% but bench and RDL haven't moved in ${q.weeks} weeks. That gain is likely more fat than muscle. Don't add calories; check sleep and effort (RIR) first, and tell the Nutrition chat at the next weekly review.</div>`;
  return h + '</div>';
}
const WEIGHT_WHY = [
  ['When', 'Every morning, right after the bathroom and before any water, coffee or food. Same scale on a hard floor (not carpet), same minimal clothing. This is the protocol clinical trials use, and overnight-fasted, rested weigh-ins have the lowest biological error (Kerr, Slater & Byrne 2017, Br J Nutr).'],
  ['Why it still jumps', 'Each gram of stored glycogen holds at least 3 g of water (Fernández-Elías et al. 2015, Eur J Appl Physiol), so a salty or carb-heavy day, a hard leg day or a short night can move the scale 0.5–1.5 kg with zero fat change. Weight also runs heavier on Sunday/Monday and lighter by Friday (Orsama et al. 2014, Obes Facts; 80 adults, 4,657 weigh-ins). Creatine adds 1–2 lb of water in month 1 (Kreider et al. 2017, ISSN position stand).'],
  ['The trend line', 'The amber line is an exponentially smoothed moving average: trend = yesterday\'s trend + 10% of (today − yesterday\'s trend) (Walker, The Hacker\'s Diet). One odd morning barely moves it. The rate compares this week\'s average with last week\'s. Each 7-day window holds every weekday once, so the weekend bump cancels out, and Iraki et al. 2019 recommend exactly this: weekly averages of daily weigh-ins.'],
  ['Target rate', 'Lean bulk: +0.25–0.5% of bodyweight per week, with a 10–20% calorie surplus (Iraki, Fitschen, Espinar & Helms 2019, Sports, review for natural lifters). Faster gain mostly adds fat: elite athletes on a bigger surplus gained more weight and fat than the slower group (Garthe et al. 2013, Eur J Sport Sci).'],
  ['How FUEL reacts', 'These are your Nutrition chat\'s rules: gain below ~0.15%/wk (≈0.25 lb/wk) → +150 kcal; above ~0.6%/wk (≈1 lb/wk) → −150 kcal. The change goes to carbs, fat stays put. No calls in the first 14 days (glycogen and creatine water), then at most one change every 14 days so you can see its effect. Capped at ±500 kcal; past that the Nutrition chat should re-base the plan. Protein follows your trend weight at 2.0 g/kg (Morton et al. 2018, BJSM: gains plateau ~1.6 g/kg; 2.0 is the plan\'s margin).'],
  ['How TRAIN reacts', 'If bodyweight is falling ≥0.25%/wk, a stalled lift is read as under-fuelling: it doesn\'t count toward exercise swaps. Energy deficits blunt lean-mass gains from lifting (Murphy & Koehler 2022, meta-analysis, effect size −0.57), so you fix food before you change the program. TRAIN also shows bench and RDL e1RM per kg of bodyweight, and warns you when weight climbs but strength doesn\'t.']
];
function renderWeight() {
  const W = S.weight, date = D.today(), t = bwNow(), r = bwRate(date), st = bwStatus(r), wk0 = bwWeekAvg(date, 0), wk1 = bwWeekAvg(date, 1), R = bwRules();
  const e = W.log[date], win = UI.bwWin == null ? 56 : UI.bwWin, a = W.adj, doc = nutDoc();
  let h = `<header class="hdr2"><h1>WEIGHT.</h1><span class="row gap6"><div class="seg"><button class="${BWU.lb() ? 'on' : ''}" data-a="bwUnit" data-v="lb">LB</button><button class="${BWU.lb() ? '' : 'on'}" data-a="bwUnit" data-v="kg">KG</button></div>${backBtn()}</span></header>`;
  h += `<div class="card"><div class="row between"><h2 style="margin:0">TODAY · ${D.label(date)}</h2>${e ? '<span class="badge a">LOGGED ✓</span>' : ''}</div>
    <div class="small muted" style="margin:4px 0">On waking → bathroom → scale → then water. Same scale, hard floor, minimal clothes.</div>
    ${weighField(date, true)}
    ${e ? `<div class="row" style="gap:6px;justify-content:center;margin-top:4px"><button class="chip ${e.std !== false ? 'on' : ''}" data-a="bwStd" data-d="${date}" data-v="1">STANDARD</button><button class="chip ${e.std === false ? 'on' : ''}" data-a="bwStd" data-d="${date}" data-v="0">NOT STANDARD</button></div><div class="dim tiny" style="text-align:center;margin-top:4px">Not standard = weighed later, after food/drink, or in clothes. Shown, but kept out of the trend.</div>` : ''}</div>`;
  h += `<div class="card"><div class="stat">
    <div><div class="v">${BWU.f(t)}</div><div class="k">TREND ${BWU.u().toUpperCase()}</div></div>
    <div><div class="v">${wk0 ? BWU.f(wk0.kg) : '—'}</div><div class="k">7-DAY AVG</div></div>
    <div><div class="v">${wk0 && wk1 ? BWU.sgn(wk0.kg - wk1.kg) : '—'}</div><div class="k">VS LAST WEEK</div></div></div>
    <div class="row between" style="margin-top:10px"><span class="mono small">${r ? 'WEEK VS WEEK ' + BWU.sgn(r.kgWk, 2) + ' ' + BWU.u() + '/wk · ' + sgnPct(r.pct) + ' BW' : 'RATE: needs 4+ standard weigh-ins in each of the last 2 weeks'}</span><span class="badge ${st.c}">${st.t}</span></div>
    <div class="dim tiny mono" style="margin-top:4px">Target ${R.bandLo}–${R.bandHi}% BW/wk${t ? ' = ' + BWU.f(t * R.bandLo / 100, 2) + '–' + BWU.f(t * R.bandHi / 100, 2) + ' ' + BWU.u() + '/wk' : ''}</div>`;
  if (W.goalKg && t) {
    const left = W.goalKg - t, rate = r && r.kgWk > 0 ? r.kgWk : null;
    h += `<div class="dim tiny mono" style="margin-top:4px">${left <= 0 ? 'GOAL REACHED. Ask the Nutrition chat for maintenance calories.' : BWU.f(left) + ' ' + BWU.u() + ' to goal' + (rate ? ' · ~' + Math.ceil(left / rate) + ' wk at this rate (' + D.label(D.add(date, Math.ceil(left / rate * 7))) + ')' : '')}</div>`;
  }
  h += `</div>`;
  h += `<div class="card"><div class="row between"><h2 style="margin:0">CHART</h2><div class="seg">${[[28, '4W'], [56, '8W'], [0, 'ALL']].map(([v, l]) => `<button class="${win === v ? 'on' : ''}" data-a="bwWin" data-v="${v}">${l}</button>`).join('')}</div></div>${bwChartSVG(win)}<div class="dim tiny mono">● weigh-in · ○ not standard · <span class="amber">━ trend</span> · ┄ goal</div></div>`;
  // FUEL link
  h += `<div class="card"><div class="row between"><h2 style="margin:0">FUEL LINK</h2>${sw(a.on, 'bwAuto')}</div>`;
  if (!doc || doc.example) h += `<div class="small muted" style="margin-top:6px">Waiting for the Nutrition chat's plan (hub/nutrition). The weight log keeps running; adjustments start once a real plan exists.</div>`;
  else if (!a.on) h += `<div class="small muted" style="margin-top:6px">Off: FUEL uses the Nutrition chat's targets as written. Your weigh-ins still log and chart.</div>`;
  else {
    const g0 = doc.goals || {}, g = bwGoals(g0), first = bwEntries().filter(x => x.std)[0];
    const next = !first ? null : a.lastAdjAt ? D.add(a.lastAdjAt, R.cooldownDays) : D.add(first.date, R.graceDays);
    h += `<div class="set-row"><span class="k">Calories<small>plan ${g0.calories != null ? g0.calories : '—'}${bwDelta() ? ' · weight ' + (bwDelta() > 0 ? '+' : '−') + Math.abs(bwDelta()) : ''}</small></span><span class="mono">${g.calories != null ? g.calories : '—'}</span></div>
      <div class="set-row"><span class="k">Protein<small>plan ${g0.protein_g != null ? g0.protein_g : '—'} · floor ${R.proteinGkg} g/kg of trend</small></span><span class="mono">${g.protein_g != null ? g.protein_g + ' g' : '—'}</span></div>
      <div class="set-row"><span class="k">Carbs<small>take the change · fat stays ${g0.fat_g != null ? g0.fat_g + ' g' : ''}</small></span><span class="mono">${g.carbs_g != null ? g.carbs_g + ' g' : '—'}</span></div>
      <div class="dim tiny mono" style="margin-top:4px">Off-day base shown; work-day targets move by the same amount.${next ? ' Next check: ' + D.label(next < date ? date : next) + '.' : ' First check 14 days after your first weigh-in.'}${Math.abs(a.deltaKcal) >= R.maxDelta ? ' <span class="amber">At the ±' + R.maxDelta + ' kcal cap: ask the Nutrition chat to re-base the plan.</span>' : ''}</div>`;
    if (a.history.length) h += `<div class="lbl" style="margin-top:8px">CHANGES</div>${a.history.slice(-6).reverse().map(x => `<div class="small" style="margin:3px 0"><span class="mono">${D.label(x.date)}</span> · ${x.change > 0 ? '+' : '−'}${Math.abs(x.change)} → total ${x.delta > 0 ? '+' : ''}${x.delta} kcal<div class="dim tiny">${esc(x.reason)}</div></div>`).join('')}`;
  }
  h += `</div>`;
  h += bwTrainCard().replace('id="bwTrain"', 'id="bwTrainW"').replace(/<button class="btn sm ghost" data-a="tab" data-v="weight">WEIGHT ›<\/button>/, '');
  // goal + log
  h += `<div class="card"><h2>GOAL</h2><div class="set-row"><span class="k">Goal weight (${BWU.u()})<small>Stops calorie increases once the trend reaches it</small></span><input class="inp" style="width:96px" data-in="bwGoal" inputmode="decimal" value="${W.goalKg ? BWU.toD(W.goalKg).toFixed(0) : ''}" placeholder="${BWU.u()}"></div></div>`;
  const rows = bwEntries().slice(-21).reverse(), tmap = {}; bwTrend().forEach(x => { tmap[x.date] = x.trend; });
  h += `<div class="card"><h2>LOG</h2>${rows.length ? rows.map(x => `<div class="set-row"><span class="k">${D.label(x.date)}<small>${x.std ? 'trend ' + BWU.f(tmap[x.date]) : 'not standard · not in trend'}</small></span><span class="row gap6"><input class="inp" style="width:84px" data-in="bwEdit" data-d="${x.date}" inputmode="decimal" value="${BWU.toD(x.kg).toFixed(1)}"><button class="btn sm ghost" data-a="bwDel" data-d="${x.date}" aria-label="delete">${UI.bwDel === x.date ? 'SURE?' : '✕'}</button></span></div>`).join('') : '<div class="muted small">Nothing yet.</div>'}
    <div class="row" style="gap:6px;margin-top:8px"><input class="inp grow" type="date" id="bwPastD" max="${date}"><input class="inp" style="width:84px" id="bwPastV" inputmode="decimal" placeholder="${BWU.u()}"><button class="btn sm" data-a="bwPast">ADD</button></div>
    <div class="dim tiny" style="margin-top:4px">Missed a morning? Add it here only if you weighed the standard way. Never "fix" a day by re-weighing later.</div></div>`;
  h += `<div class="card flat"><button class="blk-h" data-a="exp" data-v="bwwhy"><span class="n">HOW THIS WORKS · SOURCES</span><span class="f">${UI.open.bwwhy ? '−' : '+'}</span></button>${UI.open.bwwhy ? WEIGHT_WHY.map(([k, v]) => `<div style="margin:8px 0"><div class="lbl">${esc(k.toUpperCase())}</div><div class="small">${esc(v)}</div></div>`).join('') : ''}</div>`;
  return h;
}

/* --- actions / inputs --- */
const BODY_ACT = {
  bwUnit(t) { S.settings.bwUnit = t.dataset.v === 'kg' ? 'kg' : 'lb'; Store.save(); render(); },
  bwWin(t) { UI.bwWin = +t.dataset.v; render(); },
  bwAuto() { S.weight.adj.on = !S.weight.adj.on; if (S.weight.adj.on) bwCheck(D.today()); Store.save(); S.nutrition.plans = {}; render(); },
  bwStd(t) { const d = t.dataset.d, e = S.weight.log[d]; if (!e) return; e.std = t.dataset.v === '1'; bwCheck(d); Store.save(); render(); },
  bwDel(t) { const d = t.dataset.d; if (UI.bwDel !== d) { UI.bwDel = d; render(); return; } UI.bwDel = null; bwLog(d, null); render(); toast('DELETED.'); },
  bwPast() { const d = ($('#bwPastD') || {}).value, kg = parseBw(($('#bwPastV') || {}).value);
    if (!isYmd(d || '') || d > D.today()) { toast('PICK A DATE'); return; } if (kg == null || isNaN(kg)) { toast('ENTER A WEIGHT'); return; }
    bwLog(d, kg, true); render(); toast('ADDED.'); }
};
function bwToast(h) { if (h) toast('FUEL: ' + (h.change > 0 ? '+' : '−') + Math.abs(h.change) + ' KCAL (WEIGHT TREND)'); }
const BODY_INPUTS = {
  weighIn(t) { const d = t.dataset.d; if (!isYmd(d || '')) return; const raw = String(t.value).trim();
    if (raw === '') { bwLog(d, null); return; }
    const kg = parseBw(raw); if (kg == null || isNaN(kg)) { toast('WEIGHT? ' + BWU.u().toUpperCase()); return; }
    const prev = S.weight.log[d]; bwToast(bwLog(d, kg, prev ? prev.std !== false : true)); haptic(); toast('WEIGHED IN · ' + BWU.f(kg) + ' ' + BWU.u()); },
  bwEdit(t) { const d = t.dataset.d, kg = parseBw(t.value); if (kg == null || isNaN(kg)) return; const prev = S.weight.log[d]; bwToast(bwLog(d, kg, prev ? prev.std !== false : true)); },
  bwGoal(t) { const v = String(t.value).trim(); if (v === '') { S.weight.goalKg = null; Store.save(); return; } const kg = parseBw(v); if (kg && !isNaN(kg)) { S.weight.goalKg = Math.round(kg * 100) / 100; Store.save(); } }
};
/* summary for the Nutrition chat (progress/nutrition.json → "weight") */
function bwSlim() {
  const W = S.weight, d = D.today(), cut = D.add(d, -41), r = bwRate(d), t = bwNow(), log = {};
  bwEntries().filter(e => e.date >= cut).forEach(e => { log[e.date] = { kg: e.kg, std: e.std }; });
  return { unit: S.settings.bwUnit, trendKg: t == null ? null : Math.round(t * 100) / 100, rateKgWk: r ? Math.round(r.kgWk * 1000) / 1000 : null, ratePctWk: r ? Math.round(r.pct * 100) / 100 : null,
    status: bwStatus(r).k, goalKg: W.goalKg, auto: W.adj.on, deltaKcal: bwDelta(), proteinFloorG: bwProteinFloor(), history: W.adj.history.slice(-10), log };
}
