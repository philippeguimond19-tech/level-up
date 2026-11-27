/* ===== MIND — daily 3-game session (research/08_mind.md; bank = research/08_mind_bank.json embedded as MIND_BANK) ===== */
const MB = MIND_BANK, MG = MB.games;
const MIND_GAMES = ['rat', 'case', 'seq', 'fermi', 'aut', 'scamper'];
const RANKS = [[0, 'Recruit'], [500, 'Investigator'], [1500, 'Detective'], [3500, 'Inspector'], [7000, 'Chief Inspector'], [12000, "World's Greatest Detective"]];
const MBY = {};
MIND_GAMES.forEach(g => MB[g].forEach(x => { MBY[x.id] = Object.assign({ _g: g }, x); }));

function mindRank(xp) {
  let i = 0; RANKS.forEach((r, k) => { if (xp >= r[0]) i = k; });
  const nx = RANKS[i + 1];
  return { idx: i, name: RANKS[i][1], next: nx ? nx[1] : null, nextAt: nx ? nx[0] : null, at: RANKS[i][0] };
}
const mindNorm = s => String(s == null ? '' : s).toLowerCase().trim().replace(/[\s\-]+/g, '').replace(/,/g, '.');
function mindCheck(item, input) { const v = mindNorm(input); return !!v && (item.accept || [item.answer]).some(a => mindNorm(a) === v); }
/* "2.5e6", "2.5M", "2,500,000", "3k", "8.2 billion" → number */
function parseNum(s) {
  if (s == null) return NaN; let t = String(s).trim().toLowerCase().replace(/[\s_$]/g, '');
  if (!t) return NaN;
  const mult = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, t: 1e12, trillion: 1e12 };
  const m = t.match(/^([\d.,]+(?:e[+-]?\d+)?)([a-z]*)$/); if (!m) return NaN;
  let num = m[1];
  if (/,/.test(num)) num = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(num) ? num.replace(/,/g, '') : num.replace(',', '.');
  const v = parseFloat(num); if (isNaN(v)) return NaN;
  if (!m[2]) return v; if (!(m[2] in mult)) return NaN; return v * mult[m[2]];
}
const fmtBig = v => { if (v == null || isNaN(v)) return '—'; const a = Math.abs(v);
  if (a >= 1e12) return +(v / 1e12).toPrecision(3) + 'T'; if (a >= 1e9) return +(v / 1e9).toPrecision(3) + 'B'; if (a >= 1e6) return +(v / 1e6).toPrecision(3) + 'M';
  if (a >= 1e4) return +(v / 1e3).toPrecision(3) + 'k'; return String(+v.toPrecision(4)); };

/* --- scoring (pure) --- */
const MS = {
  rat(det) { return Math.min(100, Math.round(sum(det.map(d => d.correct ? 33.3 * (d.hint ? 0.5 : 1) + (d.sec < 15 ? 5 : 0) : 0)))); },
  case(det) { return Math.round(sum(det.map(d => Math.max(0, ({ solved: 50, partial: 25, missed: 0 }[d.mark] || 0) - 10 * (d.hints || 0))))); },
  seq(det) { return Math.round(sum(det.map(d => d.correct ? Math.min(50, (d.hint ? 30 : 50) + (d.sec < 20 ? 10 : 0)) : 0))); },
  fermi(d) {
    if (!(d.guess > 0) || !(d.answer > 0)) return 0;
    const e = Math.abs(Math.log10(d.guess / d.answer));
    let s = Math.max(0, 100 - 100 * e) - (d.hint ? 10 : 0);
    if (d.low > 0 && d.high > 0 && d.low <= d.answer && d.answer <= d.high && d.high / d.low <= 10) s += 10;
    return Math.max(0, Math.min(100, Math.round(s)));
  },
  aut(d) { const f = d.ideas.length, r = sum(d.ideas.map(i => i.r || 1)); return Math.min(100, Math.round(6 * f + 4 * (r - f))); },
  scamper(d) { const n = d.ideas.length, cr = d.ideas.filter(i => (i.r || 1) >= 2).length; return Math.min(100, 8 * n + 5 * cr + (d.pitch && d.pitch.trim() ? 15 : 0)); }
};
function fermiLabel(e) { return e <= 0.1 ? 'Bullseye' : e <= 0.3 ? 'Sharp' : e <= 1 ? 'Ballpark' : 'Off the map'; }

/* --- rotation --- */
function seededShuffle(arr, seed) { return arr.map(x => ({ x, k: hash01(seed + ':' + (x.id || x)) })).sort((a, b) => a.k - b.k).map(o => o.x); }
function mindPlanFor(n, date, M) {
  M = M || S.mind;
  if (n <= MB.schedule.length) { const sw = M.swap || {}; return clone(MB.schedule[n - 1].games).map(g => Object.assign(g, { items: g.items.map(id => sw[id] || id) })); }
  const cyc = MB.rotation_cycle[(n - 1) % MB.rotation_cycle.length];
  return cyc.map(g => {
    const per = MG[g].per_session, picked = [];
    M.missedQueue.filter(q => q.game === g && D.diff(q.lastSeen, date) >= 14).forEach(q => { if (picked.length < per) picked.push(q.id); });
    seededShuffle(MB[g], 'lvl' + n + g).forEach(x => { if (picked.length >= per || picked.includes(x.id)) return; const sn = M.seen[x.id]; if (sn && D.diff(sn, date) < 30) return; picked.push(x.id); });
    seededShuffle(MB[g], 'fb' + n + g).forEach(x => { if (picked.length < per && !picked.includes(x.id)) picked.push(x.id); });
    return { game: g, items: picked, est_min: ({ rat: 3, case: 5, seq: 3, fermi: 3, aut: 4, scamper: 4 })[g] };
  });
}
/* --- adaptive difficulty (LINK · CASE FILE · SEQUENCE · ESTIMATE only) --- */
const MIND_ADAPT = ['rat', 'case', 'seq', 'fermi'];
const MSCHED = new Set(); MB.schedule.forEach(d => d.games.forEach(g => g.items.forEach(id => MSCHED.add(id))));
const mdiff = id => (MBY[id] && MBY[id].difficulty) || 2;
/* mean score/100 of the last 5 non-boss results of game g; null under 3 results */
function mindAcc(M, g) { const r = M.results.filter(x => x.game === g && !x.boss).slice(-5); return r.length < 3 ? null : sum(r.map(x => x.score)) / r.length / 100; }
/* swap one item per game: acc > 0.85 → lowest-difficulty item out, first unseen d3 in; acc < 0.40 → hardest item out, easiest unseen in (strictly easier only).
   Candidates: the game's items later in the 40-day schedule, then the reserve. A future-schedule pick is an EXCHANGE (pend[target] = displaced),
   committed by mindRecord only when actually played; a reserve pick records nothing. Pure on M. */
function mindAdapt(M, date, games, n) {
  const sw = M.swap || {}, locked = new Set(Object.keys(sw).concat(Object.values(sw))), today = new Set(), pend = {}, adapt = {};
  games.forEach(g => g.items.forEach(id => today.add(id)));
  const out = games.map(g => {
    const acc = MIND_ADAPT.includes(g.game) ? mindAcc(M, g.game) : null; if (acc == null || (acc <= 0.85 && acc >= 0.40)) return g;
    const fut = []; MB.schedule.slice(n).forEach(d => d.games.forEach(x => { if (x.game === g.game) x.items.forEach(id => fut.push(id)); }));
    const cands = fut.concat(MB[g.game].filter(x => !MSCHED.has(x.id)).map(x => x.id)).filter((id, k, a) => a.indexOf(id) === k && !M.seen[id] && !today.has(id) && !locked.has(id));
    const own = g.items.filter(id => !locked.has(id)); if (!own.length || !cands.length) return g;
    let out0 = null, in0 = null;
    if (acc > 0.85) { out0 = own.reduce((a, b) => mdiff(b) < mdiff(a) ? b : a); in0 = cands.find(id => mdiff(id) === 3); if (!in0 || mdiff(out0) >= 3) return g; }
    else { out0 = own.reduce((a, b) => mdiff(b) > mdiff(a) ? b : a); in0 = cands.reduce((a, b) => mdiff(b) < mdiff(a) ? b : a); if (mdiff(in0) >= mdiff(out0)) return g; }
    if (MSCHED.has(in0)) pend[in0] = out0;
    today.add(in0); adapt[g.game] = acc > 0.85 ? 'up' : 'down';
    return Object.assign({}, g, { items: g.items.map(id => id === out0 ? in0 : id) });
  });
  return { games: out, swaps: pend, adapt };
}
function mindToday(date) {
  const M = S.mind; date = date || D.today();
  if (!M.today || M.today.date !== date) {
    // day index only advances on a counted day, so an uncounted day returns the same content (swaps were never committed)
    const a = mindAdapt(M, date, mindPlanFor(M.dayIndex, date, M), M.dayIndex);
    M.today = { date, day: M.dayIndex, games: a.games, swaps: a.swaps, adapt: a.adapt };
  }
  return M.today;
}
/* WEEKEND BOSS (Sundays): one hard CASE FILE + one hard ESTIMATE from the reserve, no hints, XP ×1.5, never counts toward the day */
function mindBoss(date) {
  const M = S.mind; date = date || D.today();
  if (D.dow(date) !== 0) return null;
  if (M.boss && M.boss.date === date) return M.boss.games.length ? M.boss : null;
  const today = new Set(); mindToday(date).games.forEach(g => g.items.forEach(id => today.add(id)));
  const games = [];
  ['case', 'fermi'].forEach(g => {
    const c = MB[g].filter(x => !MSCHED.has(x.id) && x.difficulty === 3 && !today.has(x.id) && !(M.seen[x.id] && D.diff(M.seen[x.id], date) < 30));
    if (c.length) games.push({ game: g, items: [seededShuffle(c, 'boss' + date)[0].id], est_min: 3 });
  });
  M.boss = { date, games };
  return games.length ? M.boss : null;
}
function mindBossDone(date, gi) { return S.mind.results.find(r => r.date === date && r.boss && r.gi === gi) || null; }
function mindResultsFor(date) { return S.mind.results.filter(r => r.date === date); }
function mindGameDone(date, gi) { const t = mindToday(date); return S.mind.results.find(r => r.date === date && r.day === t.day && r.gi === gi) || null; }
function mindDoneCount(date) { const t = mindToday(date); return t.games.filter((g, i) => mindGameDone(date, i)).length; }
function mindEstMin(date) { return sum(mindToday(date).games.map(g => g.est_min || 3)); }
/* day counts at ≥2 of 3 games; streak + freezes (1 per 7-day streak, max 2, auto-used on a missed day) */
function mindCountDay(M, date) {
  if (M.lastDay === date) return false;
  if (!M.lastDay) M.streak = 1;
  else {
    const gap = D.diff(M.lastDay, date) - 1;
    if (gap <= 0) M.streak += 1;
    else if (gap <= M.freezes) { M.freezes -= gap; for (let i = 1; i <= gap; i++) M.frozenDays.push(D.add(M.lastDay, i)); M.streak += 1; }
    else M.streak = 1;
  }
  if (M.streak % 7 === 0) M.freezes = Math.min(2, M.freezes + 1);
  M.bestStreak = Math.max(M.bestStreak || 0, M.streak);
  M.lastDay = date; M.dayIndex += 1;
  return true;
}
function mindStreakNow(M, date) {
  M = M || S.mind; date = date || D.today();
  if (!M.lastDay) return 0;
  const gap = D.diff(M.lastDay, date) - 1;
  return gap <= 0 ? M.streak : gap <= M.freezes ? M.streak : 0;
}
function mindCasesClosed() { return S.mind.results.filter(r => r.game === 'case').reduce((a, r) => a + (r.detail || []).filter(d => d.mark === 'solved').length, 0) + (S.mind.sleepOn || []).filter(x => x.mark === 'solved').length; }
function mindStats() {
  const fr = S.mind.results.filter(r => r.game === 'fermi' && r.detail && r.detail.logErr != null);
  const errs = fr.map(r => r.detail.logErr).sort((a, b) => a - b);
  const med = errs.length ? (errs.length % 2 ? errs[(errs.length - 1) / 2] : (errs[errs.length / 2 - 1] + errs[errs.length / 2]) / 2) : null;
  const ranged = fr.filter(r => r.detail.low > 0 && r.detail.high > 0);
  return { fermiN: fr.length, fermiMedErr: med, fermiInRange: ranged.length ? Math.round(100 * ranged.filter(r => r.detail.inRange).length / ranged.length) : null };
}
/* record a finished game (pure on M) */
function mindRecord(M, date, day, gi, game, items, detail, startedAt, opts) {
  opts = opts || {};
  const score = MS[game](detail);
  const hints = Array.isArray(detail) ? sum(detail.map(d => +(d.hints || 0) + (d.hint ? 1 : 0))) : (detail.hint ? 1 : 0);
  const res = { date, day, gi, game, items, score, timeSec: Math.round((now() - Date.parse(startedAt || iso())) / 1000), hints, detail, startedAt: startedAt || iso(), completedAt: iso() };
  if (opts.boss) res.boss = true;
  M.results.push(res); M.xp += opts.boss ? Math.round(score * 1.5) : score;
  const t = M.today && M.today.date === date ? M.today : null;
  if (!M.swap) M.swap = {};
  if (t && t.swaps && !opts.boss) items.forEach(id => { if (t.swaps[id]) M.swap[id] = t.swaps[id]; });   // exchange committed only for items actually played
  items.forEach(id => { M.seen[id] = date; M.missedQueue = M.missedQueue.filter(q => q.id !== id); });
  const miss = id => M.missedQueue.push({ id, game, lastSeen: date });
  if (game === 'rat' || game === 'seq') detail.forEach(d => { if (!d.correct) miss(d.id); });
  if (game === 'case') detail.forEach(d => { if (d.mark === 'missed' && !d.sleep) miss(d.id); });
  if (game === 'fermi' && score < 50) miss(items[0]);
  if (game === 'aut') { M.pb.autFluency = Math.max(M.pb.autFluency || 0, detail.ideas.length); M.pb.autRare = Math.max(M.pb.autRare || 0, detail.ideas.filter(i => i.r === 3).length); }
  if (game === 'fermi' && detail.logErr != null) M.pb.fermiBestErr = Math.min(M.pb.fermiBestErr == null ? 99 : M.pb.fermiBestErr, detail.logErr);
  if (opts.boss) return { res, counted: false };
  const doneN = t ? t.games.filter((g, i) => M.results.some(r => r.date === date && r.day === day && r.gi === i)).length : 0;
  let counted = false; if (doneN >= 2) counted = mindCountDay(M, date);
  return { res, counted };
}

/* --- UI: MIND tab --- */
const GLBL = g => MG[g].name;
function mindHeader() {
  const M = S.mind, rk = mindRank(M.xp), st = mindStreakNow();
  return `<header class="hdr2"><h1>MIND.</h1><span class="badge a">${esc(rk.name.toUpperCase())}</span></header>
  <div class="stat"><div><div class="v">${st}</div><div class="k">STREAK${M.freezes ? ' · ❄' + M.freezes : ''}</div></div><div><div class="v">${M.xp}</div><div class="k">XP${rk.nextAt ? ' · ' + (rk.nextAt - M.xp) + ' TO NEXT' : ''}</div></div><div><div class="v">${mindCasesClosed()}</div><div class="k">CASES CLOSED</div></div></div>`;
}
function renderMind() {
  const M = S.mind, date = D.today(), t = mindToday(date);
  if (M.cur && M.cur.date === date) return mindGameScreen();
  let h = mindHeader();
  const dn = mindDoneCount(date), all = dn === t.games.length;
  h += `<div class="card"><div class="row between"><h2 style="margin:0">CASE LOG · DAY ${t.day}</h2><span class="mono small muted">~${mindEstMin(date)} MIN</span></div>
    <div class="small muted" style="margin:4px 0 8px">${dn >= 2 ? (all ? 'Case closed. All three done.' : 'Day counted. One more if you want it.') : 'Two of three to count the day.'}</div>`;
  t.games.forEach((g, i) => {
    const r = mindGameDone(date, i);
    const ad = t.adapt && t.adapt[g.game];
    h += `<div class="ev ${r ? '' : 'tap'}" ${r ? '' : `data-a="mindStart" data-v="${i}"`} style="cursor:${r ? 'default' : 'pointer'}"><span class="mono dim" style="flex:0 0 22px">${p2(i + 1)}</span><div class="grow"><div class="tt">${GLBL(g.game)}${ad ? ` <span class="badge ${ad === 'up' ? 'a' : ''}">${ad === 'up' ? 'UP' : 'DOWN'}</span>` : ''}</div><div class="sub">${esc(MG[g.game].subtitle)} · ~${g.est_min} min</div></div>${r ? `<span class="badge a">${r.score}</span>` : '<span class="amber disp" style="font-size:18px">▶</span>'}</div>`;
  });
  const nextI = t.games.findIndex((g, i) => !mindGameDone(date, i));
  if (nextI >= 0) h += `<button class="btn primary big" style="margin-top:8px" data-a="mindStart" data-v="${nextI}">${dn ? 'CONTINUE' : 'OPEN THE FILE'}</button>`;
  h += `</div>`;
  h += mindBossCard(date);
  // sleep-on-it
  const so = (M.sleepOn || []).filter(x => !x.mark);
  if (so.length) h += `<div class="card"><h2>SLEEPING ON IT</h2>${so.map(x => `<div class="small" style="margin:4px 0">${esc(MBY[x.id].title)} <span class="dim mono">· reopens on TODAY this evening</span></div>`).join('')}</div>`;
  // stats
  const ms = mindStats();
  h += `<div class="card"><h2>RECORD</h2><table class="t"><tr><th>STAT</th><th>VALUE</th></tr>
    <tr><td>Best streak</td><td>${M.bestStreak || 0}</td></tr>
    <tr><td>Cold cases in queue</td><td>${M.missedQueue.length}</td></tr>
    <tr><td>ARSENAL best · ideas / rare</td><td>${M.pb.autFluency || 0} / ${M.pb.autRare || 0}</td></tr>
    <tr><td>ESTIMATE median log-error</td><td>${ms.fermiMedErr == null ? '—' : ms.fermiMedErr.toFixed(2)}</td></tr>
    <tr><td>90% ranges that held</td><td>${ms.fermiInRange == null ? '—' : ms.fermiInRange + '% (target ~90)'}</td></tr></table>
    <div class="dim small" style="margin-top:6px">Ranks: ${RANKS.map(r => r[1]).join(' → ')}</div></div>`;
  // dossier
  h += `<div class="card"><div class="row between"><h2 style="margin:0">DOSSIER</h2><span class="mono small muted">${M.dossier.length} IDEAS</span></div>
    ${M.dossier.length ? M.dossier.slice().reverse().map((d, k) => `<div class="lnk"><div class="grow"><b>${esc(d.idea)}</b>${d.pitch ? `<div class="small muted">${esc(d.pitch)}</div>` : ''}<div class="mono tiny dim">${D.short(d.date)} · ${esc((MBY[d.promptId] || {}).title || '')}</div></div><button class="btn sm ghost" data-a="mindDossierDel" data-v="${M.dossier.length - 1 - k}">✕</button></div>`).join('') : '<div class="small muted" style="margin-top:6px">BOARDROOM ★ ideas land here. Reuse them for coursework.</div>'}</div>`;
  h += `<div class="card flat"><div class="small muted">You're training specific thinking moves: find the hidden link, question the assumption, break a number into parts, generate many options then rare ones, borrow structures from other domains. A skill, not an IQ upgrade. Best before a study block — not at bedtime.</div></div>`;
  return h;
}
function mindBossCard(date) {
  const b = mindBoss(date); if (!b) return '';
  return `<div class="card" id="mindBoss"><div class="row between"><h2 style="margin:0">WEEKEND BOSS · BONUS · XP ×1.5</h2><span class="mono small muted">${b.games.filter((g, i) => mindBossDone(date, 100 + i)).length}/${b.games.length}</span></div>
    <div class="small muted" style="margin:4px 0 8px">Hard files from the reserve. No hints. Doesn't count toward the day.</div>
    ${b.games.map((g, i) => { const r = mindBossDone(date, 100 + i); return `<div class="ev ${r ? '' : 'tap'}" ${r ? '' : `data-a="mindStart" data-v="${100 + i}"`} style="cursor:${r ? 'default' : 'pointer'}"><span class="mono dim" style="flex:0 0 22px">B${i + 1}</span><div class="grow"><div class="tt">${GLBL(g.game)}</div><div class="sub">${esc(MG[g.game].subtitle)} · hard · no hints</div></div>${r ? `<span class="badge a">${Math.round(r.score * 1.5)} XP</span>` : '<span class="amber disp" style="font-size:18px">▶</span>'}</div>`; }).join('')}</div>`;
}
function mindItem() { const c = S.mind.cur; return MBY[c.items[c.idx]]; }
function timerHtml(c, total) {
  if (!c.endsAt) return '';
  return `<span class="mono amber" style="font:700 22px var(--f-mono)" data-tick="mind">${fmtClock((c.endsAt - now()) / 1000)}</span>`;
}
function draft(k) { const c = S.mind.cur; return esc((c && c.draft && c.draft[k]) || ''); }
function mindGameScreen() {
  const c = S.mind.cur, g = c.game, it = mindItem(), n = c.items.length;
  let h = `<div class="trainbar"><span class="tt">${c.boss ? 'BOSS · ' : ''}${GLBL(g)}${n > 1 ? ' · ' + (c.idx + 1) + '/' + n : ''}</span>${timerHtml(c)}<button class="btn sm ghost" data-a="mindQuit">✕</button></div>`;
  h += `<div class="lbl" style="margin:12px 0 4px">${esc(MG[g].subtitle.toUpperCase())}</div>`;
  if (g === 'rat') {
    h += `<div class="card"><div style="font:400 34px/1.15 var(--f-disp);letter-spacing:.08em;text-align:center;margin:8px 0">${it.cues.map(esc).join(' · ')}</div>`;
    if (c.phase === 'ask') {
      h += `${c.hint ? `<div class="mono amber" style="text-align:center">Starts with “${esc(it.answer[0].toUpperCase())}”</div>` : ''}
      <input class="inp" id="mindAns" data-draft="ans" value="${draft('ans')}" placeholder="the link" autocomplete="off" autocapitalize="off" enterkeyhint="go" style="width:100%;margin-top:10px;font:600 20px var(--f-mono);text-align:center">
      <div class="row" style="margin-top:10px">${c.boss ? '' : `<button class="btn grow" data-a="mindHint" ${c.hint ? 'disabled style="opacity:.5"' : ''}>HINT</button>`}<button class="btn grow" data-a="mindPass">PASS</button><button class="btn primary grow" data-a="mindSubmit">LINK</button></div>`;
    } else {
      const d = c.detail[c.idx];
      h += `<div class="claimed" style="justify-content:center">${d.correct ? 'LINKED.' : d.timeout ? 'TIME.' : 'MISSED.'} ${esc(it.answer.toUpperCase())}</div><div class="mono small muted" style="text-align:center;margin-top:8px">${it.links.map(esc).join(' · ')}</div>
      ${d.correct ? `<div class="row" style="margin-top:10px;justify-content:center"><span class="lbl">DID IT POP OR DID YOU GRIND IT?</span></div><div class="row" style="justify-content:center;margin-top:4px"><button class="chip ${d.insight === true ? 'on' : ''}" data-a="mindInsight" data-v="1">POPPED</button><button class="chip ${d.insight === false ? 'on' : ''}" data-a="mindInsight" data-v="0">GROUND IT</button></div>` : ''}
      <button class="btn primary big" style="margin-top:12px" data-a="mindNext">${c.idx < n - 1 ? 'NEXT ›' : 'FINISH'}</button>`;
    }
    return h + '</div>';
  }
  if (g === 'seq') {
    h += `<div class="card"><div style="font:700 26px/1.3 var(--f-mono);text-align:center;margin:10px 0;word-break:break-word">${esc(it.prompt)}</div>`;
    if (c.phase === 'ask') {
      if (c.hint) h += `<div class="mono amber small" style="text-align:center">${esc(seqHint(it))}</div>`;
      if (it.choices) h += `<div class="row wrap" style="margin-top:10px;gap:8px">${it.choices.map(ch => `<button class="btn grow" data-a="mindChoice" data-v="${esc(ch)}">${esc(ch.toUpperCase())}</button>`).join('')}</div>`;
      else h += `<input class="inp" id="mindAns" data-draft="ans" value="${draft('ans')}" placeholder="next term" autocomplete="off" autocapitalize="off" enterkeyhint="go" style="width:100%;margin-top:10px;font:600 20px var(--f-mono);text-align:center">`;
      h += `<div class="row" style="margin-top:10px">${c.boss ? '' : `<button class="btn grow" data-a="mindHint" ${c.hint ? 'disabled style="opacity:.5"' : ''}>HINT</button>`}<button class="btn grow" data-a="mindPass">PASS</button>${it.choices ? '' : '<button class="btn primary grow" data-a="mindSubmit">ANSWER</button>'}</div>`;
    } else {
      const d = c.detail[c.idx];
      h += `<div class="claimed" style="justify-content:center">${d.correct ? 'CORRECT.' : d.timeout ? 'TIME.' : 'MISSED.'} ${esc(String(it.answer).toUpperCase())}</div><div class="small muted" style="text-align:center;margin-top:8px">${esc(it.explanation)}</div>
      <button class="btn primary big" style="margin-top:12px" data-a="mindNext">${c.idx < n - 1 ? 'NEXT ›' : 'FINISH'}</button>`;
    }
    return h + '</div>';
  }
  if (g === 'case') {
    const d = c.detail[c.idx] || {};
    const over = c.endsAt && now() > c.endsAt;
    h += `<div class="card"><div class="lbl">CASE #${esc(it.id.replace('case', ''))} — ${esc(it.title.toUpperCase())}</div><div style="margin:8px 0;font-size:16px">${esc(it.prompt)}</div>
      ${(d.hints || 0) >= 1 ? `<div class="small amber" style="margin:4px 0">HINT 1 · ${esc(it.hints[0])}</div>` : ''}${(d.hints || 0) >= 2 ? `<div class="small amber" style="margin:4px 0">HINT 2 · ${esc(it.hints[1])}</div>` : ''}`;
    if (c.phase === 'ask') {
      h += `<div class="field"><span class="lbl">YOUR THEORY (REQUIRED)${over ? ' · <span class="red">OVERTIME</span>' : ''}</span><input class="inp" id="mindTheory" data-draft="theory" value="${draft('theory')}" placeholder="one line" autocomplete="off"></div>
      <div class="row wrap" style="gap:6px">${c.boss ? '' : `<button class="btn grow" data-a="mindCaseHint" ${(d.hints || 0) >= 2 ? 'disabled style="opacity:.5"' : ''}>HINT ${(d.hints || 0) + 1 > 2 ? '—' : (d.hints || 0) + 1} · −10</button>`}<button class="btn primary grow" data-a="mindReveal">REVEAL</button></div>
      ${c.boss ? '' : '<button class="link" data-a="mindSleep">Sleep on it — reopen tonight (counts as missed now)</button>'}`;
    } else if (c.phase === 'reveal') {
      h += `<div class="cues" style="margin:8px 0"><div class="lbl">YOUR THEORY</div><div>${esc(d.theory)}</div><div class="why"><b>SOLUTION</b>${esc(it.solution)}</div></div>
      <div class="lbl">DID YOUR THEORY MATCH?</div><div class="row" style="margin-top:6px;gap:6px"><button class="btn primary grow" data-a="mindMark" data-v="solved">SOLVED</button><button class="btn grow" data-a="mindMark" data-v="partial">PARTIAL</button><button class="btn grow" data-a="mindMark" data-v="missed">MISSED</button></div>`;
    } else {
      h += `<div class="claimed">${d.sleep ? 'FILED. REOPENS TONIGHT.' : d.mark === 'missed' ? 'COLD CASE. REOPENS IN 14 DAYS.' : 'CASE CLOSED.'}</div><button class="btn primary big" style="margin-top:12px" data-a="mindNext">${c.idx < n - 1 ? 'NEXT CASE ›' : 'FINISH'}</button>`;
    }
    return h + '</div>';
  }
  if (g === 'fermi') {
    const d = c.detail;
    h += `<div class="card"><div style="font:400 26px/1.15 var(--f-disp);letter-spacing:.05em;margin:6px 0">${esc(it.question)}</div><div class="mono small muted">unit: ${esc(it.unit)}</div>`;
    if (c.phase === 'ask') {
      h += `${c.boss ? '' : d.hint ? `<div class="small amber" style="margin:6px 0">DECOMPOSE · ${esc(it.decompose_hint)}</div>` : `<button class="link" data-a="mindHint">Show decomposition hint (−10)</button>`}
      <div class="field"><span class="lbl">BEST GUESS</span><input class="inp" id="fG" data-draft="g" value="${draft('g')}" inputmode="text" placeholder="e.g. 2.5M, 3k, 2.5e6" autocomplete="off"></div>
      <div class="row"><div class="field grow"><span class="lbl">LOW (90%)</span><input class="inp" id="fL" data-draft="l" value="${draft('l')}" autocomplete="off"></div><div class="field grow"><span class="lbl">HIGH (90%)</span><input class="inp" id="fH" data-draft="h" value="${draft('h')}" autocomplete="off"></div></div>
      <button class="btn primary big" data-a="mindFermi">COMMIT</button>`;
    } else {
      h += `<div class="stat" style="margin-top:8px"><div><div class="v">${fmtBig(it.answer)}</div><div class="k">REFERENCE${it.approximate ? ' · APPROX' : ''}</div></div><div><div class="v">${fmtBig(d.guess)}</div><div class="k">YOU</div></div></div>
      <div class="claimed" style="margin-top:10px">${esc(fermiLabel(d.logErr).toUpperCase())} · ${MS.fermi(Object.assign({ answer: it.answer }, d))}</div>
      <div class="small muted" style="margin-top:8px">Range ${fmtBig(d.low)}–${fmtBig(d.high)} ${d.inRange ? '<span class="amber">held</span>' : 'missed'}${d.low > 0 && d.high / d.low > 10 ? ' (too wide for the bonus)' : ''} · ×${Math.pow(10, d.logErr).toFixed(1)} off</div>
      <div class="dim small" style="margin-top:4px">${esc(it.source)}</div><button class="btn primary big" style="margin-top:12px" data-a="mindFinish">FINISH</button>`;
    }
    return h + '</div>';
  }
  if (g === 'aut') {
    const d = c.detail;
    h += `<div class="card"><div class="lbl">OBJECT</div><div style="font:400 40px/1 var(--f-disp);letter-spacing:.08em;margin:4px 0 8px">${esc(it.object.toUpperCase())}</div>`;
    if (c.phase === 'ask') {
      h += `<div class="small muted">As many uses as you can. Keep going past the obvious ones.</div>
      <div class="row" style="margin-top:8px"><input class="inp grow" id="mindIdea" placeholder="idea, then Enter" autocomplete="off" enterkeyhint="enter"><button class="btn" data-a="mindAddIdea">ADD</button></div>
      <div class="row wrap" style="gap:6px;margin-top:8px">${d.ideas.map(i => `<span class="term">${esc(i.t)}</span>`).join('')}</div>
      <div class="row between" style="margin-top:10px"><span class="mono small muted">${d.ideas.length} IDEAS</span><button class="btn sm" data-a="mindStopTimer">DONE EARLY</button></div>`;
    } else h += rateList(d) + `<div class="cues" style="margin:10px 0 0"><div class="lbl">RARE EXAMPLES</div><ul>${it.rare_examples.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="claimed" style="margin-top:10px">SCORE ${MS.aut(d)}</div><button class="btn primary big" style="margin-top:10px" data-a="mindFinish">FINISH</button>`;
    return h + '</div>';
  }
  // scamper / BOARDROOM
  const d = c.detail, lenses = it.mode === 'scamper' ? (it.lenses || []).slice(0, 3) : [];
  h += `<div class="card"><div class="lbl">${esc(it.mode.toUpperCase())}</div><div style="font:400 26px/1.1 var(--f-disp);letter-spacing:.06em;margin:4px 0">${esc(it.title)}</div><div class="small" style="margin-bottom:8px">${esc(it.prompt)}</div>`;
  if (c.phase === 'ask') {
    const groups = lenses.length ? lenses : [''];
    groups.forEach(L => {
      h += `${L ? `<div class="cues" style="margin:8px 0 4px"><b class="amber mono">${L}</b> ${esc(MB.scamper_lenses[L])}</div>` : ''}
      <div class="row"><input class="inp grow" id="mindIdea${L}" data-lens="${L}" placeholder="idea, then Enter" autocomplete="off"><button class="btn" data-a="mindAddIdea" data-v="${L}">ADD</button></div>
      <div class="row wrap" style="gap:6px;margin:6px 0">${d.ideas.filter(i => (i.lens || '') === L).map(i => `<span class="term">${esc(i.t)}</span>`).join('')}</div>`;
    });
    h += `<div class="row between" style="margin-top:10px"><span class="mono small muted">${d.ideas.length} IDEAS</span><button class="btn sm" data-a="mindStopTimer">DONE</button></div>`;
  } else {
    h += rateList(d, true) + `<div class="field"><span class="lbl">ONE-LINE PITCH · “FOR ___ WHO ___, WE ___”</span><input class="inp" id="mindPitch" data-draft="pitch" value="${draft('pitch')}" autocomplete="off"></div>
      <div class="cues" style="margin:10px 0 0"><div class="lbl">EXAMPLE IDEAS</div><ul>${it.example_ideas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <button class="btn primary big" style="margin-top:10px" data-a="mindFinish">FINISH · SAVE ★ TO DOSSIER</button>`;
  }
  return h + '</div>';
}
function rateList(d, star) {
  if (!d.ideas.length) return '<div class="muted small">No ideas logged.</div>';
  return `<div class="lbl" style="margin-top:6px">RATE EACH · OBVIOUS / CLEVER / RARE${star ? ' · ★ ONE BEST' : ''}</div>` + d.ideas.map((i, k) => `<div class="row" style="min-height:44px;border-top:1px solid rgba(47,52,60,.6)">
    ${star ? `<button class="btn sm ghost" data-a="mindStar" data-v="${k}" style="min-width:40px;padding:0;color:${d.best === k ? 'var(--accent)' : 'var(--text-3)'}">★</button>` : ''}
    <span class="grow small">${esc(i.t)}</span>${[1, 2, 3].map(r => `<button class="chip ${(i.r || 1) === r ? 'on' : ''}" data-a="mindRate" data-e="${k}" data-v="${r}">${['OBV', 'CLEVER', 'RARE'][r - 1]}</button>`).join('')}</div>`).join('');
}
function seqHint(it) {
  const tag = { number: 'Look at the gaps between terms', letter: 'Letters → alphabet positions (A=1)', shape: 'Count sides / follow the rotation' }[it.kind] || 'Look for the rule';
  let diff = '';
  if (it.kind === 'number') { const n = it.prompt.split(',').map(x => parseFloat(x)).filter(x => !isNaN(x)); if (n.length >= 2) diff = ' · first gap ' + (n[1] - n[0]); }
  return tag + diff + ' · ' + String(it.explanation).split(/[.,;:]/)[0];
}
function mindStartGame(gi) {
  const date = D.today(), t = mindToday(date), boss = gi >= 100, g = boss ? (mindBoss(date) || { games: [] }).games[gi - 100] : t.games[gi];
  if (!g) return;
  const c = { date, day: t.day, gi, game: g.game, items: g.items.slice(), idx: 0, phase: 'ask', startedAt: iso(), itemAt: now(), draft: {}, hint: false, boss };
  c.detail = (g.game === 'fermi') ? { hint: false } : (g.game === 'aut' || g.game === 'scamper') ? { ideas: [], best: null, pitch: '' } : [];
  const secs = MG[g.game].sec_per_item; c.endsAt = g.game === 'fermi' ? null : now() + secs * 1000;
  S.mind.cur = c;
}
function mindItemNext() {
  const c = S.mind.cur; c.idx++; c.phase = 'ask'; c.hint = false; c.draft = {}; c.itemAt = now();
  c.endsAt = now() + MG[c.game].sec_per_item * 1000;
}
function mindAnswer(val, pass, timeout) {
  const c = S.mind.cur, it = mindItem();
  c.detail[c.idx] = { id: it.id, answer: pass || timeout ? '' : val, correct: !pass && !timeout && mindCheck(it, val), sec: Math.round((now() - c.itemAt) / 1000), hint: !!c.hint, timeout: !!timeout, pass: !!pass };
  c.phase = 'done'; c.endsAt = null;
}
function mindFinishGame() {
  const c = S.mind.cur; if (!c) return null;
  const det = c.detail;
  const out = mindRecord(S.mind, c.date, c.day, c.gi, c.game, c.items, det, c.startedAt, { boss: c.boss });
  if (c.game === 'scamper' && !c.boss) {
    const best = c.detail.best != null ? c.detail.ideas[c.detail.best] : null;
    if (best || (c.detail.pitch || '').trim()) S.mind.dossier.push({ date: c.date, promptId: c.items[0], idea: best ? best.t : (c.detail.ideas[0] || {}).t || '', pitch: (c.detail.pitch || '').trim() });
  }
  S.mind.cur = null;
  return out;
}
/* Today: "sleep on it" cases reopen in the evening (≥18:00) */
function sleepOnDue(date) { return (S.mind.sleepOn || []).filter(x => !x.mark && x.date <= date && (x.date < date || D.nowMin() >= 18 * 60)); }
function sleepOnCard(x) {
  const it = MBY[x.id], k = 'so:' + x.id;
  return `<div class="card"><div class="row between"><h2 style="margin:0">CASE REOPENED</h2><span class="badge a">SLEPT ON IT</span></div><div class="lbl" style="margin-top:6px">${esc(it.title.toUpperCase())}</div><div class="small" style="margin:6px 0">${esc(it.prompt)}</div>
  ${UI.open[k] ? `<div class="cues" style="margin:6px 0"><div class="why"><b>SOLUTION</b>${esc(it.solution)}</div></div><div class="row" style="gap:6px"><button class="btn grow primary" data-a="soMark" data-id="${x.id}" data-v="solved">SOLVED</button><button class="btn grow" data-a="soMark" data-id="${x.id}" data-v="partial">PARTIAL</button><button class="btn grow" data-a="soMark" data-id="${x.id}" data-v="missed">MISSED</button></div>`
    : `<button class="btn big" data-a="exp" data-v="${k}">GOT A THEORY? REVEAL</button>`}</div>`;
}
function mindTodayCard(date) {
  const t = mindToday(date), dn = mindDoneCount(date), st = mindStreakNow();
  return `<div class="card" data-a="tab" data-v="mind" style="cursor:pointer"><div class="row between"><h2 style="margin:0">MIND · ${mindEstMin(date)} MIN</h2>${dn >= 2 ? '<span class="badge a">COUNTED ✓</span>' : `<span class="mono small muted">${dn}/3</span>`}</div>
    <div class="mono small muted">DAY ${t.day} · ${t.games.map(g => GLBL(g.game)).join(' · ')}</div>${(() => { const b = mindBoss(date); return b ? `<div class="mono small amber" style="margin-top:4px">WEEKEND BOSS · BONUS · XP ×1.5 · ${b.games.filter((g, i) => mindBossDone(date, 100 + i)).length}/${b.games.length}</div>` : ''; })()}
    <div class="row between" style="margin-top:8px"><span class="dim small">🔥 ${st} · cases closed ${mindCasesClosed()} · before the first study block</span><span class="amber disp" style="font-size:18px;white-space:nowrap">OPEN ›</span></div></div>`;
}
const MIND_ACT = {
  mindStart(t) { mindStartGame(+t.dataset.v); UI.tab = 'mind'; Store.save(); render(); window.scrollTo(0, 0); },
  mindQuit() { S.mind.cur = null; Store.save(); render(); },
  mindHint() { const c = S.mind.cur; if (c.boss) return; if (c.game === 'fermi') c.detail.hint = true; else c.hint = true; render(); },
  mindSubmit() { const v = ($('#mindAns') || {}).value || ''; if (!v.trim()) { toast('TYPE AN ANSWER'); return; } mindAnswer(v); haptic(); Store.save(); render(); },
  mindChoice(t) { mindAnswer(t.dataset.v); haptic(); Store.save(); render(); },
  mindPass() { mindAnswer('', true); Store.save(); render(); },
  mindInsight(t) { const c = S.mind.cur; c.detail[c.idx].insight = t.dataset.v === '1'; render(); },
  mindNext() { const c = S.mind.cur; if (c.idx < c.items.length - 1) { mindItemNext(); Store.save(); render(); return; } MIND_ACT.mindFinish(); },
  mindFinish() { const c = S.mind.cur; const out = mindFinishGame(); Store.save(); render(); window.scrollTo(0, 0); if (out) toast(out.res.boss ? 'BOSS · ' + GLBL(out.res.game) + ' · +' + Math.round(out.res.score * 1.5) + ' XP' : GLBL(out.res.game) + ' · ' + out.res.score + (out.counted ? ' · DAY COUNTED' : '')); },
  mindCaseHint() { const c = S.mind.cur; if (c.boss) return; const d = c.detail[c.idx] = c.detail[c.idx] || { id: mindItem().id, hints: 0 }; d.hints = Math.min(2, (d.hints || 0) + 1); render(); },
  mindReveal() { const c = S.mind.cur, v = (($('#mindTheory') || {}).value || '').trim(); if (!v) { toast('WRITE YOUR THEORY FIRST'); return; }
    const d = c.detail[c.idx] = c.detail[c.idx] || { id: mindItem().id, hints: 0 }; d.id = mindItem().id; d.theory = v; c.phase = 'reveal'; c.endsAt = null; Store.save(); render(); },
  mindMark(t) { const c = S.mind.cur, d = c.detail[c.idx]; d.mark = t.dataset.v; c.phase = 'done'; Store.save(); render(); },
  mindSleep() { const c = S.mind.cur, it = mindItem(); const d = c.detail[c.idx] = c.detail[c.idx] || { hints: 0 };
    Object.assign(d, { id: it.id, theory: (($('#mindTheory') || {}).value || '').trim(), mark: 'missed', sleep: true }); S.mind.sleepOn.push({ id: it.id, date: c.date });
    c.phase = 'done'; c.endsAt = null; Store.save(); render(); },
  mindFermi() {
    const c = S.mind.cur, it = mindItem(), g = parseNum($('#fG').value), l = parseNum($('#fL').value), hh = parseNum($('#fH').value);
    if (!(g > 0)) { toast('BEST GUESS: A POSITIVE NUMBER'); return; }
    Object.assign(c.detail, { id: it.id, guess: g, low: l > 0 ? l : null, high: hh > 0 ? hh : null, answer: it.answer, logErr: Math.abs(Math.log10(g / it.answer)) });
    c.detail.inRange = !!(c.detail.low && c.detail.high && c.detail.low <= it.answer && it.answer <= c.detail.high);
    c.phase = 'done'; Store.save(); render();
  },
  mindAddIdea(t) {
    const L = t.dataset.v || '', inp = $('#mindIdea' + L); const v = (inp && inp.value || '').trim(); if (!v) return;
    const d = S.mind.cur.detail; if (!d.ideas.some(i => mindNorm(i.t) === mindNorm(v))) d.ideas.push({ t: v, r: 1, lens: L || undefined });
    UI.refocus = '#mindIdea' + L; render();
  },
  mindStopTimer() { const c = S.mind.cur; c.phase = 'rate'; c.endsAt = null; Store.save(); render(); },
  mindRate(t) { S.mind.cur.detail.ideas[+t.dataset.e].r = +t.dataset.v; render(); },
  mindStar(t) { const d = S.mind.cur.detail, k = +t.dataset.v; d.best = d.best === k ? null : k; render(); },
  mindDossierDel(t) { S.mind.dossier.splice(+t.dataset.v, 1); Store.save(); render(); },
  soMark(t) { const x = S.mind.sleepOn.find(y => y.id === t.dataset.id && !y.mark); if (!x) return; x.mark = t.dataset.v; x.markedAt = iso();
    if (x.mark === 'missed') S.mind.missedQueue.push({ id: x.id, game: 'case', lastSeen: D.today() }); else S.mind.xp += x.mark === 'solved' ? 25 : 12;
    Store.save(); render(); toast(x.mark === 'missed' ? 'COLD CASE. REOPENS IN 14 DAYS.' : 'CASE CLOSED.'); }
};
/* timers (called from tick) */
function mindTick() {
  const c = S.mind && S.mind.cur; if (!c || !c.endsAt) return;
  const left = (c.endsAt - now()) / 1000, el = document.querySelector('[data-tick="mind"]');
  if (el) { el.textContent = left >= 0 ? fmtClock(left) : '+' + fmtClock(-left); el.classList.toggle('red', left < 0); }
  if (left <= 0 && c.phase === 'ask') {
    if (c.game === 'rat' || c.game === 'seq') { mindAnswer('', false, true); Sound.beep(1); Store.save(); if (UI.tab === 'mind') render(); }
    else if (c.game === 'aut' || c.game === 'scamper') { c.phase = 'rate'; c.endsAt = null; Sound.beep(3); Store.save(); if (UI.tab === 'mind') render(); }
  }
}
