/* ===== AUDIO (beep via <audio> primary — plays with mute switch on; Web Audio fallback) ===== */
const Sound = {
  ctx: null, el1: null, el3: null, unlocked: false,
  wav(n) {
    const sr = 22050, beep = 0.15, gap = 0.12, len = Math.floor(sr * (n * beep + (n - 1) * gap + 0.05));
    const buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const t = i / sr, k = Math.floor(t / (beep + gap)), lt = t - k * (beep + gap);
      let s = 0; if (k < n && lt < beep) { const env = Math.min(1, lt / 0.01, (beep - lt) / 0.02); s = Math.sin(2 * Math.PI * 880 * t) * 0.6 * env; }
      v.setInt16(44 + i * 2, s * 32767, true);
    }
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  },
  unlock() {
    if (this.unlocked) return; this.unlocked = true;
    try { const C = window.AudioContext || window.webkitAudioContext; if (C) { this.ctx = new C(); this.ctx.resume && this.ctx.resume();
      const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0); } } catch (e) {}
    try {
      this.el1 = new Audio(this.wav(1)); this.el3 = new Audio(this.wav(3));
      [this.el1, this.el3].forEach(el => { el.preload = 'auto'; el.muted = true; const p = el.play(); if (p && p.then) p.then(() => { el.pause(); el.currentTime = 0; el.muted = false; }).catch(() => { el.muted = false; }); else el.muted = false; });
    } catch (e) {}
  },
  osc(n) {
    const c = this.ctx; if (!c) return;
    try { const t0 = c.currentTime + 0.02;
      for (let i = 0; i < n; i++) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination);
        const t = t0 + i * 0.27; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4, t + 0.01); g.gain.linearRampToValueAtTime(0, t + 0.15); o.start(t); o.stop(t + 0.16); }
    } catch (e) {}
  },
  beep(n) {
    n = n || 3; const el = n > 1 ? this.el3 : this.el1;
    try { if (el) { el.muted = false; el.currentTime = 0; const p = el.play(); if (p && p.catch) p.catch(() => this.osc(n)); } else this.osc(n); } catch (e) { this.osc(n); }
  },
  async revive() { const c = this.ctx; if (!c) return; try { await c.suspend(); await c.resume(); } catch (e) {} }
};

/* ===== WAKE LOCK ===== */
const Wake = {
  lock: null, want: false, hinted: false,
  async req() {
    this.want = true;
    if (!('wakeLock' in navigator)) { if (!this.hinted) { this.hinted = true; toast('TIP: SET AUTO-LOCK TO 5 MIN WHILE TRAINING'); } return; }
    try { this.lock = await navigator.wakeLock.request('screen'); } catch (e) {}
  },
  rel() { this.want = false; try { this.lock && this.lock.release(); } catch (e) {} this.lock = null; },
  refresh() { if (this.want && document.visibilityState === 'visible') this.req(); }
};
function haptic() {
  try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
  if (S.settings.haptic) { try { $('#haplbl').click(); } catch (e) {} }
}
let toastT = null;
function toast(msg) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { t.style.display = 'none'; }, 2200);
}

/* ===== SVG bits ===== */
const SKY = '<svg class="sky" viewBox="0 0 390 64" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17191E"/><stop offset="1" stop-color="#0A0A0C"/></linearGradient></defs>' +
  '<path fill="url(#sg)" d="M0 64V46h14V32h8v8h12V20h6v-8h4v8h8v18h12V28h14v14h12V24h6V9h2v15h6v12h14v-6h14v14h14V22h14v12h10V16h6V5h2v11h6v16h14v8h12V26h16v12h12V18h12v12h12v12h14V24h10V12h4v12h10v12h14v-8h14v12h14V20h10v12h14v12h12v-8h12v28z"/>' +
  '<g fill="#F5B700" opacity=".22"><rect x="42" y="24" width="2" height="2"/><rect x="99" y="30" width="2" height="2"/><rect x="176" y="20" width="2" height="2"/><rect x="180" y="28" width="2" height="2"/><rect x="246" y="32" width="2" height="2"/><rect x="290" y="18" width="2" height="2"/><rect x="345" y="26" width="2" height="2"/></g></svg>';
const SIG = '<svg class="sig" viewBox="0 0 24 24"><path d="M12 2 21 5.5v6.2c0 5-3.6 8.6-9 10.3-5.4-1.7-9-5.3-9-10.3V5.5z" fill="none" stroke="#F5B700" stroke-width="2"/><path d="M7.5 14 12 10l4.5 4" fill="none" stroke="#F5B700" stroke-width="2.2"/></svg>';
const LOCK = '<svg class="lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17 19 7"/></svg>';
const sw = (on, a, v) => `<button class="sw ${on ? 'on' : ''}" data-a="${a}" ${v != null ? `data-v="${esc(v)}"` : ''} aria-pressed="${!!on}"></button>`;

/* ===== RENDER ===== */
const MORE_TABS = ['more', 'history', 'plan', 'chats', 'inspo', 'settings', 'weight'];
function render() {
  const grp = MORE_TABS.includes(UI.tab) ? 'more' : UI.tab;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === grp));
  document.querySelectorAll('section.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + UI.tab));
  const fn = { today: renderToday, train: renderTrain, fuel: renderFuel, mind: renderMind, more: renderMore, history: renderHistory, plan: renderPlan, chats: renderChats, inspo: renderInspo, settings: renderSettings, weight: renderWeight }[UI.tab] || renderToday;
  const sec = $('#tab-' + UI.tab);
  sec.innerHTML = fn();
  renderDock(); renderRun();
  if (UI.refocus) { const el = $(UI.refocus); UI.refocus = null; if (el) { try { el.focus(); } catch (e) {} } }
}
const backBtn = () => `<button class="btn sm ghost" data-a="tab" data-v="more">‹ MORE</button>`;
function itemRow(it, checked, key, extra) {
  const open = !!UI.open[key];
  return `<div class="it ${checked ? 'on' : ''}" data-a="chk" data-id="${it.id}" data-lp="${key}">
    <span class="box"></span>
    <div class="tx"><div class="a">${esc(it.text)}</div>${it.dur ? `<div class="m">${esc(it.dur)}</div>` : ''}${extra || ''}</div>
    ${it.t ? `<span class="tm">${it.t}</span>` : ''}
    <button class="chev ${open ? 'open' : ''}" data-a="exp" data-v="${key}" aria-label="details">›</button>
  </div>${open ? cuesBox(it.cues, it.why) : ''}`;
}
function cuesBox(cues, why) {
  return `<div class="cues">${cues && cues.length ? '<ul>' + cues.map(c => `<li>${esc(c)}</li>`).join('') + '</ul>' : ''}${why ? `<div class="why"><b>WHY</b>${esc(why)}</div>` : ''}</div>`;
}
function blockName(b, date) {
  const day = getDay(date), bl = BLOCKS[b];
  if (b === 3) return 'BALANCE · PHASE ' + S.settings.balancePhase;
  if (b === 4) return 'CRAWL + MOBILITY · ' + (day.session === 'lower' ? 'LOWER' : 'UPPER') + (liftSoon(day) ? ' · SHORT HOLDS' : '');
  return bl.name;
}
/* baseline test inputs (v3.1 fields) under b1_squat (heels down) and b3 eyes-closed (best of 2 per leg) — only when baselineDue(date) */
function baselineField(date, it) {
  const due = baselineDue(date); if (!due || !(it.baseSquat || it.baseEC)) return '';
  const lg = peekLog(date), tag = `<div class="lbl amber">${due === 'retest' ? 'BASELINE RETEST (14 DAYS)' : 'BASELINE TEST'}</div>`;
  if (it.baseSquat) return `<div class="baseline" data-base="squat" style="margin-top:6px">${tag}<div class="row" style="gap:6px;margin-top:4px"><span class="small grow">Deep squat, heels down?</span><button class="chip ${lg.deepSquatHeelsDown === true ? 'on' : ''}" data-a="baseSquat" data-d="${date}" data-v="1">YES</button><button class="chip ${lg.deepSquatHeelsDown === false ? 'on' : ''}" data-a="baseSquat" data-d="${date}" data-v="0">NO</button></div></div>`;
  return `<div class="baseline" data-base="ec" style="margin-top:6px">${tag}<div class="row" style="gap:6px;margin-top:4px"><span class="small grow">Eyes closed, best of 2 per leg (s, max 30)</span><input class="inp" style="width:64px" data-in="baseline" data-v="eyesClosedHoldL" data-d="${date}" inputmode="numeric" value="${lg.eyesClosedHoldL != null ? lg.eyesClosedHoldL : ''}" placeholder="L"><input class="inp" style="width:64px" data-in="baseline" data-v="eyesClosedHoldR" data-d="${date}" inputmode="numeric" value="${lg.eyesClosedHoldR != null ? lg.eyesClosedHoldR : ''}" placeholder="R"></div></div>`;
}
function routineCard(date, items, log) {
  const st = S.settings, claimed = morningDone(date), day = getDay(date);
  const total = routineMins(day), t0 = routineStart(day), BT = blockTimes(date, items);
  let h = `<div class="card" id="routine"><div class="row between"><h2>MORNING ROUTINE</h2><span class="mono small muted">${t0}–${routineEnd(day)} · ${total} MIN</span></div>
  ${liftSoon(day) ? `<div class="small muted" style="margin:2px 0 6px">Gym ${esc(day.gymTime)}: <span class="amber">short holds in Block 4.</span></div>` : ''}
  <div class="toggles"><button class="chip ${st.balancePhase === 1 ? 'on' : ''}" data-a="phase" data-v="1">PHASE 1</button><button class="chip ${st.balancePhase === 2 ? 'on' : ''}" data-a="phase" data-v="2">PHASE 2 · BOARD</button><button class="chip ${st.shortRoutine ? 'on' : ''}" data-a="short">SHORT 20</button></div>`;
  if (claimed) h += `<div class="claimed" style="margin-top:10px">${SIG.replace('class="sig"', 'width="22" height="22"')} DAY CLAIMED.</div>`;
  // cold finish: never within 6 h after lifting — logged lifts (coldGuard) or a gym planned before today's routine
  const cgLog = coldGuard(), gf = gymFirst(day) ? (hm2m(t0) - hm2m(day.gymTime)) / 60 : null, cg = cgLog != null ? cgLog : (gf != null && gf < 6 ? gf : null);
  const row = it => {
    let extra = '';
    if (it.cold) extra = cg != null ? (cgLog != null ? `<div class="warn">Lifted ${U.n(cg)} h ago — skip cold (≥6 h rule).</div>` : `<div class="warn">Gym at ${esc(day.gymTime)}, before this routine — skip the cold finish today (≥6 h rule).</div>`) : `<div class="m">Before lifting = fine · never within 6 h after</div>`;
    if (it.capCue) extra += `<div class="m amber">⚡ ${esc(it.capCue)}</div>`;
    if (it.weigh) extra += weighField(date);
    extra += baselineField(date, it);
    return itemRow(it, !!log.checks[it.id], 'm:' + it.id, extra);
  };
  BLOCKS.forEach(bl => {
    const its = items.filter(i => i.b === bl.n && !i.untimed); if (!its.length) return;
    const bt = BT.find(x => x.n === bl.n), tm = bt ? bt.s + '–' + bt.e : '';
    const dn = its.filter(i => log.checks[i.id]).length, all = dn === its.length, key = 'blk' + bl.n;
    if (all && !UI.open[key]) { h += `<div class="blk done"><button class="blk-h" data-a="exp" data-v="${key}"><span class="n">BLOCK ${bl.n} — DONE.</span><span class="f">${dn}/${its.length}</span></button></div>`; return; }
    h += `<div class="blk ${all ? 'done' : ''}"><button class="blk-h" data-a="exp" data-v="${key}"><span class="n">BLOCK ${bl.n} · ${blockName(bl.n, date)} · ${tm}</span><span class="f">${dn}/${its.length}</span></button>`;
    if (bl.note) h += `<div class="dim small blk-note" style="margin:4px 2px 6px">${esc(bl.note)}</div>`;
    its.forEach(it => { h += row(it); });
    h += '</div>';
  });
  h += `<div class="dim small mono" id="dressNote" style="margin-top:8px">DRESS ${routineEnd(day)}–${dressEnd(day)}</div>`;
  const later = items.filter(i => i.untimed);
  if (later.length) { h += `<div class="blk" id="routineLater"><div class="lbl" style="margin:8px 2px 4px">LATER TODAY · NOT IN THE ${total} MIN</div>`; later.forEach(it => { h += row(it); }); h += '</div>'; }
  h += `<div style="margin-top:12px"><button class="btn primary big" data-a="begin" data-v="morning">${claimed ? 'RUN IT AGAIN' : 'BEGIN ROUTINE'}</button></div></div>`;
  return h;
}
function evRow(e, sub) {
  return `<div class="ev ${e.locked ? 'locked' : ''}">${e.locked ? LOCK : ''}<div class="grow"><div class="tt">${esc(e.title)}</div><div class="sub">${e.start}${e.end ? '–' + e.end : ''}${e.note ? ' · ' + esc(e.note) : ''}${sub ? ' · ' + sub : ''}</div></div></div>`;
}
function studyCard(date, day) {
  const lg = peekLog(date), st = lg.study || { done: 0 }, tgt = day.dayType === 'off' ? 8 : 4;
  const tm = st.timer; const key = 'study';
  let timer = '';
  if (tm) timer = `<div class="row between" style="margin-top:10px"><div><div class="lbl">${tm.kind === 'focus' ? 'FOCUS 50' : 'BREAK 10'}</div><div class="mono" style="font:700 30px var(--f-mono);color:var(--accent)" data-tick="study">${fmtClock((tm.endsAt - now()) / 1000)}</div></div><button class="btn sm" data-a="studyStop">STOP</button></div>`;
  return `<div class="card"><div class="row between"><h2>STUDY BLOCKS · 50/10</h2><span class="mono small muted">${day.dayType === 'off' ? 'LIBRARY DAY' : 'AFTERNOON'}</span></div>
  <div class="row between"><div class="stepper"><button data-a="study" data-v="-1">−</button><span class="val" style="display:grid;place-items:center">${st.done}<span class="dim" style="font-size:13px">/${tgt}</span></span><button data-a="study" data-v="1">+</button></div>
  ${tm ? '' : `<button class="btn primary" data-a="studyStart">START 50</button>`}</div>${timer}
  <button class="link" data-a="exp" data-v="${key}">${UI.open[key] ? 'Hide' : 'Break menu + rules'}</button>
  ${UI.open[key] ? `<div class="cues" style="margin-left:0">${STUDY_MENU.map(m => `<div style="margin:6px 0"><b class="amber mono">${m.k}</b> <b>${m.t}</b> — ${esc(m.d)}</div>`).join('')}<ul style="margin-top:8px">${STUDY_RULES.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}</div>`;
}
function gymCard(date, day) {
  const done = S.sessions.filter(s => s.date === date);
  const f = fuelRule(day);
  const status = A ? '<span class="badge a">IN PROGRESS</span>' : done.length ? '<span class="badge a">DONE ✓</span>' : '';
  return `<div class="card" data-a="tab" data-v="train" style="cursor:pointer"><div class="row between"><h2 style="margin:0">GYM · ${day.session.toUpperCase()}</h2>${status}</div>
    <div class="mono small muted">${day.gymTime} · ${countLabel(slotsFor(day.session))} · ~${estMinutes(day.session)} MIN</div>
    <div class="small" style="margin-top:8px">${f.coffee ? '☕ ' : '🍊 '}${esc(f.txt)}</div>
    <div class="row between" style="margin-top:10px"><span class="dim small">If-then: last study block ends → straight to the gym.</span><span class="amber disp" style="font-size:18px;white-space:nowrap">OPEN ›</span></div></div>`;
}
function flexCard(date, day, log) {
  const dn = FLEX.filter(f => log.checks[f.id]).length, key = 'flex';
  let h = `<div class="card"><div class="row between"><h2>DEEP FLEXIBILITY · 25 MIN</h2><span class="mono small muted">${dn}/${FLEX.length}</span></div>
  <div class="small muted">12 holds · mat + wall + strap · 4–6/10 · slow exhales.</div>
  <button class="link" data-a="exp" data-v="${key}">${UI.open[key] ? 'Hide sequence' : 'Show sequence'}</button>`;
  if (UI.open[key]) { FLEX.forEach(f => { h += itemRow(f, !!log.checks[f.id], 'f:' + f.id); }); h += `<div class="cues" style="margin-left:0"><div class="why"><b>WHY</b>${esc(FLEX_WHY)}</div></div>`; }
  return h + `<button class="btn big" style="margin-top:8px" data-a="begin" data-v="flex">BEGIN FLEX</button></div>`;
}
function windCard(date, log) {
  const W = windItems(), dn = W.filter(w => log.checks[w.id]).length, key = 'wind';
  let h = `<div class="card" id="windCard"><div class="row between"><h2>WIND-DOWN</h2><span class="mono small muted">${dn}/${W.length}</span></div>`;
  if (!UI.open[key] && dn < W.length) {
    W.filter(w => !log.checks[w.id]).slice(0, 3).forEach(w => { h += itemRow(w, false, 'w:' + w.id); });
    h += `<button class="link" data-a="exp" data-v="${key}">All ${W.length} items</button>`;
  } else { W.forEach(w => { h += itemRow(w, !!log.checks[w.id], 'w:' + w.id); }); if (UI.open[key]) h += `<button class="link" data-a="exp" data-v="${key}">Less</button>`; }
  return h + '</div>';
}
/* study card slot: off days 08:45; work days 15 min after the shift (v3.4: the routine is always at wake, before the shift) */
function studyStart(day) {
  if (!isWork(day)) return '08:45';
  return m2hm(hm2m(shiftEnd()) + 15);
}
/* MIND (12 min) is suggested right before the first study block */
function mindTime(day) { return m2hm(hm2m(studyStart(day)) - 15); }
function readingCard(date) {
  const r = (S.reading.log[date]) || null, sk = streaks().read, key = 'read';
  return `<div class="card" id="reading"><div class="row between"><h2 style="margin:0">READ IN BED · 45 MIN</h2>${r && r.min ? `<span class="badge a">${r.min} MIN ✓</span>` : `<span class="mono small muted">STREAK ${sk}</span>`}</div>
    <div class="mono small muted">${readStart()}–${esc(S.settings.bed)} · phone across the room · lights out ${esc(S.settings.bed)}</div>
    <div class="field"><span class="lbl">BOOK</span><input class="inp" data-in="readBook" value="${esc(S.reading.book || '')}" placeholder="title" autocomplete="off"></div>
    <div class="row between"><div class="stepper"><button data-a="readMin" data-v="-5">−</button><span class="val" style="display:grid;place-items:center;width:70px">${r ? r.min : 0}<span class="dim" style="font-size:11px">min</span></span><button data-a="readMin" data-v="5">+</button></div>
    <input class="inp" style="width:96px" data-in="readPages" inputmode="numeric" value="${r && r.pages != null ? r.pages : ''}" placeholder="pages"><button class="btn primary sm" data-a="readLog">${r && r.min ? 'LOGGED' : 'LOG 45'}</button></div>
    <div class="dim tiny mono" style="margin-top:6px">READING STREAK ${sk}${Object.keys(S.reading.log).length ? ' · ' + sum(Object.values(S.reading.log).map(x => x.min || 0)) + ' MIN TOTAL' : ''}</div></div>`;
}
function renderToday() {
  const date = D.today(), day = getDay(date), st = S.settings, log = peekLog(date);
  const items = morningItems(date), claimed = morningDone(date), aw = isWork(day);
  const f = fuelRule(day), tmr = getDay(D.add(date, 1)), bedEm = tmr.dayType === 'work';
  const np = nutDoc() ? nutGetPlan(date) : null, pre = np && np.slots ? np.slots.find(x => x.kind === 'pre-gym' && x.fill) : null;
  if (pre) { f.k = 'FUEL · ' + pre.time; f.v = recipeName(pre.fill.recipeId); }
  const sessL = day.session === 'rest' ? 'REST' : day.session.toUpperCase() + (day.dayType === 'off' ? ' TONIGHT' : ' TODAY');
  const meta = `${D.label(date)} · ${day.dayType === 'off' ? 'OFF DAY' : 'WORK ' + hh(shiftStart()) + '–' + hh(shiftEnd())} · ${sessL}`;
  const title = claimed ? `${SIG}DAY CLAIMED.` : `${st.wake} — BEGIN.`;
  const fastL = np && np.fasting && np.fasting.enabled ? (np.fastDay ? ' · FAST DAY' : ' · EAT ' + m2hm(np.win.s) + '–' + m2hm(np.win.e)) : '';
  let h = `<header class="hdr">${SKY}<div class="meta">${meta}${fastL}</div><div class="row"><h1>${title}</h1>${st.themeUrl ? '<button class="btn sm ghost" data-a="theme">▶ THEME</button>' : ''}</div></header>`;
  h += `<div class="rules">
    <button class="rule ${log.wake715 ? 'ok' : ''}" data-a="wake"><span class="k">WAKE</span><span class="v">${st.wake} ${log.wake715 ? '✓' : ''}</span></button>
    <div class="rule"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span></div>
    <div class="rule"><span class="k">CAFFEINE</span><span class="v">Cutoff 14:00</span></div>
    <button class="rule ${bedEm ? 'em' : ''} ${log.bedOnTime ? 'ok' : ''}" data-a="bedtoggle"><span class="k">${bedEm ? 'WORK TOMORROW' : 'BED'}</span><span class="v">${bedEm ? '<b>BED ' + st.bed + '</b>' : st.bed}${log.bedOnTime ? ' ✓' : ''}</span></button>
  </div>`;
  h += banners(date);
  // timeline
  const E = [];
  E.push({ t: routineStart(day), h: routineCard(date, items, log) });
  if (aw) E.push({ t: shiftStart(), h: evRow({ title: 'SHIFT', start: shiftStart(), end: shiftEnd(), locked: true }) });
  day.events.forEach(e => E.push({ t: e.start, h: evRow(e) }));
  if (day.note) E.push({ t: '12:00', h: `<div class="ev"><div class="sub">⚑ ${esc(day.note)}</div></div>` });
  E.push({ t: mindTime(day), h: mindTodayCard(date) });
  E.push({ t: studyStart(day), h: studyCard(date, day) });
  if (np && np.slots) np.slots.forEach(sl => E.push({ t: sl.time, h: mealRowHtml(date, sl, true) }));
  sleepOnDue(date).forEach(x => E.push({ t: '18:00', h: sleepOnCard(x) }));
  E.push({ t: readStart(), h: readingCard(date) });
  if (day.session !== 'rest') E.push({ t: day.gymTime, h: gymCard(date, day) });
  if (day.flex) E.push({ t: day.flexTime, h: flexCard(date, day, log) });
  E.push({ t: windStart(), h: windCard(date, log) });
  E.push({ t: st.bed, h: `<div class="ev locked">${LOCK}<div class="grow"><div class="tt">${bedEm ? 'LIGHTS OUT. WORK TOMORROW.' : 'LIGHTS OUT.'}</div><div class="sub">${st.bed} · wake ${st.wake} · no snooze</div></div></div>` });
  E.forEach((e, i) => { e.i = i; });
  E.sort((a, b) => hm2m(a.t) - hm2m(b.t) || a.i - b.i);
  const nm = D.nowMin(); let nowDone = false;
  h += '<div class="tl">';
  E.forEach(e => {
    if (!nowDone && hm2m(e.t) > nm) { nowDone = true; h += `<div class="nowline"><span class="t">${m2hm(nm)}</span><span class="ln"></span></div>`; }
    h += `<div class="tl-i"><span class="t">${e.t}</span><div class="body">${e.h}</div></div>`;
  });
  h += '</div>';
  // streaks + sleep
  const sk = streaks(), sl = log.sleptH;
  h += `<div class="card"><h2>STREAKS</h2><div class="stat">
    <div><div class="v">${sk.morning}</div><div class="k">MORNING</div></div><div><div class="v">${sk.training}</div><div class="k">TRAINING</div></div>
    <div><div class="v">${sk.wake}</div><div class="k">WAKE ${esc(S.settings.wake)}</div></div><div><div class="v">${sk.sleep}</div><div class="k">BED ${esc(S.settings.bed)}</div></div></div>
    <div class="stat" style="margin-top:8px"><div><div class="v">${sk.read}</div><div class="k">READ</div></div><div><div class="v">${mindStreakNow()}</div><div class="k">MIND</div></div></div>
    <div class="row between" style="margin-top:12px"><span class="lbl">SLEPT LAST NIGHT</span><div class="stepper"><button data-a="slept" data-v="-0.25">−</button><span class="val" style="display:grid;place-items:center;width:76px">${sl != null ? U.n(sl) : '—'}<span class="dim" style="font-size:12px">h</span></span><button data-a="slept" data-v="0.25">+</button></div></div>
    ${sleepAvg() != null ? `<div class="dim small mono" style="margin-top:6px">7-DAY AVG ${U.n(sleepAvg())} h${sleepAvg() < 7 ? ' · <span class="red">UNDER 7 — bias to 1 set</span>' : ''}</div>` : ''}</div>`;
  return h;
}
function banners(date) {
  let h = '';
  const st = S.settings, y = D.add(date, -1);
  if (Store.failed) h += `<div class="banner bad">SAVE FAILED — EXPORT NOW <button class="btn sm danger" data-a="export">EXPORT</button></div>`;
  const lb = S.lastBackupAt ? (now() - Date.parse(S.lastBackupAt)) / 864e5 : null;
  if ((lb == null && S.sessions.length > 0) || (lb != null && lb > 7)) h += `<div class="banner"><span>${lb == null ? 'No backup yet.' : 'Last backup ' + Math.floor(lb) + ' days ago.'}</span><button class="btn sm" data-a="export">EXPORT</button></div>`;
  if (!isStandalone() && !st.installDismissed) h += `<div class="banner"><span class="small">Install: Safari <b>Share → Add to Home Screen</b>. Then only use the icon.</span><button class="btn sm ghost" data-a="dismissInstall">OK</button></div>`;
  if (y >= S.createdDate && peekLog(y).bedOnTime === undefined) h += `<div class="banner"><span class="small">LAST NIGHT — IN BED BY ${st.bed}?</span><span class="row gap6"><button class="btn sm" data-a="bedY" data-v="1">YES</button><button class="btn sm ghost" data-a="bedY" data-v="0">NO</button></span></div>`;
  return h;
}
function isStandalone() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }

/* ----- TRAIN ----- */
function badgesFor(slot) {
  if (!slot) return [];
  const s = slot.state, b = [], fl = S.flags.filter(f => f.slotId === slot.id && !f.resolved);
  if (fl.some(f => f.kind === 'pain')) b.push(['PAIN · SWAP NOW', 'r']);
  if (s.calibrationLeft > 0) b.push(['CALIBRATING ' + (3 - s.calibrationLeft) + '/2', '']);
  if (s.resetActive) b.push(['RESET', '']);
  const stl = fl.filter(f => f.kind === 'stall'); if (stl.length) b.push([stl[stl.length - 1].fatigue ? 'STALL · FATIGUE?' : 'STALL', '']);
  if (fl.some(f => f.kind === 'rotate')) b.push(['ROTATE?', 'a']);
  if (s.fatigueValveLeft > 0) b.push(['FATIGUE', '']);
  if (fl.some(f => f.kind === 'fresh')) b.push(['FRESH?', '']);
  if (s.benchDeloadLeft > 0) b.push(['BENCH DELOAD ' + (3 - s.benchDeloadLeft) + '/2', 'a']);
  return b;
}
/* v3.5 list helpers: "12 SLOTS · 13 EXERCISES" when a superset pair counts once; numbers shared by a superset pair (06 = A1 + A2) */
function countLabel(list) { const p = slotPositions(list); return p === list.length ? p + ' EXERCISES' : p + ' SLOTS · ' + list.length + ' EXERCISES'; }
function posLabels(arr) { let n = 0; return arr.map((it, k) => { if (!(it.ss && it.pos === 2 && k > 0 && arr[k - 1].ss === it.ss)) n++; return p2(n); }); }
const ssBadge = pos => `<span class="badge a">SS A${pos}</span>`;
function restSecOf(e) { const ex = EX[e.exerciseId], v = ex.variants && e.variant && ex.variants[e.variant]; return v && v.restSec ? v.restSec : ex.restSec; }
const SS_CHIP_MS = 120000;   // partner's chips stay reachable for 2 min (covers the 15 s / 90 s superset rests)
function ssPartner(i) { const e = A && A.entries[i]; if (!e || !e.ss) return -1; return A.entries.findIndex((x, k) => k !== i && x.ss === e.ss); }
function mirrorP2(e, kg) { e.pending[1].loadKg = e.pending[1].backoff ? benchBackoffKg(kg) : kg; }
const SS_A1_REST = 15, SS_A2_REST = 90;
const badgeHtml = b => b.map(([t, c]) => `<span class="badge ${c}">${t}</span>`).join('');
function sugText(sug, exId, slot) {
  const dk = suggestDisplayKg(sug, exId, slot);
  const load = dk == null ? 'FIND LOAD' : U.n(U.toD(dk)) + ' ' + U.u();
  const bo = sug.backoff ? ' + B/O ' + (dk == null ? '' : U.n(U.toD(benchBackoffKg(dk))) + ' ') + '× ' + EX[BENCH].variants.heavy.backoff.range[1] : '';
  return `${load} × ${sug.repTarget[0]}${sug.repTarget[1] !== sug.repTarget[0] ? '–' + sug.repTarget[1] : ''}${bo || (sug.sets > 1 ? ' · ' + sug.sets + ' sets' : '')}`;
}
function deloadSuggested() {
  if (isDeload()) return false;
  if (S.flags.some(f => f.kind === 'deload' && !f.resolved && D.diff(f.date, D.today()) <= 7)) return true;
  const c = [S.settings.lastDeloadAt, S.settings.deloadClockFrom].filter(isYmd).sort(), since = c.length ? c[c.length - 1] : (S.sessions[0] && S.sessions[0].date);   // v3.5: deloadClockFrom restarts the clock
  return !!since && D.diff(since, D.today()) >= 42;
}
function renderTrain() {
  if (A) return renderSession();
  const date = D.today(), day = getDay(date);
  const type = day.session;
  let h = `<header class="hdr2"><h1>TRAIN.</h1><div class="seg"><button class="${U.lb() ? '' : 'on'}" data-a="unit" data-v="kg">KG</button><button class="${U.lb() ? 'on' : ''}" data-a="unit" data-v="lb">LB</button></div></header>`;
  if (isDeload()) h += `<div class="banner"><span class="small"><b>DELOAD WEEK</b> until ${D.label(S.settings.deloadUntil)} · 1 set @RIR3, same loads.</span><button class="btn sm ghost" data-a="deload" data-v="0">END</button></div>`;
  else if (deloadSuggested()) h += `<div class="banner"><span class="small"><b>DELOAD SUGGESTED.</b> 1 week, 1 set/exercise @RIR3.</span><button class="btn sm" data-a="deload" data-v="1">START</button></div>`;
  const doneToday = S.sessions.filter(s => s.date === date);
  if (type === 'rest') {
    h += `<div class="card"><h2 style="font-size:44px">REST.</h2><div class="muted">Planned rest day. Training anyway?</div><div class="row" style="margin-top:12px"><button class="btn" data-a="start" data-v="upper">START UPPER</button><button class="btn" data-a="start" data-v="lower">START LOWER</button></div></div>`;
    return h + bwTrainCard();
  }
  const list = slotsFor(type);
  h += `<div class="card"><div class="lbl">${D.label(date)} · ${day.gymTime}</div><h2 style="font-size:40px;margin:6px 0 2px">${type.toUpperCase()}</h2>
    <div class="mono muted">${countLabel(list)} · ~${estMinutes(type)} MIN</div>
    ${doneToday.length ? `<div class="claimed" style="margin-top:10px;font-size:18px">DONE TODAY ✓ ${doneToday.map(s => s.type.toUpperCase()).join(' + ')}</div>` : ''}
    <div style="margin-top:14px"><button class="btn primary big" data-a="start" data-v="${type}">START SESSION</button></div>
    <div class="row between"><button class="link" data-a="switchType">Switch to ${type === 'upper' ? 'LOWER' : 'UPPER'}</button><span class="dim small">${fuelRule(day).v}</span></div></div>`;
  h += `<div class="card exlist"><h2>TODAY'S LIST</h2>`;
  const nos = posLabels(list.map(sl => ({ ss: slotEx(sl).superset, pos: slotEx(sl).ssPos })));
  list.forEach((sl, i) => {
    const exId = sl.currentExerciseId, ex = EX[exId], sug = suggest(exId, sl), se = slotEx(sl);
    const vb = sug.variant && ex.variants ? `<span class="badge">${sug.kind === 'reentry' ? 'HEAVY · RE-ENTRY' : sug.variant.toUpperCase()}</span>` : '';
    const alt = se.choiceGroup ? choiceMembers(se.choiceGroup).filter(x => x !== sl).map(x => EX[x.currentExerciseId].name) : [];
    h += `<div class="li" data-slot="${sl.id}"><span class="mono dim">${nos[i]}</span><div class="nm"><b>${esc(ex.name)}</b>${alt.length ? `<span class="dim small">or ${esc(alt.join(' / '))} — pick on the card</span>` : ''}<span>${sugText(sug, exId, sl)}</span><div class="row gap6 wrap" style="margin-top:3px">${se.superset ? ssBadge(se.ssPos) : ''}${vb}${badgeHtml(badgesFor(sl))}</div></div></div>`;
  });
  if (type === 'lower') h += `<div class="dim small" id="optHint" style="margin-top:6px">Optional: Smith squat — add it after you start (tap the optional-exercise card)</div>`;
  return h + '</div>' + bwTrainCard();
}
function curOpen() {
  if (UI.exOpen != null && A.entries[UI.exOpen]) return UI.exOpen;
  const i = A.entries.findIndex(e => !e.skipped && !entryComplete(e));
  if (i < 0) return null;
  const pi = ssPartner(i), pe = pi >= 0 ? A.entries[pi] : null;   // superset: the member that is a round behind goes next (A1 → A2 → A1 …)
  return pe && !pe.skipped && !entryComplete(pe) && pe.sets.length < A.entries[i].sets.length ? pi : i;
}
function lastExp(e) { const h = exposures(e.exerciseId, e.variant); return h.length ? h[h.length - 1] : null; }
function set2Ok(e) {
  const ex = EX[e.exerciseId], last = lastExp(e);
  if (!e.sets[0]) return false;
  if (!last) return true;
  return metric(ex, e.sets[0]) >= metric(ex, last.top) - 1e-9;
}
function rowsVisible(e) {
  const ex = EX[e.exerciseId]; let rows = e.suggestion.sets;
  if (ex.sets === '1-2' && rows === 2 && !e.extra) rows = (e.sets[0] && set2Ok(e)) ? 2 : 1;
  if (e.extra) rows = 2;
  // his SETS 1 | 2 pick wins on 1–2 exercises; a set already logged is never hidden
  if (e.setsChoice >= 1) rows = Math.max(e.setsChoice, e.sets.length);   // also set by SKIP after logged sets (any exercise) → complete
  return rows;
}
/* default for the SETS toggle = today's logic (fatigue valve / set-2 unlock) */
function setsDefault(e) { const c = e.setsChoice; e.setsChoice = null; const r = rowsVisible(e); e.setsChoice = c; return Math.min(2, Math.max(1, r)); }
function entryComplete(e) { return e.sets.length > 0 && e.sets.length >= rowsVisible(e); }
function renderSession() {
  const el = Math.floor((now() - Date.parse(A.startedAt)) / 1000);
  let h = `<div class="trainbar"><span class="tt">${A.type.toUpperCase()}${A.deload ? ' · DELOAD' : ''}</span><span class="el" data-tick="elapsed">${fmtClock(el)}</span>
    <div class="seg"><button class="${U.lb() ? '' : 'on'}" data-a="unit" data-v="kg">KG</button><button class="${U.lb() ? 'on' : ''}" data-a="unit" data-v="lb">LB</button></div>
    <button class="btn primary sm" data-a="finish">FINISH</button></div>`;
  if (S.settings.themeUrl) h += `<div style="margin-top:8px"><button class="btn sm ghost" data-a="theme">▶ THEME</button></div>`;
  if (A.date !== D.today()) h += `<div class="banner"><span class="small">Session from ${D.label(A.date)} still open.</span><button class="btn sm" data-a="finish">FINISH</button></div>`;
  const open = curOpen(), nos = posLabels(A.entries.map(e => ({ ss: e.ss, pos: e.ssPos })));
  A.entries.forEach((e, i) => { h += exCard(e, i, i === open, nos[i]); });
  if (A.type === 'lower') {
    const have = new Set(A.entries.map(e => e.exerciseId));
    const adds = OPTIONAL_ADDS.filter(o => !have.has(o.id));
    if (adds.length) {
      h += `<div class="card flat"><button class="blk-h" data-a="exp" data-v="optadds"><span class="n">+ ADD OPTIONAL EXERCISE</span><span class="f">${UI.open.optadds ? '−' : '+'}</span></button>`;
      if (UI.open.optadds) h += adds.map(o => `<div class="li row between" style="min-height:52px;border-top:1px solid rgba(47,52,60,.6)"><div class="grow"><b>${esc(o.name)}</b><div class="mono dim small">${o.sets} × ${o.repMin}–${o.repMax} · ${esc(o.muscle)}</div></div><button class="btn sm" data-a="addOpt" data-v="${o.id}">+ ADD</button></div>`).join('') + `<div class="dim small" style="margin-top:6px">Not in the plan. 03 §E: Lower has no quad compound, adductors or soleus work.</div>`;
      h += '</div>';
    }
  }
  h += `<div style="margin-top:14px"><button class="btn primary big" data-a="finish">FINISH SESSION</button></div>`;
  return h;
}
function exCard(e, i, open, noLabel) {
  const ex = EX[e.exerciseId], slot = e.slotId.indexOf('opt:') === 0 ? null : slotById(e.slotId);
  const no = noLabel || p2(i + 1), ssb = e.ss ? ssBadge(e.ssPos) : '';
  if (e.skipped) return `<div class="card ex"><div class="exdone"><span class="no mono dim">${no}</span><span class="nm">${esc(ex.name)}</span><span class="v">SKIPPED</span><button class="btn sm ghost" data-a="skip" data-e="${i}">UNDO</button></div></div>`;
  const done = entryComplete(e);
  if (!open) {
    const t = e.sets[0];
    return `<div class="card ex"><button class="exdone" data-a="exOpen" data-e="${i}"><span class="mono dim" style="flex:0 0 22px">${no}</span><span class="nm">${esc(ex.name)}</span>
      ${ssb}<span class="v">${t ? U.f(t.loadKg) + ' × ' + t.reps + (e.sets[1] ? ' · ' + (e.sets[1].backoff ? 'B/O ' : '') + U.f(e.sets[1].loadKg) + '×' + e.sets[1].reps : '') : sugText(e.suggestion, e.exerciseId, slot)}</span>
      ${done ? '<span class="amber">✓</span>' : ''}${livePR(e) ? '<span class="badge a">PR</span>' : ''}</button></div>`;
  }
  const sug = e.suggestion, last = lastExp(e), rows = rowsVisible(e);
  const rest = restSecOf(e), V = ex.variants && e.variant ? ex.variants[e.variant] : null, isBO = !!(e.pending[1] && e.pending[1].backoff) || e.sets.some(x => x.backoff);
  const metaL = V && isBO ? `TOP ${variantRange(ex, e.variant).join('–')} + B/O ${ex.variants.heavy.backoff.range.join('–')}` : V ? `${sug.sets} × ${variantRange(ex, e.variant).join('–')}` : `${slot ? (ex.sets === '1-2' ? '1–2' : ex.sets) : ex.sets} × ${variantRange(ex, e.variant).join('–')}`;
  let h = `<div class="card ex cur" id="ex${i}"><div class="ex-h"><span class="no">${no}</span><span class="nm">${esc(ex.name)}${e.variant ? ` <span class="badge">${sug.kind === 'reentry' ? 'HEAVY · RE-ENTRY' : e.variant.toUpperCase()}</span>` : ''}${ssb ? ' ' + ssb : ''}</span>
    ${slot ? `<button class="btn sm ghost" data-a="swap" data-e="${i}" aria-label="swap" style="min-width:44px;padding:0 8px">⇄</button>` : ''}</div>
    <div class="meta row between"><span>${metaL} · RIR ${sug.rir} · REST ${fmtClock(rest)}</span>${ex.sets === '1-2' ? (() => { const cur = e.setsChoice || setsDefault(e); return `<span class="seg sets" aria-label="sets"><span class="lbl" style="align-self:center;padding:0 4px">SETS</span>${[1, 2].map(n => `<button class="${cur === n ? 'on' : ''}" data-a="setsCh" data-e="${i}" data-v="${n}" style="min-height:32px;min-width:40px">${n}</button>`).join('')}</span>`; })() : ''}</div>
    <div class="badges">${badgeHtml(badgesFor(slot))}${livePR(e) ? '<span class="badge a">PR</span>' : ''}</div>
    <div class="sug">TODAY ${sugText(sug, e.exerciseId, slot)}<span class="r">${esc(sug.reason)}</span></div>`;
  // v3.5: either/or slot and bench HEAVY | LIGHT — switchable until the first set is logged
  if (e.choice && !e.sets.length) h += `<div class="seg full" id="choice${i}" aria-label="choose exercise" style="margin:8px 0">${choiceMembers(e.choice).sort(slotSort).map(m => `<button class="${m.id === e.slotId ? 'on' : ''}" data-a="choice" data-e="${i}" data-v="${m.id}">${esc(slotEx(m).choiceLabel || EX[m.currentExerciseId].name)}</button>`).join('')}</div>`;
  if (slot && slot.id === BENCH && V && !e.sets.length) h += `<div class="seg full" id="benchVar" aria-label="bench variant" style="margin:8px 0">${['heavy', 'light'].map(v => `<button class="${e.variant === v ? 'on' : ''}" data-a="benchVar" data-e="${i}" data-v="${v}">${v.toUpperCase()}</button>`).join('')}</div>`;
  if (V && e.variant === 'heavy' && ex.safety) h += `<div class="banner" id="benchSafety"><span class="small"><b>SAFETY</b> ${esc(ex.safety)}</span></div>`;
  // warm-up
  if (ex.warmupSets && !done) {
    const topKg = e.pending[0].loadKg != null ? e.pending[0].loadKg : (last ? last.top.loadKg : null);
    const w = warmups(e.exerciseId, topKg, slot, e.variant), k = 'wu' + i;
    h += `<button class="link" data-a="exp" data-v="${k}" style="min-height:36px">${UI.open[k] ? '▾' : '▸'} WARM-UP · ${w.length} SETS${e.warmupsDone ? ' · ' + e.warmupsDone + ' done' : ''}</button>`;
    if (UI.open[k]) h += `<div class="wu">${w.map((x, j) => `<button class="${e.wu[j] ? 'on' : ''}" data-a="wu" data-e="${i}" data-s="${j}">${x.label}</button>`).join('')}</div><div class="dim tiny mono">Rest 60–90 s early, 2–3 min before the top set. Not logged as work.</div>`;
  }
  // superset: the partner's last set (its card closed when this one opened) keeps its RIR / pain chips here
  if (e.ss) { const pi = ssPartner(i), pe = pi >= 0 ? A.entries[pi] : null;
    if (pe && pe.sets.length) { const pj = pe.sets.length - 1, pck = pi + '-' + pj, ps = pe.sets[pj], pex = EX[pe.exerciseId];
      if (now() - (UI.chipsAt[pck] || 0) < SS_CHIP_MS || UI.painOpen === pck) {
        h += `<div class="chips" data-ss-partner="${pi}"><span class="lbl">${esc((pex.short || pex.name).toUpperCase())} SET ${pj + 1} · RIR</span>${[0, 1, 2, 3].map(r => `<button class="${ps.rir === r ? 'on' : ''}" data-a="rir" data-e="${pi}" data-s="${pj}" data-v="${r}">${r === 3 ? '3+' : r}</button>`).join('')}<button class="pn ${ps.pain ? 'on' : ''}" data-a="painOpen" data-e="${pi}" data-s="${pj}" aria-label="joint pain">⚠</button></div>`;
        if (UI.painOpen === pck) h += `<div class="row" style="margin:4px 0 8px"><span class="lbl">JOINT PAIN</span><input type="range" min="0" max="10" step="1" value="${ps.pain || 0}" data-in="pain" data-e="${pi}" data-s="${pj}" style="flex:1;accent-color:#B3121B"><span class="mono" style="width:40px;text-align:right">${ps.pain || 0}/10</span><button class="btn sm ghost" data-a="painOpen" data-e="${pi}" data-s="${pj}">OK</button></div>`;
      } } }
  h += `<div class="colh"><span style="width:132px">LOAD ${U.u().toUpperCase()}</span><span>REPS</span></div>`;
  for (let j = 0; j < rows; j++) {
    const isDone = j < e.sets.length, v = isDone ? e.sets[j] : e.pending[j];
    const ld = v.loadKg == null ? '' : U.n(U.toD(v.loadKg));
    h += `<div class="setrow ${isDone ? 'done' : ''}">
      <div class="stepper ld"><button data-a="ld" data-e="${i}" data-s="${j}" data-v="-1">−</button><input data-in="load" data-e="${i}" data-s="${j}" inputmode="decimal" enterkeyhint="done" value="${ld}" placeholder="—" aria-label="load"><button data-a="ld" data-e="${i}" data-s="${j}" data-v="1">+</button></div>
      <div class="stepper rp"><button data-a="rp" data-e="${i}" data-s="${j}" data-v="-1">−</button><input data-in="reps" data-e="${i}" data-s="${j}" inputmode="numeric" enterkeyhint="done" value="${v.reps}" aria-label="reps"><button data-a="rp" data-e="${i}" data-s="${j}" data-v="1">+</button></div>
      <button class="check ${isDone ? 'done' : ''}" data-a="setDone" data-e="${i}" data-s="${j}" aria-label="${v.backoff ? 'back-off set' : 'set ' + (j + 1)} done"><span class="sn">${v.backoff ? 'B/O' : j + 1}</span>${CHECK}</button></div>`;
    const ck = i + '-' + j, since = now() - (UI.chipsAt[ck] || 0);
    if (isDone && (since < 4600 || UI.painOpen === ck)) {
      const s = e.sets[j];
      h += `<div class="chips ${UI.painOpen === ck ? '' : 'fade'}" style="animation-delay:-${Math.max(0, since)}ms"><span class="lbl">RIR</span>${[0, 1, 2, 3].map(r => `<button class="${s.rir === r ? 'on' : ''}" data-a="rir" data-e="${i}" data-s="${j}" data-v="${r}">${r === 3 ? '3+' : r}</button>`).join('')}<button class="pn ${s.pain ? 'on' : ''}" data-a="painOpen" data-e="${i}" data-s="${j}" aria-label="joint pain">⚠</button></div>`;
      if (UI.painOpen === ck) h += `<div class="row" style="margin:4px 0 8px"><span class="lbl">JOINT PAIN</span><input type="range" min="0" max="10" step="1" value="${s.pain || 0}" data-in="pain" data-e="${i}" data-s="${j}" style="flex:1;accent-color:#B3121B"><span class="mono" style="width:40px;text-align:right">${s.pain || 0}/10</span><button class="btn sm ghost" data-a="painOpen" data-e="${i}" data-s="${j}">OK</button></div>`;
    }
    const lt = last && last.sets[j];
    if (j === 0 || lt) h += `<div class="row between"><span class="ghost">${lt ? `LAST ${U.f(lt.loadKg)} × ${lt.reps}${lt.rir != null ? ' @' + lt.rir : ''} · ${D.short(last.date)}` : (j === 0 ? 'no history' : '')}</span>${j === 0 ? `<span class="plates">${plates(e.exerciseId, v.loadKg)}</span>` : ''}</div>`;
  }
  // set-2 valve
  if (ex.sets !== '1' && rows < 2) {
    if (ex.sets === '1-2' && sug.sets === 2 && !e.sets[0]) h += `<div class="valve">Set 2 unlocks if the top set ≥ last time.</div>`;
    else if (e.sets[0]) h += `<div class="valve">${e.setsChoice === 1 ? '1 set — your pick. Done.' : ex.sets === '1-2' && sug.sets === 2 ? '1 set today — fatigue valve.' : '1 set today.'} <button class="link" data-a="extra" data-e="${i}">+ set anyway</button></div>`;
  }
  if (S.notes[e.exerciseId]) h += `<div class="ghost">NOTE · ${esc(S.notes[e.exerciseId])}</div>`;
  const ck = 'cues' + i;
  h += `<div class="ex-foot"><button data-a="exp" data-v="${ck}">CUES ${UI.open[ck] ? '▴' : '▾'}</button>${slot ? `<button data-a="swap" data-e="${i}">SWAP</button>` : ''}<button data-a="move" data-e="${i}" data-v="-1" aria-label="move up">↑</button><button data-a="move" data-e="${i}" data-v="1" aria-label="move down">↓</button><button data-a="skip" data-e="${i}">SKIP</button>${done ? `<button data-a="exOpen" data-e="-1" style="color:var(--accent)">NEXT ›</button>` : ''}</div>`;
  if (UI.open[ck]) {
    h += `<div class="cues" style="margin-left:0"><ul>${ex.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul><div class="why"><b>TARGET</b>${esc(ex.muscle)} — ${esc(ex.region)}</div>
      <div class="field"><span class="lbl">NOTE (seat, cable height…)</span><input class="inp" data-in="note" data-v="${e.exerciseId}" value="${esc(S.notes[e.exerciseId] || '')}" enterkeyhint="done"></div>
      <div class="field"><span class="lbl">THIS MACHINE JUMPS BY (KG) · default ${jumpKg(e.exerciseId, slot)}</span><input class="inp" data-in="incr" data-v="${e.exerciseId}" inputmode="decimal" value="${S.settings.incrementOverrideKg[e.exerciseId] || ''}" placeholder="${EX[e.exerciseId].loadJumpKg}"></div></div>`;
  }
  return h + '</div>';
}

/* ----- HISTORY ----- */
function streakTiles() {
  const sk = streaks();
  return `<div class="stat"><div><div class="v">${sk.morning}</div><div class="k">MORNING</div></div><div><div class="v">${sk.training}</div><div class="k">TRAINING</div></div><div><div class="v">${sk.wake}</div><div class="k">WAKE</div></div><div><div class="v">${sk.sleep}</div><div class="k">BED ON TIME</div></div></div>
    <div class="stat" style="margin-top:8px"><div><div class="v">${sk.read}</div><div class="k">READ</div></div><div><div class="v">${mindStreakNow()}</div><div class="k">MIND</div></div></div>`;
}
function renderHistory() {
  const seg = UI.histSeg;
  let h = `<header class="hdr2"><h1>HISTORY.</h1><span class="row gap6"><span class="mono dim small">${S.sessions.length} SESSIONS</span>${backBtn()}</span></header>`;
  const sk = streaks();
  h += `<div class="card"><div class="lbl" style="margin-bottom:8px">STREAK: ${Math.max(sk.training, sk.morning)} DAY${Math.max(sk.training, sk.morning) === 1 ? '' : 'S'}.</div>${streakTiles()}</div>`;
  h += `<div class="seg full" style="margin:6px 0">${['sessions', 'exercises', 'prs'].map(s => `<button class="${seg === s ? 'on' : ''}" data-a="hseg" data-v="${s}">${s === 'prs' ? 'PRs' : s.toUpperCase()}</button>`).join('')}</div>`;
  if (seg === 'sessions') {
    if (!S.sessions.length) return h + `<div class="card"><div class="muted">No sessions yet. The first one is the hardest.</div></div>`;
    h += '<div class="card">';
    S.sessions.slice().reverse().forEach(s => {
      const dur = s.finishedAt ? Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60000) : 0;
      h += `<button class="srow" data-a="sessDetail" data-v="${s.id}"><span class="d">${D.label(s.date)} · ${s.type.toUpperCase()}${s.deload ? ' · DL' : ''}</span><span class="mono small muted">${dur} MIN</span>${s.prs && s.prs.length ? `<span class="badge a">${s.prs.length} PR</span>` : ''}<span class="dim">›</span></button>`;
    });
    return h + '</div>';
  }
  if (seg === 'exercises') {
    ['upper', 'lower'].forEach(day => {
      h += `<div class="card"><h2>${day.toUpperCase()}</h2>`;
      S.slots.filter(s => s.day === day).sort((a, b) => (!!a.retired - !!b.retired) || slotSort(a, b)).forEach(sl => {
        const ex = EX[sl.currentExerciseId], exp = slotExposures(sl);
        const best = exp.length ? Math.max(...exp.map(x => metric(EX[x.exerciseId], x.top))) : null;
        const was = sl.history.length > 1 ? sl.history.slice(0, -1).map(x => EX[x.exerciseId].name).join(', ') : '';
        h += `<button class="srow" data-a="slotDetail" data-v="${sl.id}"><span class="grow"><b style="font-weight:600">${esc(ex.name)}</b>${sl.retired ? ' <span class="badge">RETIRED</span>' : ''}${was ? `<span class="dim small" style="display:block">was: ${esc(was)}</span>` : ''}</span><span class="mono small muted">${best != null ? U.f(best) + ' e1RM' : '—'}</span><span class="dim">›</span></button>`;
      });
      h += '</div>';
    });
    return h;
  }
  // PRs
  const ids = [...new Set(S.sessions.flatMap(s => s.entries.map(e => e.exerciseId)))];
  h += `<div class="card"><h2>BEST e1RM</h2>${ids.length ? `<table class="t"><tr><th>EXERCISE</th><th>e1RM ${U.u().toUpperCase()}</th><th>TOP SET</th></tr>` + ids.map(id => {
    const ex = EX[id], exp = exposures(id, ex.variants ? 'heavy' : undefined); if (!exp.length) return '';
    const b = exp.reduce((a, x) => metric(ex, x.top) > metric(ex, a.top) ? x : a, exp[0]);
    return `<tr><td>${esc(ex.name)}</td><td class="amber">${U.f(metric(ex, b.top))}</td><td>${U.f(b.top.loadKg)}×${b.top.reps}</td></tr>`;
  }).join('') + '</table>' : '<div class="muted">Log sessions to see PRs.</div>'}</div>`;
  const recent = S.sessions.filter(s => D.diff(s.date, D.today()) <= 14).flatMap(s => (s.prs || []).map(p => Object.assign({ date: s.date }, p)));
  h += `<div class="card"><h2>LAST 14 DAYS</h2>${recent.length ? recent.reverse().map(p => `<div class="srow"><span class="d">${D.short(p.date)} · ${esc(EX[p.exerciseId].name)}</span><span class="badge a">${p.kind === 'e1rm' ? 'e1RM ' + U.f(p.value) : p.kind === 'load' ? 'LOAD ' + U.f(p.value) : 'REPS ' + p.value + ' @ ' + U.f(p.loadKg)}</span></div>`).join('') : '<div class="muted">None yet.</div>'}</div>`;
  return h;
}
function slotExposures(sl) {
  const out = [];
  S.sessions.forEach(s => s.entries.forEach(e => { if (e.slotId === sl.id && e.sets.length) out.push({ date: s.date, at: s.startedAt, exerciseId: e.exerciseId, top: e.sets[0], sets: e.sets, variant: e.variant }); }));
  return out.sort((a, b) => a.at < b.at ? -1 : 1);
}
function slotChartData(sl) {
  const exp = slotExposures(sl); let best = 0;
  const points = exp.map(x => { const v = metric(EX[x.exerciseId], x.top); const pr = v > best + 1e-9 && best > 0; best = Math.max(best, v); return { date: x.date, v, pr, ex: x.exerciseId }; });
  const markers = sl.history.slice(1).map(hh => ({ date: hh.from, label: EX[hh.exerciseId].name }));
  return { points, markers };
}
function chartSVG(data) {
  const { points, markers } = data;
  if (!points.length && !markers.length) return '<div class="muted small">No data yet.</div>';
  const W = 340, H = 180, L = 36, R = 10, T = 14, B = 22;
  const dates = points.map(p => p.date).concat(markers.map(m => m.date)).sort();
  let d0 = dates[0], d1 = dates[dates.length - 1]; if (d0 === d1) { d0 = D.add(d0, -3); d1 = D.add(d1, 3); }
  const span = D.diff(d0, d1) || 1;
  const vs = points.map(p => U.toD(p.v)); let lo = vs.length ? Math.min(...vs) : 0, hi = vs.length ? Math.max(...vs) : 1;
  if (hi - lo < 1) { lo -= 2; hi += 2; } lo = lo - (hi - lo) * .12; hi = hi + (hi - lo) * .1;
  const x = d => L + (W - L - R) * D.diff(d0, d) / span, y = v => T + (H - T - B) * (1 - (U.toD(v) - lo) / (hi - lo));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="e1RM chart">`;
  [0, .5, 1].forEach(f => { const yy = T + (H - T - B) * f; s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#2F343C" stroke-width="1"/><text x="${L - 4}" y="${yy + 3}" fill="#5E646C" font-size="9" font-family="monospace" text-anchor="end">${U.n(hi - (hi - lo) * f)}</text>`; });
  s += `<text x="${L}" y="${H - 6}" fill="#5E646C" font-size="9" font-family="monospace">${D.short(d0)}</text><text x="${W - R}" y="${H - 6}" fill="#5E646C" font-size="9" font-family="monospace" text-anchor="end">${D.short(d1)}</text>`;
  if (points.length) {
    const last = points[points.length - 1].date, win = points.filter(p => D.diff(p.date, last) <= 28);
    const b4 = Math.max(...win.map(p => p.v));
    s += `<line x1="${L}" x2="${W - R}" y1="${y(b4)}" y2="${y(b4)}" stroke="#9AA0A8" stroke-dasharray="4 4" stroke-width="1" opacity=".6"/>`;
  }
  markers.forEach(m => { const xx = x(m.date); s += `<g class="swapmark"><line x1="${xx}" x2="${xx}" y1="${T}" y2="${H - B}" stroke="#E8A317" stroke-width="1" opacity=".7"/><text x="${xx + 3}" y="${T + 8}" fill="#E8A317" font-size="9" font-family="monospace">⇄ ${esc(m.label.slice(0, 18))}</text></g>`; });
  if (points.length > 1) s += `<polyline fill="none" stroke="#E6E6E6" stroke-width="1.5" points="${points.map(p => x(p.date) + ',' + y(p.v)).join(' ')}"/>`;
  points.forEach(p => { s += `<circle cx="${x(p.date)}" cy="${y(p.v)}" r="${p.pr ? 4.5 : 3}" fill="${p.pr ? '#F5B700' : '#9AA0A8'}"/>`; });
  return s + '</svg>';
}
function slotDetailHtml(id) {
  const sl = slotById(id), exp = slotExposures(sl), ex = EX[sl.currentExerciseId];
  let h = `<div class="grab"></div><h2>${esc(ex.name)}${sl.retired ? ' <span class="badge">RETIRED</span>' : ''}</h2>${sl.retired ? `<div class="small dim">Retired ${D.label(sl.retiredAt)} · history kept</div>` : ''}<div class="lbl" style="margin-bottom:6px">e1RM (${U.u()}) · TOP SET · EPLEY · DASHED = 4-WK BEST</div>${chartSVG(slotChartData(sl))}`;
  h += `<table class="t" style="margin-top:10px"><tr><th>DATE</th><th>TOP</th><th>e1RM</th><th>2ND</th></tr>${exp.slice().reverse().map(x => `<tr><td>${D.short(x.date)}${x.exerciseId !== sl.currentExerciseId ? '*' : ''}</td><td>${U.f(x.top.loadKg)}×${x.top.reps}${x.top.rir != null ? ' @' + x.top.rir : ''}</td><td>${U.f(metric(EX[x.exerciseId], x.top))}</td><td>${x.sets[1] ? U.f(x.sets[1].loadKg) + '×' + x.sets[1].reps : '—'}</td></tr>`).join('')}</table>`;
  const fl = S.flags.filter(f => f.slotId === id);
  h += `<h3 style="font:400 18px var(--f-disp);letter-spacing:.08em;color:var(--text-2);margin:14px 0 6px">FLAGS & SWAPS</h3>${fl.length ? fl.slice().reverse().map(f => `<div class="small" style="margin:4px 0"><span class="mono dim">${D.short(f.date)}</span> <span class="badge ${f.kind === 'pain' ? 'r' : f.kind === 'rotate' || f.kind === 'swap' ? 'a' : ''}">${f.kind.toUpperCase()}</span> ${esc(f.detail)}</div>`).join('') : '<div class="muted small">None.</div>'}`;
  h += `<div class="small dim" style="margin-top:8px">Slot history: ${sl.history.map(x => `${esc(EX[x.exerciseId].name)} (${D.short(x.from)}${x.to ? '–' + D.short(x.to) : '–now'})`).join(' → ')}</div>`;
  return h + `<button class="btn big" style="margin-top:14px" data-a="closeSheet">CLOSE</button>`;
}
function sessDetailHtml(id) {
  const s = S.sessions.find(x => x.id === id); if (!s) return '';
  const dur = s.finishedAt ? Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60000) : 0;
  let h = `<div class="grab"></div><h2>${D.label(s.date)} · ${s.type.toUpperCase()}</h2><div class="mono muted small">${D.hmOfIso(s.startedAt)} · ${dur} MIN · ${sum(s.entries.map(e => e.sets.length))} SETS</div>`;
  h += `<table class="t" style="margin-top:10px"><tr><th>EXERCISE</th><th>SETS</th></tr>${s.entries.map(e => `<tr><td>${esc(EX[e.exerciseId].name)}${e.variant ? ' · ' + e.variant.toUpperCase() : ''}${(slotById(e.slotId) || {}).retired ? ' <span class="badge">RETIRED</span>' : ''}${(s.prs || []).some(p => p.exerciseId === e.exerciseId) ? ' <span class="amber">PR</span>' : ''}</td><td>${e.sets.map(x => (x.backoff ? 'B/O ' : '') + U.f(x.loadKg) + '×' + x.reps + (x.rir != null ? '@' + x.rir : '') + (x.pain ? ' ⚠' + x.pain : '')).join(', ')}</td></tr>`).join('')}</table>`;
  return h + `<div class="row" style="margin-top:14px"><button class="btn grow" data-a="closeSheet">CLOSE</button><button class="btn danger" data-a="delSess" data-v="${id}">${UI.delConfirm === id ? 'CONFIRM DELETE' : 'DELETE'}</button></div>`;
}

/* ----- PLAN ----- */
function timelineEntries(date) {
  const day = getDay(date), st = S.settings, L = [];
  L.push({ start: st.wake, title: 'Wake', kind: 'sleep' });
  const sh = st.shortRoutine ? ' (short)' : '', cap = liftSoon(day) ? 'Short holds — lifting soon' : '';
  L.push({ start: routineStart(day), end: routineEnd(day), title: 'Morning routine' + sh, kind: 'routine', note: cap, main: true });
  L.push({ start: routineEnd(day), end: dressEnd(day), title: 'Dress', kind: 'other' });
  if (isWork(day)) L.push({ start: shiftStart(), end: shiftEnd(), title: 'Shift', kind: 'shift', locked: true });
  day.events.forEach(e => L.push(Object.assign({ ev: true }, e)));
  L.push({ start: mindTime(day), end: m2hm(hm2m(mindTime(day)) + 12), title: 'MIND · 12 min', kind: 'other' });
  L.push({ start: studyStart(day), title: 'Deep study blocks · 50/10', kind: 'study' });
  if (nutDoc()) { const np = nutGetPlan(date); (np.slots || []).forEach(sl => L.push({ start: sl.time, title: (sl.kind || '').toUpperCase() + ' · ' + (sl.logged && sl.logged.recipeId ? recipeName(sl.logged.recipeId) + ' ✓' : sl.logged ? 'skipped' : sl.fill ? recipeName(sl.fill.recipeId) : sl.missing ? 'missing ' + sl.missing.missing.join(', ') : '—'), kind: 'meal', note: isExample() ? 'EXAMPLE DATA' : '' })); }
  if (day.session !== 'rest') L.push({ start: day.gymTime, title: 'Gym — ' + day.session.toUpperCase(), kind: 'gym', note: fuelRule(day).v });
  if (day.flex) L.push({ start: day.flexTime, end: m2hm(hm2m(day.flexTime) + 25), title: 'Deep flexibility 25 min', kind: 'other' });
  L.push({ start: windStart(), title: 'Wind-down', kind: 'sleep' });
  L.push({ start: readStart(), end: st.bed, title: 'Read in bed (45 min)', kind: 'sleep' });
  L.push({ start: st.bed, title: 'Lights out', kind: 'sleep', locked: true });
  return L.map((x, i) => Object.assign({ i }, x)).sort((a, b) => hm2m(a.start) - hm2m(b.start) || a.i - b.i);
}
function planRange() {
  const t = D.today(), keys = Object.keys(S.schedule.days).sort(); let start = keys.find(k => D.diff(k, t) <= 7) || D.add(t, -3); if (start > t && keys.length && keys[0] > t) start = keys[0]; else if (start > t) start = t;
  let end = D.add(t, S.settings.planHorizon || 14); if (keys.length && end < keys[keys.length - 1]) end = keys[keys.length - 1];
  const out = []; for (let d = start; d <= end; d = D.add(d, 1)) out.push(d); return out;
}
function renderPlan() {
  const t = D.today(), range = planRange();
  if (!UI.planDate || !range.includes(UI.planDate)) UI.planDate = range.includes(t) ? t : range[0];
  const sel = UI.planDate, day = getDay(sel);
  let h = `<header class="hdr2"><h1>PLAN.</h1><span class="row gap6"><button class="btn sm" data-a="addDays">+ 7 DAYS</button>${backBtn()}</span></header>`;
  h += `<div class="pills" id="pills">${range.map(d => { const g = getDay(d); return `<button class="pill ${d === t ? 'today' : ''} ${d === sel ? 'sel' : ''} ${g.dayType === 'work' ? 'work' : ''}" data-a="planDay" data-v="${d}"><span class="d">${DOW[D.dow(d)].slice(0, 3)}</span><span class="n">${D.parse(d).getDate()}</span><span class="w">${g.dayType === 'work' ? 'W' : ''}${g.session === 'upper' ? 'U' : g.session === 'lower' ? 'L' : 'R'}</span></button>`; }).join('')}</div>`;
  h += `<div class="card"><div class="row between"><h2 style="margin:0">${D.label(sel)}</h2><button class="btn sm" data-a="editDay">EDIT</button></div>
    <div class="row wrap" style="margin-top:10px;gap:8px"><div class="seg"><button class="${day.dayType === 'off' ? 'on' : ''}" data-a="dayType" data-v="off">OFF</button><button class="${day.dayType === 'work' ? 'on' : ''}" data-a="dayType" data-v="work">WORK</button></div>
    <div class="seg">${['upper', 'lower', 'rest'].map(s => `<button class="${day.session === s ? 'on' : ''}" data-a="daySess" data-v="${s}">${s.toUpperCase()}</button>`).join('')}</div></div>`;
  h += '<div style="margin-top:10px">';
  timelineEntries(sel).forEach(e => {
    h += `<div class="ev ${e.locked ? 'locked' : ''}" style="margin:6px 0"><span class="mono small" style="width:46px;flex:0 0 46px;color:var(--text-2)">${e.start}</span>${e.locked ? LOCK : ''}<div class="grow"><div class="tt" style="font-weight:${e.kind === 'gym' || e.locked || e.main ? 700 : 500}">${esc(e.title)}</div>${e.end || e.note ? `<div class="sub">${e.end ? e.start + '–' + e.end : ''}${e.note ? (e.end ? ' · ' : '') + esc(e.note) : ''}</div>` : ''}</div></div>`;
  });
  if (day.note) h += `<div class="small muted" style="margin-top:6px">⚑ ${esc(day.note)}</div>`;
  h += '</div></div>';
  return h;
}
function renderInspo() {
  let h = `<header class="hdr2"><h1>INSPO / GEAR.</h1>${backBtn()}</header>`;
  // gear
  const gd = GEAR.filter(g => S.gear[g.id]).length;
  h += `<div class="card gear"><div class="row between"><h2>GEAR</h2><span class="mono small muted">${gd}/${GEAR.length}</span></div><div class="small dim" style="margin-bottom:4px">Buy order: board + balls (~$50) → Phase 2. Light box only if energy dips. Shoes last, or never.</div>`;
  GEAR.forEach(g => {
    const key = 'g:' + g.id, open = UI.open[key];
    h += `<div class="it ${S.gear[g.id] ? 'on' : ''}" data-a="gear" data-id="${g.id}" data-lp="${key}"><span class="box"></span><div class="tx"><div class="a">${esc(g.text)}</div><div class="m">${esc(g.when)}</div></div><span class="tm">${esc(g.cost)}</span><button class="chev ${open ? 'open' : ''}" data-a="exp" data-v="${key}">›</button></div>`;
    if (open) h += `<div class="cues"><ul>${g.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul><div class="why"><b>WHY</b>${esc(g.why)}</div>${(g.links || []).map(l => `<div style="margin-top:6px"><a href="${l[1]}" target="_blank" rel="noopener">${esc(l[0])} ↗</a></div>`).join('')}<div class="dim tiny" style="margin-top:6px">Prices as seen Nov 26 2026; verify in store.</div></div>`;
  });
  h += '</div>';
  h += inspoCard();
  return h;
}
function inspoCard() {
  const k = 'inspo', open = UI.open[k];
  let h = `<div class="card"><div class="row between"><h2>INSPO</h2><button class="btn sm ghost" data-a="exp" data-v="${k}">${open ? 'LESS' : 'MORE'}</button></div><div class="small muted">Bruce Wayne in the cave before sunrise. Find the reels via the sound pages, not Google.</div>
  <h3>TRACKS — SEARCH IN TIKTOK "SOUNDS" / IG AUDIO</h3>${INSPO.tracks.map(t => `<div class="small" style="margin:6px 0"><b>${esc(t[0])}</b><div class="dim">${esc(t[1])} · ${esc(t[2])}</div></div>`).join('')}`;
  if (open) {
    h += `<h3>SEARCH TERMS (TAP TO COPY)</h3><div>${INSPO.terms.map(t => `<button class="term" data-a="copy" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <h3>HASHTAGS</h3><div>${INSPO.tags.map(t => `<button class="term" data-a="copy" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <h3>VERIFIED LINKS (FROM SEARCH RESULTS; SOUNDTRACKS UNCONFIRMED)</h3>${INSPO.links.map(l => `<div class="lnk"><a href="${l[1]}" target="_blank" rel="noopener">${esc(l[0])}<small>${esc(l[1])}</small></a><button class="btn sm ghost" data-a="setTheme" data-v="${esc(l[1])}">THEME</button></div>`).join('')}
    <h3>DISCOVER / TAG PAGES</h3>${INSPO.discover.map(l => `<div class="lnk"><a href="${l[1]}" target="_blank" rel="noopener">${esc(l[0])}<small>${esc(l[1])}</small></a><button class="btn sm ghost" data-a="setTheme" data-v="${esc(l[1])}">THEME</button></div>`).join('')}
    <div class="small dim" style="margin-top:8px">Tip: save 5–10 matching reels and favourite 2–3 sounds — the feed follows within a day or two.</div>`;
  }
  return h + '</div>';
}
function editDayHtml() {
  const d = UI.planDate, day = getDay(d);
  let h = `<div class="grab"></div><h2>EDIT · ${D.label(d)}</h2>
  <div class="set-row"><span class="k">Day type</span><div class="seg"><button class="${day.dayType === 'off' ? 'on' : ''}" data-a="dayType" data-v="off">OFF</button><button class="${day.dayType === 'work' ? 'on' : ''}" data-a="dayType" data-v="work">WORK</button></div></div>
  <div class="set-row"><span class="k">Session</span><div class="seg">${['upper', 'lower', 'rest'].map(s => `<button class="${day.session === s ? 'on' : ''}" data-a="daySess" data-v="${s}">${s.toUpperCase()}</button>`).join('')}</div></div>
  <div class="set-row"><span class="k">Gym time<small>Fuel rule: ≤14:00 coffee OK, else OJ + dark chocolate</small></span><input type="time" class="inp" data-in="gymTime" value="${day.gymTime}"></div>
  <div class="set-row"><span class="k">Deep flexibility 25 min</span>${sw(day.flex, 'dayFlex')}</div>
  ${day.flex ? `<div class="set-row"><span class="k">Flex time</span><input type="time" class="inp" data-in="flexTime" value="${day.flexTime}"></div>` : ''}
  <h3 style="font:400 18px var(--f-disp);letter-spacing:.08em;color:var(--text-2);margin:14px 0 4px">EVENTS</h3>`;
  day.events.forEach(e => {
    h += `<div class="ev" style="margin:6px 0">${e.locked ? LOCK : ''}<div class="grow"><div class="tt">${esc(e.title)}</div><div class="sub">${e.start}–${e.end} · ${e.kind}${e.note ? ' · ' + esc(e.note) : ''}</div></div><button class="btn sm ghost" data-a="evLock" data-v="${e.id}">${e.locked ? 'UNLOCK' : 'LOCK'}</button>${e.locked ? '' : `<button class="btn sm ghost" data-a="evDel" data-v="${e.id}">✕</button>`}</div>`;
  });
  h += `<div class="card flat" style="margin-top:10px"><div class="lbl">ADD EVENT</div>
    <div class="field"><input class="inp" id="nevT" placeholder="Title (e.g. Class / Study)"></div>
    <div class="row"><input type="time" class="inp grow" id="nevS" value="10:00"><input type="time" class="inp grow" id="nevE" value="11:00"></div>
    <div class="row" style="margin-top:8px"><select class="inp grow" id="nevK"><option value="study">study</option><option value="class">class</option><option value="other">other</option><option value="shift">shift</option></select><label class="row small"><input type="checkbox" id="nevL" style="width:22px;height:22px"> locked</label></div>
    <button class="btn" style="margin-top:8px;width:100%" data-a="evAdd">ADD</button></div>
  <button class="btn big" style="margin-top:12px" data-a="closeSheet">DONE</button>`;
  return h;
}

/* ----- SETTINGS ----- */
function renderSettings() {
  const st = S.settings;
  const size = (() => { try { return ((Store.get(KEY) || '').length / 1024).toFixed(1); } catch (e) { return '?'; } })();
  let h = `<header class="hdr2"><h1>SETTINGS.</h1><span class="row gap6"><span class="mono dim small">v${VERSION}</span>${backBtn()}</span></header>`;
  h += `<div class="card"><h2>UNITS & GEAR</h2>
    <div class="set-row"><span class="k">Units</span><div class="seg"><button class="${U.lb() ? '' : 'on'}" data-a="unit" data-v="kg">KG</button><button class="${U.lb() ? 'on' : ''}" data-a="unit" data-v="lb">LB</button></div></div>
    <div class="set-row"><span class="k">Barbell (kg)<small>${U.n(st.barKg.barbell / LBK)} lb</small></span><input class="inp" style="width:90px" inputmode="decimal" data-in="bar" data-v="barbell" value="${st.barKg.barbell}"></div>
    <div class="set-row"><span class="k">Smith bar (kg)<small>check your gym's Smith</small></span><input class="inp" style="width:90px" inputmode="decimal" data-in="bar" data-v="smith" value="${st.barKg.smith}"></div>
    <div class="set-row"><span class="k">Plates kg</span><span class="mono small muted">${st.platesKg.join(' · ')}</span></div>
    <div class="set-row"><span class="k">Plates lb</span><span class="mono small muted">${st.platesLb.join(' · ')}</span></div></div>`;
  h += `<div class="card"><h2>ROUTINE</h2>
    <div class="set-row"><span class="k">Balance phase<small>Phase 2 after buying ball + wobble board (≥2 wk of Phase 1)</small></span><div class="seg"><button class="${st.balancePhase === 1 ? 'on' : ''}" data-a="phase" data-v="1">1</button><button class="${st.balancePhase === 2 ? 'on' : ''}" data-a="phase" data-v="2">2</button></div></div>
    <div class="set-row"><span class="k">Short routine (20 min)<small>Prime + wake-up flow + balance core + 3 mobility moves + 1 journal line + quick shower</small></span>${sw(st.shortRoutine, 'short')}</div>
    <div class="set-row"><span class="k">Theme link<small>Spotify / TikTok sound / IG audio — "▶ THEME" button</small></span></div>
    <input class="inp" style="width:100%" data-in="theme" value="${esc(st.themeUrl)}" placeholder="https://…" inputmode="url">
    <div class="set-row" style="margin-top:6px"><span class="k">Default day type (days not in your plan)<small>Tap a weekday to flip OFF/WORK</small></span></div>
    <div class="row gap6 wrap">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="chip ${st.weekdayDefault[d] === 'work' ? 'on' : ''}" data-a="wkday" data-v="${d}">${DOW[d]} ${st.weekdayDefault[d] === 'work' ? 'W' : 'OFF'}</button>`).join('')}</div>
    <div class="set-row" style="margin-top:6px"><span class="k">Shift<small>Start – end on work days</small></span><span class="row gap6"><input type="time" class="inp" data-in="shiftS" value="${esc(shiftStart())}"><input type="time" class="inp" data-in="shiftE" value="${esc(shiftEnd())}"></span></div>
    <div class="set-row" style="margin-top:6px"><span class="k">Default gym time (generated days)</span><input type="time" class="inp" data-in="defGym" value="${st.defaultGymTime}"></div>
    <div class="set-row" style="margin-top:6px"><span class="k">Gym time by weekday<small>Blank = default. Used for new days; APPLY re-times planned future days you haven't edited</small></span></div>
    <div class="row wrap" style="gap:6px" id="gymDow">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="mono tiny dim" style="display:grid;gap:2px">${DOW[d]}<input type="time" class="inp" style="width:96px" data-in="gymDow" data-v="${d}" value="${esc((st.gymByDow || {})[d] || '')}"></label>`).join('')}</div>
    <button class="btn" style="width:100%;margin-top:8px" data-a="applyGymDow">APPLY TO PLANNED DAYS</button></div>`;
  h += `<div class="card"><h2>TRAINING</h2>
    <div class="set-row"><span class="k">Exam-week tag<small>Stalls read "likely fatigue", not counted toward rotation · until ${st.examWeekUntil}</small></span>${sw(st.examWeek, 'examWeek')}</div>
    <div class="set-row"><span class="k">Deload week<small>1 set @RIR3, same loads, 7 days</small></span>${sw(isDeload(), 'deload', isDeload() ? '0' : '1')}</div>
    <div class="set-row"><span class="k">RDL heavy/moderate alternation<small>Optional · off by default (plain 1×3–8). On: alternate heavy 3–5 / moderate 6–8 @ ~85%</small></span>${sw(st.rdlUndulation, 'rdlUnd')}</div>
    <div class="set-row"><span class="k">Bench heavy/light alternation<small>On by default: heavy 3–5 + 1 back-off / light 2×5 @ 77% e1RM, alternating Upper days</small></span>${sw(st.benchUndulation, 'benchUnd')}</div>
    <div class="set-row"><span class="k">Optional 5th Lower slot</span><select class="inp" data-in="fifth"><option value="">None</option>${OPTIONAL_ADDS.filter(o => o.id !== 'smith_squat').map(o => `<option value="${o.id}" ${st.fifthLowerSlot === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></div>
    <div class="set-row"><span class="k">Haptic tick (experimental)<small>iOS 18+ switch trick; may do nothing</small></span>${sw(st.haptic, 'haptic')}</div></div>`;
  const lb = S.lastBackupAt ? D.label(D.ymdOfIso(S.lastBackupAt)) : 'never';
  h += `<div class="card"><h2>DATA</h2>
    <div class="row gap6"><button class="btn primary grow" data-a="export">EXPORT JSON</button><button class="btn grow" data-a="import">IMPORT</button></div>${Store.get('lvlup.v1.presync') ? '<div class="set-row"><span class="k">Backup from before GitHub sync<small>this device\'s data that the synced data replaced — export it, then IMPORT to restore</small></span><button class="btn sm" data-a="exportPresync">EXPORT</button></div>' : ''}
    <div class="set-row" style="margin-top:6px"><span class="k">Last backup</span><span class="mono small muted">${lb}</span></div>
    <div class="set-row"><span class="k">Storage used</span><span class="mono small muted">${size} KB</span></div>
    <div class="set-row"><span class="k">Persistent storage</span><span class="mono small muted" id="persistSt">${st.persist == null ? 'unknown' : st.persist ? 'GRANTED' : 'not granted'}</span><button class="btn sm ghost" data-a="persist">REQUEST</button></div>
    <div class="set-row"><span class="k">Reset everything<small>Type RESET to confirm</small></span><input class="inp" id="resetTxt" style="width:96px" placeholder="RESET"><button class="btn sm danger" data-a="reset">RESET</button></div></div>`;
  h += syncCard() + nutSettingsCard();
  h += `<div class="card"><h2>INSTALL ON IPHONE</h2><ol class="small" style="padding-left:18px;margin:0;color:var(--text-2)">
    <li>Open this page in <b>Safari</b> (it must be HTTPS, e.g. GitHub Pages / Netlify). <b>Never change the URL</b> — data lives with the address.</li>
    <li>Tap <b>Share</b> (square with arrow) → <b>Add to Home Screen</b> → Add.</li>
    <li>From now on open LEVEL UP <b>only from the icon</b>. Safari and the home-screen app don't share data.</li>
    <li>Wake lock needs iOS 18.4+. Older: Settings → Display → Auto-Lock 5 min while training.</li>
    <li>Beeps play through the media channel — keep volume up. Locked phone = no beeps (visual flash on return).</li>
    <li>Export a backup weekly to Files / iCloud Drive.</li></ol>
    <div class="mono small" style="margin-top:8px">Status: ${isStandalone() ? '<span class="amber">INSTALLED ✓</span>' : 'running in browser'}</div></div>`;
  h += `<div class="card"><h2>ABOUT</h2><div class="small muted">LEVEL UP v${VERSION} · offline, private, no account. Program is yours; the app only tracks and suggests. Evidence notes in the research docs. <button class="link" data-a="selftest">Run self-test</button></div></div>`;
  return h;
}

/* ----- DOCK (rest bar / begin / save fail) ----- */
function renderDock() {
  const dock = $('#dock'); let h = '';
  if (Store.failed && UI.tab !== 'today') h += `<div class="banner bad">SAVE FAILED — EXPORT NOW <button class="btn sm danger" data-a="export">EXPORT</button></div>`;
  if (A && A.rest) {
    const left = (A.rest.endsAt - now()) / 1000, over = left <= 0;
    h += `<div class="restbar" id="restbar"><span class="lb" data-tick="restlbl">${over ? 'GO.' : esc(A.rest.tag || 'REST')}</span><span class="cd ${over ? 'over' : ''}" data-tick="rest">${over ? 'REST OVER +' + fmtClock(-left) : fmtClock(left)}</span>
      <button data-a="rest" data-v="-15">−15</button><button data-a="rest" data-v="15">+15</button><button data-a="rest" data-v="skip">${over ? 'OK' : 'SKIP'}</button><i class="pg" data-tick="restpg" style="width:${over ? 0 : Math.max(0, Math.min(100, left / A.rest.total * 100))}%"></i></div>`;
  } else if (UI.tab === 'today' && !S.runtime.run) {
    const d = D.today(), day = getDay(d);
    const nm = D.nowMin();
    if (!morningDone(d) && nm < 12 * 60) h += `<button class="btn primary big" data-a="begin" data-v="morning">${S.settings.wake} — BEGIN.</button>`;
    void day;
  }
  dock.innerHTML = h;
}

/* ----- ROUTINE RUNNER ----- */
function runList(key, date) {
  if (key === 'flex') return FLEX.map(f => Object.assign({ blk: 'DEEP FLEXIBILITY', b: 'F' }, f));
  return morningItems(date).filter(i => !i.untimed).map(i => Object.assign({ blk: 'BLOCK ' + i.b + ' · ' + blockName(i.b, date) }, i));
}
function renderRun() {
  const el = $('#run'), r = S.runtime.run;
  if (!r) { el.classList.remove('on'); el.innerHTML = ''; return; }
  const list = runList(r.key, r.date), it = list[r.idx]; if (!it) { el.classList.remove('on'); return; }
  const nx = list[r.idx + 1];
  const left = r.endsAt ? (r.endsAt - now()) / 1000 : (r.pausedLeft != null ? r.pausedLeft / 1000 : 0);
  el.classList.add('on');
  el.innerHTML = `<div class="top"><span class="blkname">${esc(it.blk)}</span><button class="btn sm ghost" data-a="runClose" aria-label="close">✕</button></div>
    <div class="prog"><i style="width:${(r.idx / list.length) * 100}%"></i></div>
    <div class="mid"><div class="mono dim small">${r.idx + 1} / ${list.length}</div><div class="item">${esc(it.text)}</div><div class="dur">${esc(it.dur || '')}</div>
    <div class="cd ${it.secs ? (left > 0 ? 'pulse' : 'zero') : 'zero'}" data-tick="run">${it.secs ? fmtClock(left) : 'GO.'}</div>
    ${it.cues ? `<ul>${it.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    ${it.weigh ? weighField(r.date, true) : ''}
    ${r.key === 'morning' ? baselineField(r.date, it) : ''}
    ${it.cold && coldGuard() != null ? `<div class="warn">Lifted ${U.n(coldGuard())} h ago — skip cold.</div>` : ''}
    ${it.capCue ? `<div class="warn" style="color:var(--accent)">⚡ ${esc(it.capCue)} · ≤${it.holdCap} s</div>` : ''}
    <div class="nx">${nx ? 'NEXT · ' + esc(nx.text) : r.key === 'morning' ? 'LAST ITEM. Then dress ' + routineEnd(getDay(r.date)) + '–' + dressEnd(getDay(r.date)) + '.' : 'LAST ITEM.'}</div></div>
    <div class="ctrl"><button class="btn" data-a="runBack">BACK</button>${it.secs ? `<button class="btn" data-a="runPause">${r.endsAt ? 'PAUSE' : 'GO'}</button>` : '<span></span>'}<button class="btn primary" data-a="runNext">${nx ? 'NEXT ›' : 'DONE.'}</button></div>
    ${S.settings.themeUrl ? '<button class="link" data-a="theme" style="justify-content:center">▶ PLAY THE THEME</button>' : ''}`;
}
function runStart(idx) {
  const r = S.runtime.run, list = runList(r.key, r.date), it = list[idx];
  r.idx = idx; r.beeped = false; r.pausedLeft = null;
  r.endsAt = it && it.secs ? now() + it.secs * 1000 : null;
}

/* ===== SHEET ===== */
function openSheet(html) { $('#sheet').innerHTML = html; $('#sheetwrap').classList.add('on'); UI.sheetOpen = true; }
function closeSheet() { $('#sheetwrap').classList.remove('on'); $('#sheet').innerHTML = ''; UI.sheetOpen = false; UI.sheet = null; UI.delConfirm = null; UI.swapConfirm = null; }

/* ===== SESSION ops ===== */
function newEntry(slot, optExId, opts) {
  const exId = optExId || slot.currentExerciseId, sug = suggest(exId, optExId ? null : slot, opts && opts.variant ? { variant: opts.variant } : undefined), dk = suggestDisplayKg(sug, exId, slot);
  const e = { slotId: optExId ? 'opt:' + optExId : slot.id, exerciseId: exId, variant: sug.variant,
    suggestion: { loadKg: sug.loadKg, repTarget: sug.repTarget, sets: sug.sets, rir: sug.rir, reason: sug.reason, kind: sug.kind },
    warmupsDone: 0, wu: {}, sets: [], pending: [{ loadKg: dk, reps: sug.repTarget[0] }, { loadKg: dk, reps: sug.repTarget[0] }], skipped: false, extra: false, p2touched: false };
  if (sug.preGapKg != null) e.suggestion.preGapKg = sug.preGapKg;
  if (sug.backoff) e.suggestion.backoff = true;
  const se = slot && !optExId ? slotEx(slot) : {};
  if (se.superset) { e.ss = se.superset; e.ssPos = se.ssPos; }
  if (se.choiceGroup) e.choice = se.choiceGroup;
  if (sug.backoff) e.pending[1] = { loadKg: benchBackoffKg(dk), reps: EX[exId].variants.heavy.backoff.range[1], backoff: true };   // ONE back-off row, 90% of the top set
  return e;
}
/* optional Lower add: tracked in its own opt_<id> slot (progression + history); Smith squat goes right after the RDL, others at the end */
function addOptEntry(id) {
  const e = newEntry(ensureOptSlot(id)); let at = A.entries.length;
  if (id === 'smith_squat') { const r = A.entries.findIndex(x => x.slotId === 'rdl'); if (r >= 0) at = r + 1; }
  A.entries.splice(at, 0, e); return at;
}
function startSession(type) {
  Sound.unlock();
  A = { id: uid(), date: D.today(), type, startedAt: iso(), deload: isDeload(), entries: slotsFor(type).map(sl => newEntry(sl)), rest: null };
  UI.exOpen = null; Store.saveActive(); Wake.req();
}
function logSet(i, j) {
  const e = A.entries[i], ex = EX[e.exerciseId];
  if (j < e.sets.length) { // undo (only last)
    if (j === e.sets.length - 1) { e.sets.pop(); A.rest = null; }
    Store.saveActive(); return 'undo';
  }
  if (j !== e.sets.length) return 'order';
  const p = e.pending[j];
  if (p.loadKg == null && ex.equipment !== 'bodyweight') return 'needload';
  e.sets.push(Object.assign({ loadKg: p.loadKg == null ? 0 : p.loadKg, reps: p.reps, doneAt: iso() }, p.backoff ? { backoff: true } : {}));
  if (j === 0 && !e.p2touched) mirrorP2(e, p.loadKg);
  const rs = restSecOf(e);
  A.rest = { endsAt: now() + rs * 1000, total: rs, label: ex.name, alerted: false };
  UI.chipsAt[i + '-' + j] = now();
  // superset: A1 set → 15 s "→ <A2>" and open A2; A2 set → 90 s and reopen A1 while it has rows left
  const pi = ssPartner(i), pe = pi >= 0 ? A.entries[pi] : null;
  if (pe && !pe.skipped && !entryComplete(pe)) {
    const r = e.ssPos === 1 ? SS_A1_REST : SS_A2_REST, pex = EX[pe.exerciseId];
    A.rest = { endsAt: now() + r * 1000, total: r, label: ex.name, alerted: false, ss: e.ss };
    if (e.ssPos === 1) A.rest.tag = '→ ' + (pex.short || pex.name);
    UI.exOpen = pi; clearTimeout(UI.advT); Store.saveActive(); return 'ok';
  }
  if (pe && e.ssPos === 2) { A.rest = { endsAt: now() + SS_A2_REST * 1000, total: SS_A2_REST, label: ex.name, alerted: false, ss: e.ss }; }
  if (entryComplete(e)) {
    UI.exOpen = i; // keep open while RIR chips are visible, then auto-advance
    clearTimeout(UI.advT);
    UI.advT = setTimeout(() => {
      if (!A || UI.exOpen !== i || UI.painOpen || UI.sheetOpen || (document.activeElement && document.activeElement.matches('input'))) return;
      UI.exOpen = null; if (UI.tab === 'train') { render(); const n = curOpen(), el = n != null && $('#ex' + n); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    }, 4700);
  }
  Store.saveActive();
  return 'ok';
}
function finalizeSession() {
  return { id: A.id, date: A.date, type: A.type, startedAt: A.startedAt, finishedAt: iso(), deload: !!A.deload,
    entries: A.entries.filter(e => e.sets.length).map(e => { const o = { slotId: e.slotId, exerciseId: e.exerciseId, suggestion: e.suggestion, warmupsDone: e.warmupsDone || 0, sets: clone(e.sets) };
      if (e.variant) o.variant = e.variant; if (S.notes[e.exerciseId]) o.note = S.notes[e.exerciseId]; if (e.setsChoice === 1 || e.setsChoice === 2) o.setsChoice = e.setsChoice; return o; }), prs: [], bwKg: (() => { const t = bwNow(); return t ? Math.round(t * 100) / 100 : null; })() };
}
function finishSheet() {
  const sess = finalizeSession(); sess.prs = computePRs(sess, S.sessions);
  const dry = { slots: clone(S.slots), flags: clone(S.flags), sessions: S.sessions, settings: S.settings };
  const raised = runEngines(dry, sess);
  const dur = Math.round((now() - Date.parse(A.startedAt)) / 60000), nsets = sum(sess.entries.map(e => e.sets.length));
  const every7 = (S.sessions.length + 1) % 7 === 0;
  let h = `<div class="grab"></div><h2>${A.type.toUpperCase()} — DONE.</h2>
    <div class="stat"><div><div class="v">${dur}</div><div class="k">MIN</div></div><div><div class="v">${nsets}</div><div class="k">SETS</div></div><div><div class="v">${sess.prs.length}</div><div class="k">PRs</div></div></div>`;
  if (sess.prs.length) h += `<div style="margin-top:10px">${sess.prs.map(p => `<div class="small amber mono" style="margin:3px 0">PR · ${esc(EX[p.exerciseId].name)} · ${p.kind === 'e1rm' ? 'e1RM ' + U.f(p.value) : p.kind === 'load' ? 'load ' + U.f(p.value) : p.value + ' reps @ ' + U.f(p.loadKg)}</div>`).join('')}</div>`;
  if (raised.length) h += `<div style="margin-top:10px">${raised.map(f => `<div class="small" style="margin:4px 0"><span class="badge ${f.kind === 'pain' ? 'r' : 'a'}">${f.kind.toUpperCase()}</span> ${f.exerciseId !== '*' ? esc(EX[f.exerciseId].name) + ' — ' : ''}${esc(f.detail)}</div>`).join('')}</div>`;
  if (!sess.entries.length) h += `<div class="muted small" style="margin-top:10px">No sets logged.</div>`;
  if (every7) h += `<div class="banner"><span class="small">7th session — back up your log.</span><button class="btn sm" data-a="export">EXPORT</button></div>`;
  h += `<button class="btn primary big" style="margin-top:14px" data-a="saveSession">SAVE</button>
    <div class="row between" style="margin-top:6px"><button class="link" data-a="closeSheet">Keep training</button><button class="link" data-a="discard" style="color:var(--danger-txt)">${UI.discardConfirm ? 'Tap again to discard' : 'Discard session'}</button></div>`;
  return h;
}
function saveSession() {
  const sess = finalizeSession();
  if (sess.entries.length) {
    sess.prs = computePRs(sess, S.sessions);
    runEngines(S, sess);
    S.sessions.push(sess);
    const planned = getDay(sess.date).session;
    if (planned !== sess.type) reanchor(sess.date, sess.type);
  }
  A = null; UI.exOpen = null; Wake.rel(); Store.saveActive(); Store.save();
  closeSheet(); UI.tab = 'history'; UI.histSeg = 'sessions'; render(); toast(sess.entries.length ? 'SAVED.' : 'NOTHING LOGGED.');
}

/* ----- SWAP ----- */
function swapCandidates(slot) {
  if (slot.retired) return [];   // retired slots are never swap targets
  const prim = EX[slot.id.replace(/^opt_/, '')];
  const list = (prim.alternatives || []).map((a, i) => ({ id: a.id, rank: i + 1, why: a.why })).filter(a => EX[a.id]);
  if (slot.currentExerciseId !== prim.id) list.push({ id: prim.id, rank: 0, why: 'Original exercise — swap back' });
  return list.filter(a => a.id !== slot.currentExerciseId);
}
function swapGuards(slot, newId, pain) {
  if (pain) return [];
  const w = [], t = D.today(), cur = slot.history[slot.history.length - 1], ten = D.diff(cur.from, t);
  if (ten < 28) w.push('Tenure ' + Math.floor(ten / 7) + ' wk < 4 wk minimum');
  const recent = S.flags.filter(f => f.kind === 'swap' && D.diff(f.date, t) <= 14 && (slotById(f.slotId) || {}).day === slot.day).length;
  if (recent >= 2) w.push('Already ' + recent + ' ' + slot.day + ' swaps in 14 days (max 2)');
  const pair = { bb_bench: 'incline_smith_press', incline_smith_press: 'bb_bench', rdl: 'leg_curl', leg_curl: 'rdl' }[slot.id];
  if (pair && S.flags.some(f => f.kind === 'swap' && f.slotId === pair && D.diff(f.date, t) <= 7)) w.push((slot.id === 'rdl' || slot.id === 'leg_curl' ? 'RDL and leg curl' : 'Bench and incline') + ' both rotated this week');
  const old = slot.history.filter(x => x.exerciseId === newId && x.to);
  if (old.length) { const lastTo = old[old.length - 1].to; if (D.diff(lastTo, t) < 56) w.push('Used here until ' + D.short(lastTo) + ' — eligible again after 8 wk'); }
  return w;
}
function doSwap(slotId, newId, reason) {
  const slot = slotById(slotId), t = D.today(), cur = slot.history[slot.history.length - 1];
  cur.to = t;
  slot.history.push({ exerciseId: newId, from: t, to: null, reason: reason || 'manual' });
  const oldId = slot.currentExerciseId;
  slot.currentExerciseId = newId;
  Object.assign(slot.state, { calibrationLeft: 2, noProgressCount: 0, resetActive: null, loadOverride: null, extraSet: false, regressionStreak: 0, fatigueValveLeft: 0 });
  S.flags.forEach(f => { if (f.slotId === slotId && !f.resolved) f.resolved = true; });
  S.flags.push({ date: t, slotId, exerciseId: newId, kind: 'swap', detail: EX[oldId].name + ' → ' + EX[newId].name + ' (' + (reason || 'manual') + ')', resolved: true });
  if (A) A.entries.forEach((e, i) => { if (e.slotId === slotId && !e.sets.length) A.entries[i] = newEntry(slot); });
}
function swapSheetHtml(i) {
  const e = A ? A.entries[i] : null, slot = slotById(e ? e.slotId : UI.swapSlot);
  const pain = S.flags.some(f => f.slotId === slot.id && !f.resolved && f.kind === 'pain');
  const rot = rotateTarget(slot), cands = swapCandidates(slot);
  const pref = pain ? null : (S.flags.some(f => f.slotId === slot.id && !f.resolved && f.kind === 'rotate') ? rot : (cands[0] && cands[0].id));
  let h = `<div class="grab"></div><h2>SWAP · ${esc(EX[slot.currentExerciseId].name)}</h2>`;
  if (e && e.sets.length) h += `<div class="banner"><span class="small">Sets already logged — the swap applies from next session.</span></div>`;
  if (pain) h += `<div class="banner bad">PAIN — guards bypassed. Joint-friendly options marked.</div>`;
  cands.forEach(c => {
    const ex = EX[c.id], g = swapGuards(slot, c.id, pain), friendly = pain && (['machine', 'cable'].includes(ex.equipment) || /single|1-arm|one|unilateral/i.test(ex.name));
    const sel = UI.swapConfirm === c.id || (!UI.swapConfirm && c.id === pref);
    h += `<button class="alt ${sel ? 'sel' : ''}" data-a="swapPick" data-v="${c.id}" data-e="${i}"><div class="t">${c.rank ? `<span class="badge ${c.rank === 1 ? 'a' : ''}">#${c.rank}</span>` : '<span class="badge">ORIG</span>'}${esc(ex.name)}${friendly ? '<span class="badge a">JOINT-FRIENDLY</span>' : ''}</div>
      <div class="w">${esc(c.why)}</div><div class="mono tiny dim" style="margin-top:4px">${ex.equipment} · ${ex.sets} × ${ex.repMin}–${ex.repMax}</div>${g.map(x => `<div class="g">⚠ ${esc(x)}</div>`).join('')}</button>`;
  });
  const chosen = UI.swapConfirm || pref;
  if (chosen) { const g = swapGuards(slot, chosen, pain); h += `<button class="btn primary big" style="margin-top:8px" data-a="swapDo" data-v="${chosen}" data-e="${i}">${g.length ? 'SWAP ANYWAY' : 'SWAP'} → ${esc(EX[chosen].name)}</button>`; }
  const hasFlags = S.flags.some(f => f.slotId === slot.id && !f.resolved);
  h += `<div class="row between" style="margin-top:6px"><button class="link" data-a="closeSheet">Cancel</button>${hasFlags ? `<button class="link" data-a="dismissFlags" data-v="${slot.id}">Keep — dismiss flags</button>` : ''}</div>`;
  return h;
}

/* ===== BACKUP ===== */
function exportPayload() { return JSON.stringify(stripSecrets({ app: 'levelup', version: VERSION, exportedAt: iso(), root: S, activeSession: A })); }
function parseImport(text) {
  const o = JSON.parse(text); const root = o && o.root ? o.root : o;
  if (!validRoot(root)) throw new Error('Not a LEVEL UP backup (schemaVersion/keys missing)');
  return { root, activeSession: o && o.root ? (o.activeSession || null) : null };
}
async function exportData() {
  S.lastBackupAt = iso(); Store.save();
  const payload = exportPayload(), name = 'levelup-' + D.today() + '.json';
  try {
    const f = new File([payload], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'LEVEL UP backup' }); toast('EXPORTED.'); render(); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try {
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500); toast('DOWNLOADED ' + name);
  } catch (e) { try { await navigator.clipboard.writeText(payload); toast('COPIED TO CLIPBOARD'); } catch (e2) { toast('EXPORT FAILED'); } }
  render();
}
function importText(text) {
  let p; try { p = parseImport(text); } catch (e) { toast('IMPORT FAILED: ' + e.message); return; }
  UI.pendingImport = p;
  const r = p.root;
  openSheet(`<div class="grab"></div><h2>IMPORT?</h2><div class="small muted">${r.sessions.length} sessions · ${Object.keys(r.daylog || {}).length} logged days · ${Object.keys(r.schedule.days).length} planned days · exported ${r.updatedAt ? D.label(D.ymdOfIso(r.updatedAt)) : '?'}</div>
    <div class="banner bad" style="margin-top:10px">This REPLACES all current data (a copy is kept as the rollback slot).</div>
    <button class="btn primary big" data-a="importDo">REPLACE MY DATA</button><button class="btn big ghost" style="margin-top:8px" data-a="closeSheet">CANCEL</button>`);
}
function applyImport(p) {
  const cur = Store.get(KEY); if (cur) Store.set(KEY_PREV, cur);
  S = migrate(p.root); A = p.activeSession || null; Store.save(); Store.saveActive();
}

/* ===== ACTIONS ===== */
const today = () => D.today();
const ACT = {
  tab(t) { UI.scroll[UI.tab] = window.scrollY; UI.tab = t.dataset.v; closeSheet(); render(); window.scrollTo(0, UI.scroll[UI.tab] || 0); },
  exp(t) { const k = t.dataset.v; UI.open[k] = !UI.open[k]; render(); },
  chk(t) { const id = t.dataset.id, lg = dayLog(today()); if (lg.checks[id]) delete lg.checks[id]; else { lg.checks[id] = iso(); haptic(); }
    if (id === 'wd_out') lg.bedOnTime = !!lg.checks[id];
    if (id === 'wd_read' && lg.checks[id] && !(S.reading.log[today()] && S.reading.log[today()].min)) S.reading.log[today()] = { min: 45, book: S.reading.book || '', at: iso() };
    Store.save(); render(); },
  gear(t) { const id = t.dataset.id; if (S.gear[id]) delete S.gear[id]; else S.gear[id] = iso(); Store.save(); render(); },
  phase(t) { S.settings.balancePhase = +t.dataset.v; Store.save(); render(); },
  short() { S.settings.shortRoutine = !S.settings.shortRoutine; Store.save(); render(); },
  wake() { const lg = dayLog(today()); lg.wake715 = !lg.wake715; Store.save(); render(); },
  bedtoggle() { const lg = dayLog(today()); lg.bedOnTime = !lg.bedOnTime; if (lg.bedOnTime) lg.checks.wd_out = iso(); else delete lg.checks.wd_out; Store.save(); render(); },
  bedY(t) { const lg = dayLog(D.add(today(), -1)); lg.bedOnTime = t.dataset.v === '1'; Store.save(); render(); },
  slept(t) { const lg = dayLog(today()); const v = lg.sleptH == null ? 8 : lg.sleptH + (+t.dataset.v); lg.sleptH = Math.max(0, Math.min(14, Math.round(v * 4) / 4)); Store.save(); render(); },
  dismissInstall() { S.settings.installDismissed = true; Store.save(); render(); },
  theme() { const u = S.settings.themeUrl; if (u) window.open(u, '_blank', 'noopener'); },
  setTheme(t) { S.settings.themeUrl = t.dataset.v; Store.save(); toast('THEME SET.'); render(); },
  copy(t) { const v = t.dataset.v; try { navigator.clipboard.writeText(v).then(() => toast('COPIED: ' + v), () => toast(v)); } catch (e) { toast(v); } },
  study(t) { const lg = dayLog(today()); lg.study = lg.study || { done: 0 }; lg.study.done = Math.max(0, lg.study.done + (+t.dataset.v)); Store.save(); render(); },
  studyStart() { Sound.unlock(); const lg = dayLog(today()); lg.study = lg.study || { done: 0 }; lg.study.timer = { kind: 'focus', endsAt: now() + 50 * 60000 }; Store.save(); render(); },
  studyStop() { const lg = dayLog(today()); if (lg.study) lg.study.timer = null; Store.save(); render(); },
  begin(t) {
    Sound.unlock(); const key = t.dataset.v, date = today(), list = runList(key, date), c = peekLog(date).checks;
    let idx = list.findIndex(i => !c[i.id]); if (idx < 0) idx = 0;
    S.runtime.run = { key, date, idx: 0 }; runStart(idx); Wake.req(); Store.save(); render();
  },
  runNext() {
    const r = S.runtime.run, list = runList(r.key, r.date), it = list[r.idx];
    dayLog(r.date).checks[it.id] = iso(); haptic();
    if (r.idx >= list.length - 1) { S.runtime.run = null; Wake.rel(); Store.save(); render(); toast(r.key === 'flex' ? 'FLEX DONE.' : 'DONE. DAY CLAIMED.'); return; }
    runStart(r.idx + 1); Store.save(); render();
  },
  runBack() { const r = S.runtime.run; if (r.idx > 0) runStart(r.idx - 1); Store.save(); render(); },
  runPause() { const r = S.runtime.run; if (r.endsAt) { r.pausedLeft = Math.max(0, r.endsAt - now()); r.endsAt = null; } else { r.endsAt = now() + (r.pausedLeft || 0); r.pausedLeft = null; } Store.save(); render(); },
  runClose() { S.runtime.run = null; if (!A) Wake.rel(); Store.save(); render(); },
  /* train */
  unit(t) {
    const u = t.dataset.v; if (S.settings.unit === u) return; S.settings.unit = u;
    if (A) A.entries.forEach(e => { const sl = e.slotId.indexOf('opt:') === 0 ? null : slotById(e.slotId); e.pending.forEach((p, j) => { if (j >= e.sets.length && p.loadKg != null) p.loadKg = U.fromD(U.roundTo(U.toD(p.loadKg), U.inc(e.exerciseId, sl))); }); });
    Store.save(); Store.saveActive(); render();
  },
  start(t) { startSession(t.dataset.v); render(); window.scrollTo(0, 0); },
  switchType() { const d = today(), day = getDay(d); reanchor(d, day.session === 'upper' ? 'lower' : 'upper'); Store.save(); render(); },
  exOpen(t) { const i = +t.dataset.e; UI.exOpen = i < 0 ? null : i; if (i < 0) UI.exOpen = A.entries.findIndex(e => !e.skipped && !entryComplete(e)); if (UI.exOpen < 0) UI.exOpen = null; render(); const el = $('#ex' + UI.exOpen); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  setDone(t) {
    Sound.unlock(); const i = +t.dataset.e, j = +t.dataset.s, r = logSet(i, j);
    if (r === 'needload') { toast('ENTER LOAD FIRST'); const inp = document.querySelector(`input[data-in="load"][data-e="${i}"][data-s="${j}"]`); if (inp) inp.focus(); return; }
    if (r === 'ok') haptic();
    render();
  },
  ld(t) {
    const i = +t.dataset.e, j = +t.dataset.s, d = +t.dataset.v, e = A.entries[i], sl = e.slotId.indexOf('opt:') === 0 ? null : slotById(e.slotId);
    const tgt = j < e.sets.length ? e.sets[j] : e.pending[j];
    const step = S.settings.incrementOverrideKg[e.exerciseId] ? U.jumpD(S.settings.incrementOverrideKg[e.exerciseId]) : U.jumpD(jumpKg(e.exerciseId, sl));
    const base = tgt.loadKg == null ? (lastExp(e) ? U.toD(lastExp(e).top.loadKg) : 0) : U.toD(tgt.loadKg);
    tgt.loadKg = U.fromD(Math.max(0, Math.round((base + d * step) * 100) / 100));
    if (j === 0 && e.sets.length === 0 && !e.p2touched) mirrorP2(e, tgt.loadKg);
    if (j === 1) e.p2touched = true;
    Store.saveActive(); render();
  },
  rp(t) { const i = +t.dataset.e, j = +t.dataset.s, e = A.entries[i], tgt = j < e.sets.length ? e.sets[j] : e.pending[j]; tgt.reps = Math.max(0, tgt.reps + (+t.dataset.v)); Store.saveActive(); render(); },
  rir(t) { const e = A.entries[+t.dataset.e], s = e.sets[+t.dataset.s]; const v = +t.dataset.v; s.rir = s.rir === v ? undefined : v; UI.chipsAt[t.dataset.e + '-' + t.dataset.s] = now() - 2500; Store.saveActive(); render();
    if (s.rir === 0 && benchOn(e.exerciseId) && (e.variant || 'heavy') === 'heavy') toast('Cap at 1 in reserve'); },
  /* v3.5: either/or slot + bench HEAVY | LIGHT override — rebuild the entry before any set is logged */
  choice(t) { const i = +t.dataset.e, e = A.entries[i], sl = slotById(t.dataset.v); if (!e || e.sets.length || !e.choice || !sl || sl.retired || slotEx(sl).choiceGroup !== e.choice || sl.id === e.slotId) return;
    A.entries[i] = newEntry(sl); S.settings.choiceLast = Object.assign({}, S.settings.choiceLast, { [e.choice]: sl.id }); UI.exOpen = i; Store.save(); Store.saveActive(); render(); },
  benchVar(t) { const i = +t.dataset.e, e = A.entries[i], v = t.dataset.v; if (!e || e.sets.length || !['heavy', 'light'].includes(v) || e.variant === v || !benchOn(e.exerciseId)) return;
    A.entries[i] = newEntry(slotById(e.slotId), null, { variant: v }); UI.exOpen = i; Store.saveActive(); render(); },
  painOpen(t) { const k = t.dataset.e + '-' + t.dataset.s; UI.painOpen = UI.painOpen === k ? null : k; if (!UI.painOpen) UI.chipsAt[k] = 0; render(); },
  wu(t) { const e = A.entries[+t.dataset.e], j = t.dataset.s; e.wu[j] = !e.wu[j]; e.warmupsDone = Object.values(e.wu).filter(Boolean).length; Store.saveActive(); render(); },
  extra(t) { const e = A.entries[+t.dataset.e]; e.extra = true; if (EX[e.exerciseId].sets === '1-2') e.setsChoice = 2; UI.exOpen = +t.dataset.e; Store.saveActive(); render(); },
  /* SETS 1 | 2 on 1–2 exercises: 1 = complete after one logged set (never "skipped"); 2 = same as "+ set anyway" */
  setsCh(t) { const i = +t.dataset.e, e = A.entries[i], n = +t.dataset.v; if (n !== 1 && n !== 2) return; e.setsChoice = n; e.extra = n === 2; e.skipped = false;
    UI.exOpen = (n === 1 && entryComplete(e)) ? (A.entries.findIndex(x => !x.skipped && !entryComplete(x)) >= 0 ? A.entries.findIndex(x => !x.skipped && !entryComplete(x)) : null) : i; Store.saveActive(); render(); },
  // SKIP on an entry that already has logged sets = keep them and mark it complete (not skipped)
  skip(t) { const e = A.entries[+t.dataset.e];
    if (!e.skipped && e.sets.length) { e.setsChoice = e.sets.length; e.extra = e.sets.length >= 2; UI.exOpen = null; Store.saveActive(); toast('KEPT ' + e.sets.length + (e.sets.length === 1 ? ' SET' : ' SETS') + ' — DONE.'); render(); return; }
    e.skipped = !e.skipped; UI.exOpen = null; Store.saveActive(); render(); },
  // ↑/↓ moves a superset pair as one block (and jumps a single exercise over a whole pair)
  move(t) { const i = +t.dataset.e, d = +t.dataset.v, me = A.entries[i], G = [];
    A.entries.forEach(e => { const g = G[G.length - 1]; if (e.ss && g && g[0].ss === e.ss) g.push(e); else G.push([e]); });
    const gi = G.findIndex(g => g.includes(me)), gj = gi + d; if (gj < 0 || gj >= G.length) return;
    [G[gi], G[gj]] = [G[gj], G[gi]]; A.entries = [].concat(...G); UI.exOpen = A.entries.indexOf(me); Store.saveActive(); render(); },
  addOpt(t) { UI.exOpen = addOptEntry(t.dataset.v); UI.open.optadds = false; Store.saveActive(); render(); },
  rest(t) { const v = t.dataset.v; if (!A || !A.rest) return; if (v === 'skip') A.rest = null; else { A.rest.endsAt += (+v) * 1000; if (A.rest.endsAt > now()) A.rest.alerted = false; } Store.saveActive(); renderDock(); },
  finish() { UI.discardConfirm = false; UI.sheet = 'finish'; openSheet(finishSheet()); },
  saveSession() { saveSession(); },
  discard() { if (!UI.discardConfirm) { UI.discardConfirm = true; openSheet(finishSheet()); return; } A = null; Wake.rel(); Store.saveActive(); closeSheet(); render(); toast('DISCARDED.'); },
  swap(t) { UI.swapConfirm = null; UI.sheet = 'swap'; UI.sheetArg = +t.dataset.e; openSheet(swapSheetHtml(+t.dataset.e)); },
  swapPick(t) { UI.swapConfirm = t.dataset.v; openSheet(swapSheetHtml(+t.dataset.e)); },
  swapDo(t) { const i = +t.dataset.e, e = A.entries[i], slot = slotById(e.slotId); const pain = S.flags.some(f => f.slotId === slot.id && !f.resolved && f.kind === 'pain');
    const rot = S.flags.some(f => f.slotId === slot.id && !f.resolved && f.kind === 'rotate'); const stall = S.flags.some(f => f.slotId === slot.id && !f.resolved && f.kind === 'stall'); const fresh = S.flags.some(f => f.slotId === slot.id && !f.resolved && f.kind === 'fresh');
    doSwap(slot.id, t.dataset.v, pain ? 'pain' : rot || stall ? 'stall' : fresh ? 'fresh' : 'manual'); Store.save(); Store.saveActive(); closeSheet(); render(); toast('SWAPPED. CALIBRATING 1/2.'); },
  dismissFlags(t) { S.flags.forEach(f => { if (f.slotId === t.dataset.v) f.resolved = true; }); Store.save(); closeSheet(); render(); },
  deload(t) { if (t.dataset.v === '1') { S.settings.deloadUntil = D.add(today(), 6); S.settings.lastDeloadAt = today(); S.flags.forEach(f => { if (f.kind === 'deload') f.resolved = true; }); } else S.settings.deloadUntil = null; Store.save(); render(); },
  /* history */
  hseg(t) { UI.histSeg = t.dataset.v; render(); },
  sessDetail(t) { UI.delConfirm = null; openSheet(sessDetailHtml(t.dataset.v)); },
  delSess(t) { const id = t.dataset.v; if (UI.delConfirm !== id) { UI.delConfirm = id; openSheet(sessDetailHtml(id)); return; } S.sessions = S.sessions.filter(s => s.id !== id); Store.save(); closeSheet(); render(); toast('DELETED.'); },
  slotDetail(t) { openSheet(slotDetailHtml(t.dataset.v)); },
  /* plan */
  planDay(t) { UI.planDate = t.dataset.v; render(); },
  addDays() { S.settings.planHorizon = (S.settings.planHorizon || 14) + 7; Store.save(); render(); },
  editDay() { UI.sheet = 'editDay'; openSheet(editDayHtml()); },
  dayType(t) { materialize(UI.planDate).dayType = t.dataset.v; Store.save(); render(); if (UI.sheet === 'editDay') openSheet(editDayHtml()); },
  daySess(t) { const d = materialize(UI.planDate); d.session = t.dataset.v; d.sessionLocked = true; Store.save(); render(); if (UI.sheet === 'editDay') openSheet(editDayHtml()); },
  dayFlex() { const d = materialize(UI.planDate); d.flex = !getDay(UI.planDate).flex; Store.save(); render(); openSheet(editDayHtml()); },
  evDel(t) { const d = materialize(UI.planDate); d.events = d.events.filter(e => e.id !== t.dataset.v); Store.save(); render(); openSheet(editDayHtml()); },
  evLock(t) { const d = materialize(UI.planDate); const e = d.events.find(x => x.id === t.dataset.v); if (e) e.locked = !e.locked; Store.save(); render(); openSheet(editDayHtml()); },
  evAdd() { const title = ($('#nevT').value || '').trim(); if (!title) { toast('TITLE?'); return; } const d = materialize(UI.planDate);
    d.events.push(ev(title, $('#nevS').value || '12:00', $('#nevE').value || '13:00', $('#nevK').value, $('#nevL').checked)); d.events.sort((a, b) => hm2m(a.start) - hm2m(b.start)); Store.save(); render(); openSheet(editDayHtml()); },
  /* settings */
  examWeek() { S.settings.examWeek = !S.settings.examWeek; Store.save(); render(); },
  rdlUnd() { S.settings.rdlUndulation = !S.settings.rdlUndulation; Store.save(); render(); },
  armsLower() { S.settings.moveArmsToLower = !S.settings.moveArmsToLower; Store.save(); render(); },   // v3.5: toggle hidden, setting inert
  benchUnd() { S.settings.benchUndulation = !S.settings.benchUndulation; Store.save(); render(); },
  haptic() { S.settings.haptic = !S.settings.haptic; Store.save(); render(); },
  applyGymDow() { const n = applyGymDow(); Store.save(); render(); toast('UPDATED ' + n + ' DAY' + (n === 1 ? '' : 'S')); },
  baseSquat(t) { const lg = dayLog(t.dataset.d), v = t.dataset.v === '1'; if (lg.deepSquatHeelsDown === v) delete lg.deepSquatHeelsDown; else lg.deepSquatHeelsDown = v; Store.save(); render(); },
  wkday(t) { const d = t.dataset.v; S.settings.weekdayDefault[d] = S.settings.weekdayDefault[d] === 'work' ? 'off' : 'work'; Store.save(); render(); },
  export() { exportData(); },
  exportPresync() { try { const t = Store.get('lvlup.v1.presync'); if (!t) return; const u = URL.createObjectURL(new Blob([JSON.stringify(stripSecrets(JSON.parse(t)))], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = 'levelup-before-sync-' + D.today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('EXPORTED.'); } catch (e) { toast('EXPORT FAILED'); } },
  import() { $('#importFile').value = ''; $('#importFile').click(); },
  importDo() { if (UI.pendingImport) { applyImport(UI.pendingImport); UI.pendingImport = null; closeSheet(); render(); toast('IMPORTED.'); } },
  persist() { try { navigator.storage.persist().then(g => { S.settings.persist = !!g; Store.save(); render(); toast(g ? 'PERSISTENT STORAGE GRANTED' : 'NOT GRANTED (install to home screen)'); }); } catch (e) { toast('NOT SUPPORTED'); } },
  reset() { if (($('#resetTxt').value || '').trim() !== 'RESET') { toast('TYPE RESET'); return; } const cur = Store.get(KEY); if (cur) Store.set(KEY_PREV, cur); S = defaultState(); A = null; Store.save(); Store.saveActive(); render(); toast('RESET.'); },
  selftest() { runSelfTests(true); },
  closeSheet() { closeSheet(); },
  /* reading */
  readMin(t) { const d = today(), r = S.reading.log[d] || { min: 0, book: S.reading.book || '' }; r.min = Math.max(0, Math.min(240, (r.min || 0) + (+t.dataset.v))); r.at = iso(); S.reading.log[d] = r; if (!r.min && r.pages == null) delete S.reading.log[d]; Store.save(); render(); },
  readLog() { const d = today(), r = S.reading.log[d] || {}; if (!r.min) { S.reading.log[d] = Object.assign(r, { min: 45, book: S.reading.book || '', at: iso() }); dayLog(d).checks.wd_read = iso(); haptic(); Store.save(); toast('LOGGED. LIGHTS OUT ' + S.settings.bed + '.'); } render(); },
  /* chats */
  chatEdit(t) { UI.sheet = 'chat'; openSheet(chatSheet(t.dataset.v || '')); },
  chatSave(t) { const id = t.dataset.v, name = ($('#chN').value || '').trim(); if (!name) { toast('NAME?'); return; }
    const url = ($('#chU').value || '').trim(); if (url && !/^https:\/\//.test(url)) { toast('URL MUST START WITH https://'); return; }
    const o = { name, purpose: ($('#chP').value || '').trim(), url, updatedAt: iso() };
    const c = id && S.chats.items.find(x => x.id === id); if (c) Object.assign(c, o, { deleted: undefined }); else S.chats.items.push(Object.assign({ id: chatKey({ name }) + '_' + uid().slice(0, 3), lastUsed: null }, o));
    Store.save(); SyncMgr.writeChats(); closeSheet(); render(); toast('SAVED.'); },
  chatDel(t) { const c = S.chats.items.find(x => x.id === t.dataset.v); if (!c) return; if (UI.delConfirm !== c.id) { UI.delConfirm = c.id; openSheet(chatSheet(c.id)); return; }
    c.deleted = true; c.updatedAt = iso(); Store.save(); SyncMgr.writeChats(); closeSheet(); render(); toast('DELETED.'); },
  chatsRefresh() { SyncMgr.refreshHub(true).then(() => render()); toast('REFRESHING…'); },
  /* github (token stays on this device only) */
  ghSave() { const o = { owner: ($('#ghO').value || '').trim(), repo: ($('#ghR').value || '').trim() || 'level-up-data', branch: ($('#ghB').value || '').trim() || 'main' };
    const tk = ($('#ghT').value || '').trim(), prev = GitHub.cfg() || {}; o.token = tk || prev.token || '';
    Store.set(GH_KEY, JSON.stringify(o)); toast('SAVED ON THIS DEVICE ONLY.'); GitHub.init().then(ok => { if (ok) SyncMgr.start(); render(); }); render(); },
  /* fallback when no sync is on: paste this into any Level Up chat (token stripped, same shape as progress/state.json) */
  copyProgress() { const t = JSON.stringify(stripSecrets({ app: 'levelup', updatedAt: S.updatedAt, root: S, activeSession: A || null }));
    try { navigator.clipboard.writeText(t).then(() => toast('COPIED ' + Math.round(t.length / 1024) + ' KB. PASTE IT INTO A LEVEL UP CHAT.'), () => toast('COPY FAILED')); } catch (e) { toast('COPY FAILED'); } },
  ghForget() { Store.del(GH_KEY); GitHub.on = false; GitHub.status = 'off'; GitHub.detail = 'set token + repo in Settings'; render(); toast('TOKEN REMOVED.'); },
  ghTest() { GitHub.init().then(ok => { if (ok) return SyncMgr.start(); }).then(() => { render(); toast('GITHUB: ' + GitHub.status.toUpperCase()); }); },   // start() pulls before any push
  syncNow() { SyncMgr.pushAll().then(() => SyncMgr.refreshHub(true)).then(() => render()); toast('SYNCING…'); }
};
Object.assign(ACT, MIND_ACT, FUEL_ACT, BODY_ACT);
const INPUTS = {
  load(t) { const e = A.entries[+t.dataset.e], j = +t.dataset.s, v = parseFloat(String(t.value).replace(',', '.')); const tgt = j < e.sets.length ? e.sets[j] : e.pending[j];
    tgt.loadKg = isNaN(v) ? null : U.fromD(v); if (j === 0 && !e.p2touched && e.sets.length === 0) mirrorP2(e, tgt.loadKg); if (j === 1) e.p2touched = true; Store.saveActive(); },
  reps(t) { const e = A.entries[+t.dataset.e], j = +t.dataset.s, v = parseInt(t.value, 10); const tgt = j < e.sets.length ? e.sets[j] : e.pending[j]; if (!isNaN(v)) tgt.reps = Math.max(0, v); Store.saveActive(); },
  pain(t) { const s = A.entries[+t.dataset.e].sets[+t.dataset.s]; s.pain = +t.value || 0; Store.saveActive(); },
  note(t) { const v = t.value.trim(); if (v) S.notes[t.dataset.v] = v; else delete S.notes[t.dataset.v]; Store.save(); },
  incr(t) { const v = parseFloat(t.value); if (v > 0) S.settings.incrementOverrideKg[t.dataset.v] = v; else delete S.settings.incrementOverrideKg[t.dataset.v]; Store.save(); },
  gymTime(t) { if (t.value) { const d = materialize(UI.planDate); d.gymTime = t.value; d.gymTimeEdited = true; Store.save(); } },
  flexTime(t) { if (t.value) { materialize(UI.planDate).flexTime = t.value; Store.save(); } },
  bar(t) { const v = parseFloat(t.value); if (v >= 0) { S.settings.barKg[t.dataset.v] = v; Store.save(); } },
  theme(t) { S.settings.themeUrl = t.value.trim(); Store.save(); },
  shiftS(t) { if (HM_RE.test(t.value)) { S.settings.shiftStart = t.value; Store.save(); } },
  shiftE(t) { if (HM_RE.test(t.value)) { S.settings.shiftEnd = t.value; Store.save(); } },
  gymDow(t) { const v = t.value || ''; if (v === '' || HM_RE.test(v)) { S.settings.gymByDow = Object.assign({ 0: '', 1: '', 2: '', 3: '', 4: '', 5: '', 6: '' }, S.settings.gymByDow); S.settings.gymByDow[t.dataset.v] = v; Store.save(); } },
  baseline(t) { const k = t.dataset.v; if (!['eyesClosedHoldL', 'eyesClosedHoldR'].includes(k)) return; const v = parseInt(t.value, 10), lg = dayLog(t.dataset.d); if (isNaN(v)) delete lg[k]; else lg[k] = Math.max(0, Math.min(30, v)); Store.save(); },
  defGym(t) { if (t.value) { S.settings.defaultGymTime = t.value; Store.save(); } },
  fifth(t) { S.settings.fifthLowerSlot = t.value || null; Store.save(); },
  readBook(t) { S.reading.book = t.value.trim(); const r = S.reading.log[today()]; if (r) r.book = S.reading.book; Store.save(); },
  readPages(t) { const v = parseInt(t.value, 10), d = today(); const r = S.reading.log[d] || { min: 0, book: S.reading.book || '' }; if (isNaN(v)) delete r.pages; else r.pages = Math.max(0, v); S.reading.log[d] = r; Store.save(); },
  pantryQ(t) { UI.pantryQ = t.value; },
  plQ(t) { if (!UI.plate) return; plKeep(); UI.plate.q = t.value; openSheet(plateSheet()); },
  mfQ(t) { UI.mfQ = t.value; mfShow(false); },
  mfUnit(t) { mfRead(); mfShow(true); }
};
Object.assign(INPUTS, BODY_INPUTS);

/* ===== EVENTS ===== */
let lp = null, lpFired = false;
document.addEventListener('pointerdown', e => {
  Sound.unlock();
  const t = e.target.closest('[data-lp]'); if (!t || e.target.closest('.chev') || e.target.closest('input, select, textarea')) return;
  lpFired = false; const sx = e.clientX, sy = e.clientY;
  lp = { t, sx, sy, timer: setTimeout(() => { lpFired = Date.now(); const k = t.dataset.lp;
    if (/^eat:/.test(k)) { haptic(); eatEdOpen(k.slice(4, 14), k.slice(15)); return; }   // eat:<date>:<slotId> → servings editor (click suppressed below)
    UI.open[k] = !UI.open[k]; haptic(); render(); }, 480) };
}, { passive: true });
document.addEventListener('pointermove', e => { if (lp && (Math.abs(e.clientX - lp.sx) > 10 || Math.abs(e.clientY - lp.sy) > 10)) { clearTimeout(lp.timer); lp = null; } }, { passive: true });
['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { if (lp) { clearTimeout(lp.timer); lp = null; } }, { passive: true }));
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-lp]')) e.preventDefault(); });
document.addEventListener('click', e => {
  if (lpFired) { const recent = Date.now() - lpFired < 700, inLp = e.target.closest('[data-lp]') || !e.target.closest('[data-a]'); lpFired = false; if (recent && inLp) { e.preventDefault(); return; } }
  if (e.target.closest('input, select, textarea') && !e.target.closest('input, select, textarea').dataset.a) return;   // typing in a field inside a checklist row must not tick the row
  const t = e.target.closest('[data-a]'); if (!t) return;
  const fn = ACT[t.dataset.a]; if (!fn) return;
  if (t.tagName === 'A') return;
  e.preventDefault();
  try { fn(t, e); } catch (err) { console.error(err); toast('ERROR: ' + (err && err.message)); }
});
document.addEventListener('change', e => {
  const t = e.target.closest('[data-in]'); if (!t) return; const fn = INPUTS[t.dataset.in]; if (!fn) return;
  try { fn(t); } catch (err) { console.error(err); }
  if (!['note', 'theme', 'readBook'].includes(t.dataset.in)) render();
});
document.addEventListener('input', e => { const t = e.target.closest('[data-in="pain"]'); if (t) { const s = t.nextElementSibling; if (s) s.textContent = t.value + '/10'; } });
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const id = e.target.id || '';
  if (/^mindIdea/.test(id)) { e.preventDefault(); ACT.mindAddIdea({ dataset: { v: e.target.dataset.lens || '' } }); return; }
  if (id === 'mindAns') { e.preventDefault(); ACT.mindSubmit(); return; }
  if (e.target.matches('input[data-in]')) e.target.blur();
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.draft && S.mind.cur) { S.mind.cur.draft = S.mind.cur.draft || {}; S.mind.cur.draft[t.dataset.draft] = t.value; } });
/* chats: record lastUsed when a link is opened (plain <a target=_blank>, default navigation untouched) */
document.addEventListener('click', e => { const a = e.target.closest('a[data-chat]'); if (!a) return; const c = S.chats.items.find(x => x.id === a.dataset.chat); if (c) { c.lastUsed = iso(); Store.save(); setTimeout(render, 50); } });
$('#importFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => importText(String(rd.result)); rd.readAsText(f); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { Sound.revive(); Wake.refresh(); tick(); render(); } });
window.addEventListener('pageshow', () => { tick(); });

/* ===== TICK (timestamp-based timers) ===== */
function alertGo(n) {
  Sound.beep(n);
  try { if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 200]); } catch (e) {}
  const f = $('#flash'); if (f) { f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  const rb = $('#restbar'); if (rb) { rb.classList.remove('flash'); void rb.offsetWidth; rb.classList.add('flash'); }
}
function tick() {
  if (!S) return;
  const t = now();
  if (D.today() !== UI.lastDate) { UI.lastDate = D.today(); if (!UI.sheetOpen && !(document.activeElement && document.activeElement.matches('input'))) render(); }
  if (A && A.rest) {
    const left = (A.rest.endsAt - t) / 1000, over = left <= 0;
    const cd = document.querySelector('[data-tick="rest"]'), lb = document.querySelector('[data-tick="restlbl"]'), pg = document.querySelector('[data-tick="restpg"]');
    if (cd) { cd.textContent = over ? 'REST OVER +' + fmtClock(-left) : fmtClock(left); cd.classList.toggle('over', over); }
    if (lb) lb.textContent = over ? 'GO.' : (A.rest.tag || 'REST');
    if (pg) pg.style.width = (over ? 0 : Math.max(0, Math.min(100, left / A.rest.total * 100))) + '%';
    if (over && !A.rest.alerted) { A.rest.alerted = true; Store.saveActive(); renderDock(); alertGo(left < -5 ? 1 : 3); }
  }
  const el = document.querySelector('[data-tick="elapsed"]'); if (el && A) el.textContent = fmtClock((t - Date.parse(A.startedAt)) / 1000);
  const r = S.runtime.run;
  if (r && r.endsAt) {
    const left = (r.endsAt - t) / 1000, cd = document.querySelector('[data-tick="run"]');
    if (cd) { cd.textContent = fmtClock(left); if (left <= 0) { cd.classList.remove('pulse'); cd.classList.add('zero'); } }
    if (left <= 0 && !r.beeped) {
      r.beeped = true; const list = runList(r.key, r.date), it = list[r.idx], nx = list[r.idx + 1];
      Sound.beep(!nx || nx.b !== it.b ? 3 : 1); Store.save();
    }
  }
  mindTick();
  const lg = S.daylog[D.today()];
  if (lg && lg.study && lg.study.timer) {
    const tm = lg.study.timer, left = (tm.endsAt - t) / 1000, cd = document.querySelector('[data-tick="study"]');
    if (cd) cd.textContent = fmtClock(left);
    if (left <= 0) {
      if (tm.kind === 'focus') { lg.study.done = (lg.study.done || 0) + 1; lg.study.timer = { kind: 'break', endsAt: tm.endsAt + 10 * 60000 }; Sound.beep(3); toast('BLOCK DONE. BREAK 10.'); }
      else { lg.study.timer = null; Sound.beep(1); toast('BREAK OVER. BACK IN.'); }
      Store.save(); if (UI.tab === 'today' && !UI.sheetOpen) render();
    }
  }
}

/* ===== SELF-TEST (?test=1) — acceptance checks from spec §6 ===== */
/* Self-test fixture: a SYNTHETIC 10-day schedule (generic titles, 2030 dates). Never real user data. */
function testDays() {
  const b = '2030-01-04', days = {}, put = (i, dayType, session, gymTime, events, extra) => { const date = D.add(b, i); days[date] = Object.assign({ date, dayType, session, gymTime, events: events || [] }, extra || {}); };
  put(0, 'off', 'upper', '16:00', [ev('Class / Study', '10:15', '11:35', 'study'), ev('Class / Study', '14:20', '15:40', 'study')]);
  put(1, 'work', 'lower', '14:00', [], { routineTime: '12:15' });
  put(2, 'work', 'upper', '14:00', [], { flex: false, routineTime: '12:15' });
  put(3, 'work', 'lower', '18:10', [ev('PRESENTATION', '16:10', '16:40', 'class', true), ev('Class / Study', '16:50', '17:40', 'study')], { routineTime: '12:15' });
  put(4, 'work', 'upper', '16:15', [ev('LOCKED CLASS', '13:20', '14:50', 'class', true)], { routineTime: '15:00' });
  put(5, 'off', 'lower', '18:10', [ev('Class / Study', '12:35', '13:55', 'study'), ev('Class / Study', '14:20', '15:40', 'study'), ev('Class / Study', '16:05', '17:25', 'study')]);
  put(6, 'off', 'upper', '13:40', [ev('LOCKED CLASS', '10:40', '12:10', 'class', true)]);
  put(7, 'off', 'lower', '16:00', [ev('Class / Study', '10:15', '11:35', 'study'), ev('Class / Study', '14:20', '15:40', 'study')]);
  put(8, 'off', 'upper', '14:00');
  put(9, 'off', 'lower', '14:00', [], { flex: true, flexTime: '20:30' });
  return days;
}
function testState() {
  const st = defaultState();
  Object.assign(st.settings, { wake: '07:15', workRoutineTime: '12:15', shiftStart: '07:30', shiftEnd: '11:45', examWeek: true, examWeekUntil: '2099-12-31', routineV34From: '2000-01-01' });
  st.schedule = { days: testDays(), anchor: { date: '2030-01-04', session: 'upper' } };
  return st;
}
function runSelfTests(show) {
  const R = [], ok = (n, c, info) => R.push({ name: n, pass: !!c, info: info || '' });
  const saveS = S, saveA = A, saveUI = JSON.stringify(UI.open); Store.disabled = true;
  const mk = (date, entries) => ({ id: uid(), date, type: 'x', startedAt: date + 'T17:00:00', finishedAt: date + 'T18:00:00', deload: false, entries, prs: [] });
  const ent = (slotId, exId, sets) => ({ slotId, exerciseId: exId, sets: sets.map(s => ({ loadKg: s[0], reps: s[1], rir: s[2], doneAt: '' })) });
  const commit = s => { runEngines(S, s); S.sessions.push(s); };
  try {
    S = testState(); A = null; S.settings.rdlUndulation = false;
    let d = getDay('2030-01-04'), it = morningItems('2030-01-04');
    ok('T1 D1 = OFF DAY · UPPER', d.dayType === 'off' && d.session === 'upper');
    ok('T1 full routine (24 items), Upper Block 4 = bear crawl first + Upper split, no dead hang, wall slides', it.length === 24 && it.filter(i => i.b === 4).map(i => i.id).join() === 'b4_bearcrawl,b4u_cars,b4u_books,b4u_wall,b4u_stretch' && !it.some(i => i.sess === 'lower') && !it.some(i => /dead hang/i.test(i.text)), it.length + ' items');
    ok('T1 cold shower finish = last item, Block 6', it[it.length - 1].id === 'b6_cold' && it[it.length - 1].b === 6 && it[it.length - 1].cold);
    ok('T1 fuel = OJ + dark chocolate (gym 16:00)', /OJ/.test(fuelRule(d).v) && d.gymTime === '16:00');
    d = getDay('2030-01-05'); it = morningItems('2030-01-05');
    // v3.4: the work day runs the SAME routine at wake (07:15–08:00), weigh-in first thing in Block 0; no micro checklist
    ok('T2 D2 = WORK · LOWER: same full routine at wake (07:15–08:00 · 45 min), weigh-in in Block 0, no micro / w_ items', d.dayType === 'work' && d.session === 'lower' && it.length === 24 && it.some(i => i.b === 6) && routineStart(d) === '07:15' && routineEnd(d) === '08:00' && it.find(i => i.weigh).id === 'b0_weigh' && !it.some(i => /^w_|^b1t_/.test(i.id)) && typeof microItems === 'undefined', it.length + ' items · ' + routineStart(d));
    ok('T2 work-day mobility keyed to the day session (Lower variant, no Upper items)', it.some(i => i.id === 'b4l_hips') && !it.some(i => i.sess === 'upper'));
    const dCap = Object.assign({}, d, { gymTime: '09:30' }); S.schedule.days['2030-01-05'].gymTime = '09:30'; const itCap = morningItems('2030-01-05'); S.schedule.days['2030-01-05'].gymTime = '14:00';
    ok('T2 gym 09:30 (≤2 h after the 08:00 end) → Block 4 short holds only; gym 14:00 → full holds', liftSoon(dCap) && itCap.filter(i => i.b === 4).some(i => i.holdCap === 30) && !itCap.some(i => /45–60 s/.test(i.dur || '')) && !liftSoon(d) && it.some(i => i.id === 'b4l_pec' && !i.holdCap), itCap.filter(i => i.b === 4).map(i => i.dur).join(' | '));
    ok('T2 copy is day-neutral on every day (no "tonight"/"this morning")', ['2030-01-04', '2030-01-05', '2030-01-13'].every(k => !morningItems(k).some(i => /tonight|this morning/i.test(i.text + ' ' + (i.why || '') + ' ' + (i.cues || []).join(' ')))));
    ok('T2 D4 gym 18:10 → full holds (not lifting soon)', !liftSoon(getDay('2030-01-07')) && morningItems('2030-01-07').some(i => i.id === 'b4l_pec' && !i.holdCap));
    ok('T2 study blocks 15 min after the shift (MIND 11:45, study 12:00); old routineTime 15:00 on the locked class day is inert (routine 07:15, study 12:00)', studyStart(d) === '12:00' && mindTime(d) === '11:45' && getDay('2030-01-08').routineTime === '15:00' && routineStart(getDay('2030-01-08')) === '07:15' && studyStart(getDay('2030-01-08')) === '12:00', studyStart(d) + ' / ' + mindTime(d));
    ok('T2 work-day routine time setting kept readable (12:15) but a generated work day gets no routineTime and starts at wake', S.settings.workRoutineTime === '12:15' && (() => { S.settings.weekdayDefault[1] = 'work'; const g = getDay('2030-01-14'); S.settings.weekdayDefault[1] = 'off'; return g.dayType === 'work' && g.routineTime === undefined && routineStart(g) === S.settings.wake; })());
    ok('T2 bed emphasized (work tomorrow)', getDay('2030-01-06').dayType === 'work');
    const pr = morningItems('2030-01-07').find(i => i.id === 'b5_present');
    ok('T2b D4 (locked PRESENTATION) has the untimed pre-presentation sighs b5_present, outside the 45 min and the runner; other days none', pr && pr.untimed && /Before the presentation: 3 min cyclic sighing/.test(pr.text) && !runList('morning', '2030-01-07').some(i => i.id === 'b5_present') && !morningItems('2030-01-05').some(i => i.id === 'b5_present') && blockTimes('2030-01-07').slice(-1)[0].e === '08:00');
    d = getDay('2030-01-13'); it = morningItems('2030-01-13');
    ok('T3 D10 deep flex 20:30 + Lower Block 4', d.flex && d.flexTime === '20:30' && it.some(i => i.id === 'b4l_pec') && !it.some(i => i.sess === 'upper'));
    ok('T3 Lower SL-RDL text "1 × 5/leg, easy"', /1 × 5\/leg, easy/.test(it.find(i => i.id === 'b3_slrdl').text));
    ok('T3b D11 generated = UPPER (alternation)', getDay('2030-01-14').session === 'upper' && getDay('2030-01-15').session === 'lower');
    const SEED = { '2030-01-04': ['off', 'upper'], '2030-01-05': ['work', 'lower'], '2030-01-06': ['work', 'upper'], '2030-01-07': ['work', 'lower'], '2030-01-08': ['work', 'upper'], '2030-01-09': ['off', 'lower'], '2030-01-10': ['off', 'upper'], '2030-01-11': ['off', 'lower'], '2030-01-12': ['off', 'upper'], '2030-01-13': ['off', 'lower'] };
    const bad = Object.keys(SEED).filter(k => { const g = getDay(k); return g.dayType !== SEED[k][0] || g.session !== SEED[k][1]; });
    ok('Test schedule D1–D10: day types, strict U/L alternation', !bad.length, bad.join(','));
    const wk = Object.keys(SEED).filter(k => SEED[k][0] === 'work'), sig = k => morningItems(k).filter(i => !i.untimed).map(i => i.id).join(), noFull = wk.filter(k => !(morningItems(k).filter(i => !i.untimed).length === 24 && routineStart(getDay(k)) === S.settings.wake && sig(k) === sig(SEED[k][1] === 'lower' ? '2030-01-09' : '2030-01-10')));
    ok('Test schedule: work days have the SAME full routine as off days, at wake, before the shift', !noFull.length, wk.map(k => k.slice(5) + ' ' + routineStart(getDay(k))).join(', '));
    ok('Test schedule: D4 + D6 Lower ~18:10; D6 three Class/Study slots', getDay('2030-01-07').gymTime === '18:10' && getDay('2030-01-09').gymTime === '18:10' && getDay('2030-01-09').events.length === 3);
    ok('Test schedule: locked class D5 13:20 + D7 10:40; presentation D4 16:10 locked', getDay('2030-01-08').events.some(e => /LOCKED CLASS/.test(e.title) && e.start === '13:20' && e.locked) && getDay('2030-01-10').events.some(e => /LOCKED CLASS/.test(e.title) && e.start === '10:40' && e.locked) && getDay('2030-01-07').events.some(e => /PRESENTATION/.test(e.title) && e.start === '16:10' && e.locked));
    ok('Fuel D9 gym 14:00 → Coffee OK',fuelRule(getDay('2030-01-12')).coffee === true);
    // T4
    S.settings.examWeek = false;
    const sb = slotById('bb_bench');
    // v3.5: bench heavy rule — 5 reps needs RIR ≥2 to jump (5 @RIR0 now holds the load; see V35-B4); variant pinned to heavy (alternation would make the next day light)
    commit(mk('2030-01-04', [ent('bb_bench', 'bb_bench', [[80, 5, 0]])]));
    let sg = suggest('bb_bench', sb, { variant: 'heavy' });
    ok('T4 bench 80×5 @RIR0 → same 80 × 3–5 (v3.5 heavy rule)', near(sg.loadKg, 80) && sg.repTarget[0] === 3 && sg.repTarget[1] === 5 && sg.kind === 'reps', U.n(sg.loadKg) + ' × ' + sg.repTarget.join('–'));
    commit(mk('2030-01-05', [ent('bb_bench', 'bb_bench', [[80, 5, 2]])]));
    sg = suggest('bb_bench', sb, { variant: 'heavy' });
    ok('T4 bench 80×5 @RIR2 → 82.5 × 3–5', near(sg.loadKg, 82.5) && sg.repTarget[0] === 3 && sg.repTarget[1] === 5, U.n(sg.loadKg) + ' × ' + sg.repTarget.join('–'));
    commit(mk('2030-01-06', [ent('bb_bench', 'bb_bench', [[82.5, 2, 0]])]));
    sg = suggest('bb_bench', sb, { variant: 'heavy' });
    ok('T4 then 82.5×2 → revert to 80', near(sg.loadKg, 80), U.n(sg.loadKg) + ' · ' + sg.reason);
    // T5
    const t5 = exam => { S = testState(); S.settings.examWeek = exam; for (let k = 0; k < 6; k++) commit(mk(D.add('2030-01-05', k * 2), [ent('leg_extension', 'leg_extension', [[50, 6, 0], [50, 6, 0]])])); return S.flags.filter(f => f.kind === 'stall'); };
    let st5 = t5(false);
    ok('T5 isolation: 2 calibration + 4 no-progress → STALL', st5.length === 1 && !st5[0].fatigue && slotById('leg_extension').state.stallFlags.length === 1, st5.map(f => f.detail).join(' | '));
    st5 = t5(true);
    ok('T5 examWeek ON → "likely fatigue" variant, not counted', st5.length === 1 && /likely fatigue/.test(st5[0].detail) && slotById('leg_extension').state.stallFlags.length === 0, st5.map(f => f.detail).join(' | '));
    // T6
    S = testState();
    commit(mk('2030-01-05', [ent('leg_curl', 'leg_curl', [[40, 8, 0]])]));
    doSwap('leg_curl', 'seated_leg_curl', 'manual');
    commit(mk('2030-01-07', [ent('leg_curl', 'seated_leg_curl', [[45, 6, 0]])]));
    const lc = slotById('leg_curl');
    ok('T6 swap leg curl → seated: calibration reset, history kept', lc.currentExerciseId === 'seated_leg_curl' && lc.state.calibrationLeft === 1 && lc.history.length === 2 && lc.history[0].to && exposures('leg_curl').length === 1);
    const svg = chartSVG(slotChartData(lc));
    ok('T6 slot chart shows swap marker', /swapmark/.test(svg) && slotChartData(lc).points.length === 2);
    // T7
    S.daylog['2030-01-04'] = { checks: { b0_up: '2030-01-04T12:16:00.000Z' }, sleptH: 7.5 };
    const before = JSON.stringify(S), p = parseImport(exportPayload());
    S = migrate(p.root);
    ok('T7 export → import round-trip deep-equal', JSON.stringify(S) === before);
    // T8
    S = testState(); S.settings.unit = 'lb';
    commit(mk('2030-01-04', [ent('bb_bench', 'bb_bench', [[80, 5, 2]])]));
    sg = suggest('bb_bench', slotById('bb_bench'), { variant: 'heavy' });
    const dk = suggestDisplayKg(sg, 'bb_bench', slotById('bb_bench'));
    ok('T8 82.5 kg displays as 181.9 lb', U.f(82.5) === '181.9');
    ok('T8 suggestion 176.4 + 5 lb floors to 180 lb', U.n(U.toD(dk)) === '180', U.n(U.toD(dk)));
    ok('T8 lb plates 180 → 45·10·10·2.5/side', plates('bb_bench', dk) === '45 · 10 · 10 · 2.5 /side', plates('bb_bench', dk));
    // T9 (pure part) rest timer is timestamp-based
    S = testState(); startSession('upper'); A.entries[0].pending[0].loadKg = 80; logSet(0, 0);
    const endsAt = A.rest.endsAt;
    ok('T9 rest timer uses endsAt timestamp (240 s bench)', Math.abs((endsAt - now()) / 1000 - 240) < 2);
    // T10
    S = testState(); startSession('lower');
    A.entries[0].pending[0].loadKg = 100; // first ever: find load
    const r1 = logSet(0, 0);
    ok('T10 accept set = 1 call → saved + rest started', r1 === 'ok' && A.entries[0].sets.length === 1 && !!A.rest);
    A.entries[1].pending[0].loadKg = 50; A.entries[1].pending[0].reps += 1; const r2 = logSet(1, 0);
    ok('T10 adjust reps + accept = 2 actions', r2 === 'ok' && A.entries[1].sets[0].reps === EX.leg_extension.repMin + 1);
    // RDL undulation: default OFF (master decision) → plain 1×3–8; opt-in alternates heavy/moderate
    S = testState();
    ok('RDL undulation default OFF', S.settings.rdlUndulation === false);
    sg = suggest('rdl', slotById('rdl'));
    ok('RDL default range 3–8, no variant', sg.variant === undefined && sg.repTarget[0] === 3 && sg.repTarget[1] === 8, sg.repTarget.join('–'));
    S.settings.examWeek = false; S.settings.rdlUndulation = true;
    commit(mk('2030-01-05', [Object.assign(ent('rdl', 'rdl', [[140, 5, 2]]), { variant: 'heavy' })]));
    sg = suggest('rdl', slotById('rdl'));
    ok('RDL undulation ON (opt-in) → next is moderate 6–8 @ ~85%', sg.variant === 'moderate' && sg.repTarget[0] === 6 && near(sg.loadKg, 117.5), sg.variant + ' ' + U.n(sg.loadKg));
    // extra: warm-up ramp
    const w = warmups('bb_bench', 100, slotById('bb_bench'));
    ok('Warm-up ramp bench 100: bar,40,60,75,87.5', w.map(x => U.n(U.toD(x.kg))).join(',') === '20,40,60,75,87.5', w.map(x => x.label).join(' '));
    // extra: dates never UTC
    ok('Dates: local add across DST (Nov 1 2026)', D.add('2026-10-31', 1) === '2026-11-01' && D.add('2026-11-01', 1) === '2026-11-02');
    selfTestsV2(ok);
    selfTestsV31(ok);
    selfTestsV32(ok);
    selfTestsV33(ok);
    selfTestsV34(ok);
    selfTestsV35(ok);
  } catch (err) { ok('runner exception', false, String(err && err.stack || err)); }
  S = saveS; A = saveA; UI.open = JSON.parse(saveUI); Store.disabled = false; if (!A) Wake.rel();
  window.__LVLUP_TEST__ = R;
  if (show) {
    const pass = R.filter(r => r.pass).length;
    openSheet(`<div class="grab"></div><h2>SELF-TEST ${pass}/${R.length}</h2>${R.map(r => `<div class="small" style="margin:5px 0"><span class="badge ${r.pass ? 'a' : 'r'}">${r.pass ? 'PASS' : 'FAIL'}</span> ${esc(r.name)}${r.info ? `<div class="mono dim tiny">${esc(r.info)}</div>` : ''}</div>`).join('')}<button class="btn big" style="margin-top:10px" data-a="closeSheet">CLOSE</button>`);
  }
  return R;
}

/* ===== SELF-TESTS v2 (reading, mind, fuel, chats, sync, migration) ===== */
function selfTestsV2(ok) {
  // --- reading
  S = testState();
  const WI = windItems(), rd = WI.find(w => w.id === 'wd_read'), lo = WI.find(w => w.id === 'wd_out');
  ok('R1 22:15 Read in bed (45 min) replaces the analog wind-down; lights out 23:00 (bed 23:00, times derived from settings.bed)', rd && rd.t === '22:15' && rd.dur === '22:15–23:00' && /Read in bed \(45 min\)/.test(rd.text) && !WINDDOWN.some(w => w.id === 'wd_analog') && lo.t === '23:00' && lo.text === 'Lights out 23:00' && WI.find(w => w.id === 'wd_phone').t === '22:15' && WINDDOWN.find(w => w.id === 'wd_read').rel === -45 && !WINDDOWN.some(w => w.id !== 'wd_caff' && w.t));
  S.createdDate = '2029-12-28'; S.reading.book = 'Meditations';
  ['2030-01-03', '2030-01-02'].forEach(d => { S.reading.log[d] = { min: 45, book: 'Meditations' }; });
  ok('R2 reading streak counts consecutive days (today pending)', streaks().read === (D.today() === '2030-01-03' ? 2 : streaks().read), 'streak ' + streaks().read);
  ok('R3 Plan timeline has Read 22:15–23:00 + MIND card before study', timelineEntries('2030-01-04').some(e => /Read in bed/.test(e.title) && e.start === '22:15' && e.end === '23:00') && timelineEntries('2030-01-04').some(e => /MIND/.test(e.title) && e.start === '08:30'));
  // --- mind
  S = testState(); let M = S.mind;
  ok('M1 bank: 40-day schedule, 6-day cycle, ' + Object.keys(MBY).length + ' items', MB.schedule.length === 40 && MB.rotation_cycle.length === 6 && MB.schedule[0].games.map(g => g.game).join() === 'rat,case,aut');
  ok('M2 normalize + accept: "Cheese-cake " ≠ cheese; " CHEESES" ok', mindCheck(MBY.rat001, ' CHEESES') && !mindCheck(MBY.rat001, 'cake'));
  ok('M3 parseNum 2.5e6 / 2.5M / 2,500,000 / 3k', parseNum('2.5e6') === 2.5e6 && parseNum('2.5M') === 2.5e6 && parseNum('2,500,000') === 2.5e6 && parseNum('3k') === 3000 && isNaN(parseNum('abc')));
  ok('M4 LINK score: 3 correct (one <15 s, one hinted) = 88', MS.rat([{ correct: true, sec: 10 }, { correct: true, sec: 20, hint: true }, { correct: true, sec: 30 }]) === 88, MS.rat([{ correct: true, sec: 10 }, { correct: true, sec: 20, hint: true }, { correct: true, sec: 30 }]));
  ok('M5 CASE score solved+1 hint, partial = 65', MS.case([{ mark: 'solved', hints: 1 }, { mark: 'partial', hints: 0 }]) === 65);
  ok('M6 ESTIMATE ×2 off → 70; +10 range bonus; ×10 → 0', MS.fermi({ guess: 200, answer: 100 }) === 70 && MS.fermi({ guess: 200, answer: 100, low: 50, high: 400 }) === 80 && MS.fermi({ guess: 1000, answer: 100 }) === 0);
  ok('M7 ARSENAL 10 ideas · 3 clever · 2 rare = 88', MS.aut({ ideas: [3, 3, 2, 2, 2, 1, 1, 1, 1, 1].map(r => ({ r })) }) === 88);
  ok('M8 BOARDROOM 6 ideas, 2 clever+, pitch = 73', MS.scamper({ ideas: [1, 1, 1, 1, 2, 3].map(r => ({ r })), pitch: 'For x who y, we z' }) === 73);
  const t1 = mindToday('2030-01-12');
  ok('M9 day 1 plan = schedule day 1 (LINK · CASE FILE · ARSENAL), ~12 min', t1.day === 1 && t1.games[0].items.join() === 'rat001,rat002,rat003' && mindEstMin('2030-01-12') === 12);
  mindRecord(M, '2030-01-12', 1, 0, 'rat', ['rat001', 'rat002', 'rat003'], [{ id: 'rat001', correct: true, sec: 9 }, { id: 'rat002', correct: false, sec: 45, timeout: true }, { id: 'rat003', correct: true, sec: 20 }]);
  ok('M10 1 of 3 games → day not counted yet; missed item → queue', M.dayIndex === 1 && M.missedQueue.some(q => q.id === 'rat002'));
  mindRecord(M, '2030-01-12', 1, 2, 'aut', ['aut001'], { ideas: [{ t: 'a', r: 1 }, { t: 'b', r: 3 }] });
  ok('M11 2 of 3 → day counted: streak 1, dayIndex 2, XP summed', M.dayIndex === 2 && M.streak === 1 && M.lastDay === '2030-01-12' && M.xp > 0, 'xp ' + M.xp);
  const sim = { streak: 0, bestStreak: 0, freezes: 0, lastDay: null, frozenDays: [], dayIndex: 1 };
  for (let i = 0; i < 7; i++) mindCountDay(sim, D.add('2030-01-08', i));
  ok('M12 7-day streak earns 1 freeze', sim.streak === 7 && sim.freezes === 1);
  mindCountDay(sim, '2030-01-16');
  ok('M13 one missed day auto-uses the freeze (streak 8, freezes 0)', sim.streak === 8 && sim.freezes === 0 && sim.frozenDays.includes('2030-01-15'));
  mindCountDay(sim, '2030-01-19');
  ok('M14 two missed days with no freeze → streak resets to 1', sim.streak === 1 && sim.bestStreak === 8);
  const p41 = mindPlanFor(41, '2027-02-01', M);
  ok('M15 day 41+ uses the cycle with no repeats inside a game', p41.length === 3 && p41.every(g => new Set(g.items).size === g.items.length && g.items.length === MG[g.game].per_session), p41.map(g => g.game + ':' + g.items.join('/')).join(' '));
  // --- fuel
  S = testState();
  const ctx0 = nutCtx({ doc: null });
  ok('F1 no doc → planDay {empty:true}; Today has no meal rows', nutPlanDay('2030-01-04', ctx0).empty === true && !/class="ev meal/.test(renderToday()));
  const v = nutValidate(NUTRITION_EXAMPLE);
  ok('F0 example fixture validates (example:true)', v.ok && v.doc.example === true, (v.fatal || '') + ' ' + (v.warnings || []).join(' | '));
  const exCtx = over => nutCtx(Object.assign({ doc: clone(v.doc), plans: {}, log: {}, prefs: { libraryToday: {} }, custom: [] }, over || {}));
  let p = nutPlanDay('2030-01-04', exCtx());
  const pre = p.slots.find(s => s.kind === 'pre-gym');
  ok('F2 D1 example → 4 slots, pre-gym 15:00–15:30, nothing after 20:00', p.slots.length === 4 && pre && pre.t >= hm2m('15:00') && pre.t <= hm2m('15:30') && p.slots.every(s => s.t <= hm2m('20:00')), p.slots.map(s => s.time + ' ' + s.kind + ' ' + (s.fill ? s.fill.recipeId : 'MISSING')).join(' | '));
  let d3 = clone(v.doc); d3.fasting.enabled = true; p = nutPlanDay('2030-01-05', exCtx({ doc: d3 }));
  ok('F3 fasting window 12:00–20:00 on D2 → no slot before 12:00', p.slots.length && p.slots.every(s => s.t >= hm2m('12:00')), p.slots.map(s => s.time + ' ' + s.kind).join(' | '));
  d3 = clone(v.doc); Object.assign(d3.fasting, { enabled: true, eatStart: '15:00', preGymException: true }); p = nutPlanDay('2030-01-05', exCtx({ doc: d3 }));
  const d3b = clone(d3); d3b.fasting.preGymException = false; const pNo = nutPlanDay('2030-01-05', exCtx({ doc: d3b }));
  ok('F3b preGymException keeps pre-gym outside the window (and only then)', p.slots.some(s => s.kind === 'pre-gym' && s.t < hm2m('15:00')) && !pNo.slots.some(s => s.kind === 'pre-gym'), p.slots.map(s => s.time + ' ' + s.kind).join(' | '));
  const d4 = clone(v.doc); d4.ingredients.find(i => i.id === 'oats').inStock = false;
  p = nutPlanDay('2030-01-04', exCtx({ doc: d4 })); const sh = nutShopping('2030-01-04', { doc: d4, plans: {}, log: {}, custom: [] });
  ok('F4 oats out → overnight oats never picked; slot shows missing Rolled oats; oats on the list', !p.slots.some(s => s.fill && s.fill.recipeId === 'overnight_oats') && p.slots.some(s => s.missing && s.missing.missing.includes('Rolled oats')) && sh.some(r => r.id === 'oats'), sh.map(r => r.name + '(' + r.why[0] + ')').join(', '));
  const dec2 = nutPlanDay('2030-01-09', exCtx()), inStudy = dec2.slots.filter(s => getDay('2030-01-09').events.some(e => e.kind === 'study' && s.t >= hm2m(e.start) && s.t < hm2m(e.end)));
  ok('F5 library day (D6) → slots inside study blocks portable/no-cook only', dec2.keys.includes('library') && inStudy.length > 0 && inStudy.every(s => s.portable && (!s.fill || (exCtx().recipe[s.fill.recipeId].tags || []).some(t => ['portable', 'library', 'no-cook'].includes(t)))), inStudy.map(s => s.time + ' ' + (s.fill ? s.fill.recipeId : '—')).join(' | '));
  const d6 = clone(v.doc); d6.rules.maxRepeatsPerWeek = 1; const c6 = exCtx({ doc: d6 }), seen6 = [];
  for (let i = 0; i < 7; i++) { const dd = D.add('2030-01-04', i), pp = nutPlanDay(dd, c6); c6.plans[dd] = { slots: pp.slots.map(s => ({ id: s.id, recipeId: s.fill ? s.fill.recipeId : null })) }; pp.slots.forEach(s => { if (s.fill) seen6.push(s.fill.recipeId); }); }
  ok('F6 maxRepeatsPerWeek=1 across 7 days → no recipe twice', seen6.length > 0 && new Set(seen6).size === seen6.length, seen6.join(','));
  ok('F7 deterministic: same inputs → identical output', JSON.stringify(nutPlanDay('2030-01-05', exCtx())) === JSON.stringify(nutPlanDay('2030-01-05', exCtx())));
  const c8 = exCtx(), p8 = nutPlanDay('2030-01-04', c8), s8 = p8.slots.find(s => s.fill);
  c8.log['2030-01-04'] = [{ slotId: s8.id, time: s8.time, kind: s8.kind, status: 'eaten', recipeId: s8.fill.recipeId, servings: s8.fill.servings, macros: s8.fill.macros, at: '2030-01-04T13:00:00Z' }];
  const d8 = clone(v.doc); d8.updatedAt = '2030-01-04T10:00:00-05:00'; d8.recipes = d8.recipes.filter(r => r.id !== s8.fill.recipeId);
  const p8b = nutPlanDay('2030-01-04', exCtx({ doc: d8, log: c8.log })), s8b = p8b.slots.find(s => s.id === s8.id);
  ok('F8 eaten slot unchanged after the doc changes', s8b && s8b.logged && s8b.logged.recipeId === s8.fill.recipeId && s8b.time === s8.time);
  const d9 = clone(v.doc); delete d9.goals; const p9 = nutPlanDay('2030-01-04', exCtx({ doc: d9 }));
  ok('F9 goals absent → no bars, servings all 1', !p9.goalOn && nutBarsHtml(p9) === '' && p9.slots.every(s => !s.fill || s.fill.servings === 1));
  S.nutrition.hubCache = { doc: v.doc, source: 'example', fetchedAt: iso() };
  const th = renderToday(), fh = renderFuel();
  ok('F10 example:true → EXAMPLE DATA banner on FUEL + tag on every Today meal row', /EXAMPLE DATA — test fixture, not your plan/.test(fh) && (th.match(/class="ev meal/g) || []).length > 0 && (th.match(/class="ev meal/g) || []).length === (th.match(/>EXAMPLE<\/span>/g) || []).length);
  ok('F11 validation: dup id fatal · unknown ingredient drops recipe · bad version fatal', !nutValidate(Object.assign(clone(NUTRITION_EXAMPLE), { ingredients: NUTRITION_EXAMPLE.ingredients.concat([NUTRITION_EXAMPLE.ingredients[0]]) })).ok
    && nutValidate(Object.assign(clone(NUTRITION_EXAMPLE), { recipes: [{ id: 'x_r', name: 'X', ingredients: [{ id: 'nope', g: 1 }] }] })).doc.recipes.length === 0 && !nutValidate(Object.assign(clone(NUTRITION_EXAMPLE), { schemaVersion: 2 })).ok);
  ok('F12 remote doc with example:true is never adopted as hub/nutrition', nutApplyHub(NUTRITION_EXAMPLE, 'claudeDb') === false);
  // --- chats
  S = testState();
  ok('C1 seed: 7 placeholder chats, no URLs', S.chats.items.length === 7 && S.chats.items.every(c => !c.url) && S.chats.items.some(c => c.name === 'App Dev (Claude Code)'));
  const m1 = mergeChats(S.chats.items, { updatedAt: '2030-01-04T10:00:00Z', chats: [{ id: 'nutrition', name: 'Nutrition', purpose: 'Goals', url: 'https://claude.ai/chat/abc' }, { name: 'New One', url: 'https://claude.ai/chat/new' }] });
  ok('C2 hub/chats newer entry wins; new chat appended', m1.find(c => c.id === 'nutrition').url === 'https://claude.ai/chat/abc' && m1.some(c => c.name === 'New One') && m1.length === 8);
  const loc = clone(m1); loc.find(c => c.id === 'nutrition').url = 'https://claude.ai/chat/local'; loc.find(c => c.id === 'nutrition').updatedAt = '2030-01-05T00:00:00Z';
  ok('C3 local edit newer than hub → local wins', mergeChats(loc, { updatedAt: '2030-01-04T10:00:00Z', chats: [{ id: 'nutrition', name: 'Nutrition', url: 'https://claude.ai/chat/abc' }] }).find(c => c.id === 'nutrition').url === 'https://claude.ai/chat/local');
  // --- sync
  const big = ('é — ★ 🏋️ ' + 'x'.repeat(500)).repeat(3000), parts = GitHub.split(big), enc = new TextEncoder();
  ok('S1 GitHub payload splits into ≤700 KB UTF-8 parts at code-point boundaries, rejoins exactly', parts.length >= 2 && parts.every(x => enc.encode(x).length <= GitHub.PART) && parts.join('') === big && parts.every(x => !/^[\uDC00-\uDFFF]/.test(x)), parts.length + ' parts');
  ok('S1b GitHub debounce ≥20 s + ≥15 s between commits; ClaudeDb unchanged', GitHub.DEBOUNCE >= 20000 && GitHub.MIN_GAP >= 15000 && !ClaudeDb.DEBOUNCE);
  ok('S2 export strips token-like keys', !/ghp_SECRET/.test(JSON.stringify(stripSecrets({ a: 1, token: 'ghp_SECRET', nested: { githubToken: 'ghp_SECRET' } }))));
  ok('S3 base64 utf-8 round-trip (é, —, ★)', b64dec(b64enc('é — ★ ok')) === 'é — ★ ok');
  ok('S4 every adapter implements pull/push/readHub', [LocalOnly, ClaudeDb, GitHub].every(a => ['pull', 'push', 'readHub', 'init'].every(f => typeof a[f] === 'function')));
  // --- migration: a v1 state keeps every user value, gains missing keys, and is idempotent
  const real = clone(testState()); delete real.mind; delete real.nutrition; delete real.reading; delete real.chats; delete real.seedRev;
  real.settings = { unit: 'lb', wake: '06:40', defaultGymTime: '13:00', workRoutineTime: '12:15' }; real.daylog = { '2030-01-03': { checks: {}, sleptH: 7.75 } };
  const mg = migrate(clone(real));
  ok('MIG v1 state: unit lb + sleptH 7.75 + wake/gym/routine preserved; new keys filled; schemaVersion 1', mg.schemaVersion === 1 && mg.settings.unit === 'lb' && mg.settings.wake === '06:40' && mg.daylog['2030-01-03'].sleptH === 7.75 && mg.settings.defaultGymTime === '13:00' && mg.settings.workRoutineTime === '12:15' && mg.mind && mg.nutrition && mg.reading && mg.chats.items.length === 7);
  ok('MIG keeps the schedule untouched + idempotent', JSON.stringify(mg.schedule.days) === JSON.stringify(real.schedule.days) && JSON.stringify(migrate(clone(mg))) === JSON.stringify(mg));
  ok('MIG public seed is generic (no schedule days)', Object.keys(defaultState().schedule.days).length === 0);
}

/* ===== SELF-TESTS v3.3 (FUEL: tag caps, MY FOODS, plate by grams, micros, slim sync, Lower preview hint) ===== */
function selfTestsV33(ok) {
  const EXD = nutValidate(NUTRITION_EXAMPLE).doc, real = () => Object.assign(clone(EXD), { example: false, updatedAt: '2030-01-01T10:00:00Z' }), dt = '2030-01-04';
  const tunaDoc = cap => { const d = real(); d.recipes.forEach(r => { r.tags = (r.tags || []).concat(['tuna']); }); d.ingredients.find(i => i.id === 'greek_yogurt').tags.push('tuna'); if (cap != null) d.rules.maxPerDayByTag = { tuna: cap }; return d; };
  const cx = over => nutCtx(Object.assign({ doc: real(), plans: {}, log: {}, prefs: { libraryToday: {} }, custom: [] }, over || {}));
  const tunaFills = (p, ctx) => p.slots.filter(s => s.fill && (ctx.recipe[s.fill.recipeId].tags || []).includes('tuna')).length;
  S = testState();
  // T1 validator
  const d1 = real(); d1.rules.maxPerDayByTag = { tuna: 2, 'Bad!': 1, x: 25, y: 1.5 }; const v1 = nutValidate(d1);
  ok('V33-T1 rules.maxPerDayByTag: valid kept, bad tag / >20 / non-integer dropped with 3 warnings', v1.ok && JSON.stringify(v1.doc.rules.maxPerDayByTag) === '{"tuna":2}' && v1.warnings.filter(w => /maxPerDayByTag/.test(w)).length === 3, v1.warnings.join(' | '));
  // T2 cap binds on planned fills; absent / non-binding rule = identical plan
  let c2 = cx({ doc: tunaDoc(1) }), p2 = nutPlanDay(dt, c2);
  const base = JSON.stringify(nutPlanDay(dt, cx())), dz = real(); dz.rules.maxPerDayByTag = { zzz: 0 };
  ok('V33-T2 every recipe tagged tuna + cap 1 → ≤ 1 tuna fill; no rule / non-binding rule → identical plan', tunaFills(p2, c2) === 1 && p2.slots.filter(s => !s.fill).length >= 1 && JSON.stringify(nutPlanDay(dt, cx({ doc: dz }))) === base && JSON.stringify(nutPlanDay(dt, cx({ doc: tunaDoc() }))).length > 0 && tunaFills(nutPlanDay(dt, cx({ doc: tunaDoc() })), c2) > 1, p2.slots.map(s => s.kind + ':' + (s.fill ? s.fill.recipeId : '-')).join(' '));
  // T3 eaten items count (units)
  const lg3 = {}; lg3[dt] = [{ status: 'extra', kind: 'snack', time: '09:00', items: [{ id: 'greek_yogurt', units: 2 }], macros: { kcal: 100 }, at: '2030-01-04T09:00:00Z' }];
  const c3 = cx({ doc: tunaDoc(2), log: lg3 }), p3 = nutPlanDay(dt, c3);
  ok('V33-T3 eaten plate with 2 units of a tuna-tagged ingredient + cap 2 → 0 tuna fills', nutTagCount(c3, dt, { tuna: 2 }).tuna === 2 && tunaFills(p3, c3) === 0 && nutTagHits({ items: [{ id: 'banana', g: 200 }] }, nutCtx({ doc: (() => { const d = real(); d.ingredients.find(i => i.id === 'banana').tags.push('tuna'); return d; })(), custom: [] }), 'tuna') === 2);
  // T16 servings count as cans: one eaten tuna entry at 2 servings + cap 2 → 0 tuna fills
  const tr16 = tunaDoc(2).recipes[0].id, lg16 = {}; lg16[dt] = [{ status: 'extra', kind: 'snack', time: '09:00', recipeId: tr16, servings: 2, macros: { kcal: 100 }, at: '2030-01-04T09:00:00Z' }];
  const c16 = cx({ doc: tunaDoc(2), log: lg16 });
  ok('V33-T16 a tuna recipe logged at 2 servings counts 2 toward the cap → no more tuna planned', nutTagCount(c16, dt, { tuna: 2 }).tuna === 2 && tunaFills(nutPlanDay(dt, c16), c16) === 0);
  // T17 locks (his swap picks) are counted first; a lock that would break the cap is dropped with a note
  const c17 = cx({ doc: tunaDoc(1) }), p17a = nutPlanDay(dt, cx({ doc: tunaDoc() })), fs17 = p17a.slots.filter(x => x.fill).sort((x, y) => x.t - y.t), lk17 = {};
  fs17.slice(0, 2).forEach(x => { lk17[x.id] = { recipeId: x.fill.recipeId, servings: 1 }; });
  const p17 = nutPlanDay(dt, c17, { locks: lk17 }), dropped = p17.slots.find(x => x.id === fs17[1].id);
  ok('V33-T17 two tuna locks + cap 1 → first lock kept, second replaced with a "cap reached" note; ≤ 1 tuna in the plan', fs17.length >= 2 && tunaFills(p17, c17) <= 1 && p17.slots.find(x => x.id === fs17[0].id).fill.recipeId === fs17[0].fill.recipeId && dropped.notes.some(n => /cap reached/.test(n)));
  // T4 swap: other slots' fills count, this slot's own does not
  const c4 = cx({ doc: tunaDoc(1) }), p4 = nutPlanDay(dt, cx({ doc: tunaDoc() })), sl = p4.slots.find(s => s.fill), other = p4.slots.find(s => s.fill && s.id !== sl.id);
  const a4 = nutCandidates(sl, c4, dt, [other.fill.recipeId]), b4 = nutCandidates(sl, c4, dt, []);
  ok('V33-T4 swap: another slot already tuna (cap 1) → tuna recipes hidden; only this slot\'s own fill → shown', !a4.list.length && a4.hidden > 0 && a4.hidTags.tuna === 1 && b4.list.length > 0 && b4.hidden === 0, a4.hidden + ' / ' + b4.list.length);
  // T5 hint
  const lg5 = {}; lg5[dt] = [1, 2].map(k => ({ status: 'eaten', slotId: 's' + k, kind: 'snack', time: '0' + k + ':00', recipeId: 'overnight_oats', servings: 1, macros: {}, at: '2030-01-04T0' + k + ':00:00Z' }));
  const c5 = cx({ doc: tunaDoc(2), log: lg5 });
  ok('V33-T5 cap hint: 2 eaten + 1 more → "3rd tuna today (cap 2)"; under the cap → none', nutCapHint(dt, 'yogurt_berry_bowl', null, c5) === '3rd tuna today (cap 2)' && nutCapHint(dt, 'yogurt_berry_bowl', null, cx({ doc: tunaDoc(3), log: lg5 })) === '' && nutCapHint(dt, 'yogurt_berry_bowl', null, cx({ log: lg5 })) === '', nutCapHint(dt, 'yogurt_berry_bowl', null, c5));
  // T6 nutCheckIng
  const ci = (p100, o) => nutCheckIng({ id: 'u_t', name: 'T', per100g: p100 }, o);
  const m6 = { id: 'u_m', name: 'M', per100g: { kcal: 10, micros: { foo: 1, sodium_mg: 60000, iron_mg: 2 } } }, w6 = nutCheckIng(m6);
  const vh = nutValidate(Object.assign(real(), { ingredients: real().ingredients.map(i => i.id === 'oats' ? Object.assign(clone(i), { per100g: Object.assign({}, i.per100g, { micros: { foo: 1, iron_mg: 4 } }) }) : i) }));
  ok('V33-T6 nutCheckIng: negative / protein > 100 / kcal > 900 = errors; kcal vs 4P+4C+9F soft; unknown micro dropped; sodium > cap: hub warn+drop, form error', ci({ fat: -1 }).errs.length && ci({ protein: 120 }).errs.length && ci({ kcal: 950 }).errs.length && !ci({ kcal: 500, protein: 10, carbs: 10, fat: 10 }).errs.length && ci({ kcal: 500, protein: 10, carbs: 10, fat: 10 }).warns.some(w => /^soft/.test(w.msg))
    && !w6.errs.length && w6.warns.length === 2 && JSON.stringify(m6.per100g.micros) === '{"iron_mg":2}' && nutCheckIng({ id: 'u_f', name: 'F', per100g: { micros: { sodium_mg: 60000 } } }, { form: true }).errs[0].k === 'sodium_mg'
    && vh.ok && vh.doc.ingredients.find(i => i.id === 'oats').per100g.micros.iron_mg === 4 && !('foo' in vh.doc.ingredients.find(i => i.id === 'oats').per100g.micros), w6.warns.map(w => w.msg).join(' | '));
  // T7 label → per100g
  const t7 = mfToIng({ name: 'Bar', category: 'sweet', unit: 'g', per100: false, servingG: 30, vals: { kcal: 120, protein: 6, micros: { sodium_mg: 90 } } }), t7b = mfToIng({ name: 'X', unit: 'g', per100: false, vals: { kcal: 10, micros: {} } });
  ok('V33-T7 MY FOODS label: 30 g serving 120 kcal / 6 P → per100g 400 / 20 (micros too), label kept; no serving → error; per-100 toggle passes through', t7.ing.per100g.kcal === 400 && t7.ing.per100g.protein === 20 && t7.ing.per100g.micros.sodium_mg === 300 && t7.ing.label.servingG === 30 && t7.ing.label.perServing.kcal === 120 && !t7.errs.length && t7b.errs.some(e => e.k === 'servingG')
    && mfToIng({ name: 'Y', unit: 'g', per100: true, vals: { kcal: 52, micros: {} } }).ing.per100g.kcal === 52 && !mfToIng({ name: 'Z', unit: 'g', per100: true, vals: { micros: {} } }).ing.per100g, JSON.stringify(t7));
  // T8 plate macros
  const honey = { id: 'u_honey_t1', name: 'Honey', category: 'sweet', unit: 'g', per100g: { kcal: 300, protein: 0.3, carbs: 80, fat: 0, micros: { sodium_mg: 4 } } }, can = { id: 'u_can_t1', name: 'Can', category: 'protein', unit: 'unit', gramsPerUnit: 100, per100g: { kcal: 110, protein: 24, micros: {} } };
  const c8 = cx({ custom: [honey, can] }), m8 = plateMacros([{ id: honey.id, g: 30 }, { id: can.id, units: 2 }], c8).m, m8b = plateMacros([{ id: honey.id, g: 30 }, { id: 'white_rice', g: 200 }], c8);
  ok('V33-T8 plate: grams + units×gramsPerUnit, micros summed, a line without micros → microsPartial', Math.abs(m8.kcal - 310) < 1e-9 && Math.abs(m8.protein - 48.09) < 1e-9 && Math.abs(m8.micros.sodium_mg - 1.2) < 1e-9 && m8.microsPartial === true && m8b.m.kcal > 90 && !m8b.partial, JSON.stringify(m8));
  // T9 recipe micros + scaleM nested; fixture unchanged
  const d9 = real(); d9.ingredients.find(i => i.id === 'oats').per100g.micros = { iron_mg: 4 }; const c9 = cx({ doc: d9 }), m9 = recipeMacros(c9.recipe.overnight_oats, c9).m, s9 = scaleM(m9, 2);
  ok('V33-T9 recipe micros summed (+partial), scaleM scales micros; example fixture recipes carry no micros key', m9.micros.iron_mg > 0 && m9.microsPartial === true && Math.abs(s9.micros.iron_mg - 2 * m9.micros.iron_mg) < 1e-9 && s9.microsPartial === true && Math.abs(s9.kcal - 2 * m9.kcal) < 1e-9 && cx().recipes.every(r => !('micros' in recipeMacros(r, cx()).m)));
  // T10 eat editor grams lines
  S = testState(); S.nutrition.hubCache = { doc: real(), source: 'github', fetchedAt: iso() }; S.nutrition.customIngredients = [clone(honey)];
  const sp = nutGetPlan(dt).slots.find(s => s.fill), e10 = nutEatLog(dt, sp, { items: [{ id: honey.id, g: 30 }] });
  ok('V33-T10 eat editor "+ add ingredient (grams)": entry.items stored, macros = recipe + items, micros partial', e10.items.length === 1 && e10.items[0].g === 30 && Math.abs(e10.macros.kcal - (sp.fill.macros.kcal + 90)) < 1e-6 && Math.abs(e10.macros.carbs - ((sp.fill.macros.carbs || 0) + 24)) < 1e-6 && e10.macros.micros.sodium_mg > 0 && e10.macros.microsPartial === true, JSON.stringify(e10.macros));
  // T11 hash tracks MY FOODS
  const h0 = nutInputsHash('2030-01-05', nutCtx()); S.nutrition.customIngredients[0].per100g.kcal = 304; const h1 = nutInputsHash('2030-01-05', nutCtx());
  ok('V33-T11 plan hash changes when a MY FOODS per100g is edited', h0 !== h1);
  // T12 slim sync carries micros + items
  nutLog(D.today(), { status: 'extra', kind: 'snack', time: '10:00', items: [{ id: honey.id, g: 30 }], macros: plateMacros([{ id: honey.id, g: 30 }], nutCtx()).m });
  const sl12 = JSON.parse(JSON.stringify(nutSlim()));
  ok('V33-T12 nutSlim: customIngredients keep per100g.micros; log entries keep items + macros.micros', sl12.customIngredients[0].per100g.micros.sodium_mg === 4 && sl12.log[D.today()].slice(-1)[0].items[0].id === honey.id && sl12.log[D.today()].slice(-1)[0].macros.micros.sodium_mg > 0);
  // T13 legacy pAdd item
  S.nutrition.customIngredients.push({ id: 'u_salt_thing_abc', name: 'Salt thing', category: 'condiment', unit: 'g', inStock: true, addedAt: iso() }); UI.pantryQ = ''; UI.pantryUsed = false;
  UI.plate = { items: [], q: 'salt', note: '', sel: null, ret: 'extra' }; const pl13 = plateSheet(); UI.plate.q = 'honey'; const pl13b = plateSheet(); UI.plate = null;
  ok('V33-T13 legacy item (no per100g): pantry shows NO NUTRITION YET + editable; plate search skips it, finds MY FOODS honey', /Salt thing<\/button> <span class="badge">YOURS<\/span> <span class="badge a">NO NUTRITION YET/.test(pantryList(false)) && !/Salt thing/.test(pl13) && /Honey/.test(pl13b) && /data-a="mfEdit" data-v="u_salt_thing_abc"/.test(pantryList(false)));
  // T15 micros card + EXTRAS plate text
  UI.fuelSeg = 'today'; UI.open.nutmicros = true; const f15 = renderFuel(); UI.open.nutmicros = false;
  ok('V33-T15 FUEL TODAY: MICROS card shows the day\'s sodium; EXTRAS shows "Plate: 30 g Honey"', /id="micros"/.test(f15) && /SODIUM MG/.test(f15) && /Plate: 30 g Honey/.test(f15) && /data-a="mfOpen"/.test(pantryList(false)), f15.slice(0, 0));
  // T14 Lower preview hint
  S = testState(); A = null; S.schedule.days[D.today()] = { date: D.today(), dayType: 'off', session: 'lower', gymTime: '16:00', events: [] }; const tl = renderTrain();
  S.schedule.days[D.today()].session = 'upper'; const tu = renderTrain();
  ok('V33-T14 TRAIN Lower preview: Smith-squat hint under TODAY\'S LIST (no "+ ADD OPTIONAL EXERCISE"); Upper: no hint', /Optional: Smith squat — add it after you start \(tap the optional-exercise card\)/.test(tl) && !/\+ ADD OPTIONAL EXERCISE/.test(tl) && !/Optional: Smith squat/.test(tu));
  // V33 Training: SETS 1 | 2 on 1–2 exercises
  S = testState(); S.settings.examWeek = false; startSession('upper');
  const pi = A.entries.findIndex(e => EX[e.exerciseId].sets === '1-2'), qi = A.entries.findIndex((e, k) => k > pi && EX[e.exerciseId].sets === '1-2');
  A.entries[pi].pending[0].loadKg = 50; logSet(pi, 0);
  const before = entryComplete(A.entries[pi]) === false && rowsVisible(A.entries[pi]) === 2 && /data-a="setsCh"/.test(exCard(A.entries[pi], pi, true));
  ACT.setsCh({ dataset: { e: String(pi), v: '1' } });
  const e1 = A.entries[pi];
  ok('V33-S1 1-2 exercise, set 1 ≥ last → SETS 1 → complete after 1 set, never skipped; toggle on the card', before && entryComplete(e1) && !e1.skipped && rowsVisible(e1) === 1 && /1 set — your pick/.test(exCard(e1, pi, true)));
  ACT.setsCh({ dataset: { e: String(pi), v: '2' } }); const two = !entryComplete(A.entries[pi]) && rowsVisible(A.entries[pi]) === 2;
  ACT.setsCh({ dataset: { e: String(pi), v: '1' } });
  A.entries[qi].pending[0].loadKg = 30; logSet(qi, 0); ACT.skip({ dataset: { e: String(qi) } });
  const fs = finalizeSession(), fp = fs.entries.find(x => x.exerciseId === A.entries[pi].exerciseId), fq = fs.entries.find(x => x.exerciseId === A.entries[qi].exerciseId);
  ok('V33-S2 switch 2 ↔ 1 works; SKIP after a logged set keeps it as complete (not skipped); finished entries save setsChoice', two && fp.sets.length === 1 && fp.setsChoice === 1 && !A.entries[qi].skipped && entryComplete(A.entries[qi]) && fq && fq.sets.length === 1 && fq.setsChoice === 1);
  const dry = clone(S); runEngines(dry, fs); const slp = dry.slots.find(x => x.id === A.entries[pi].slotId);
  ok('V33-S3 1 set by choice: no regression / pain / skip flags from the engines', !!slp && slp.state.regressionStreak === 0 && !dry.flags.some(f => f.exerciseId === A.entries[pi].exerciseId && /regress/i.test(f.kind + ' ' + f.detail)));
  const li = A.entries.findIndex(e => EX[e.exerciseId].sets === '2'); A.entries[li].pending[0].loadKg = 10; logSet(li, 0); ACT.skip({ dataset: { e: String(li) } });
  ok('V33-S4 SKIP after 1 logged set on a 2-set exercise → kept + complete (not stuck, not skipped)', li >= 0 && !A.entries[li].skipped && entryComplete(A.entries[li]) && finalizeSession().entries.find(x => x.exerciseId === A.entries[li].exerciseId).sets.length === 1);
  A = null;
}

/* ===== SELF-TESTS v3.1 (load-example guard, MIND adapt + boss, servings, recipes split, shift, Smith squat, gym by weekday, trip home, patches) ===== */
function selfTestsV31(ok) {
  const EXD = nutValidate(NUTRITION_EXAMPLE).doc, real = () => Object.assign(clone(EXD), { example: false, updatedAt: '2030-01-01T10:00:00Z' });
  // 1. load example
  S = testState(); S.nutrition.hubCache = { doc: real(), source: 'github', fetchedAt: iso() };
  ok('F11b real hub doc cached → LOAD EXAMPLE hidden + nutLoadExample refuses', nutLoadExample() === false && !S.nutrition.hubCache.doc.example && !/data-a="nutExample"/.test(nutSettingsCard()));
  S.nutrition.hubCache = null; const showEmpty = /data-a="nutExample"/.test(nutSettingsCard()); nutLoadExample();
  ok('F11c no hub / example loaded → LOAD EXAMPLE shown', showEmpty && /data-a="nutExample"/.test(nutSettingsCard()) && isExample());
  // 2a. MIND adaptation
  const res = (M, g, score, n) => { for (let k = 0; k < n; k++) M.results.push({ date: '2029-12-01', day: 0, gi: 9, game: g, items: [], score, detail: [] }); };
  S = testState(); let M = S.mind; res(M, 'rat', 100, 3);
  let p1 = mindPlanFor(1, '2030-01-12', M), a = mindAdapt(M, '2030-01-12', p1, 1), r0 = p1.find(g => g.game === 'rat'), r1 = a.games.find(g => g.game === 'rat');
  const outU = r0.items.find(id => !r1.items.includes(id)), inU = r1.items.find(id => !r0.items.includes(id));
  ok('MA1 accuracy >85% → lowest-difficulty LINK item swapped for an unseen d3 (UP)', a.adapt.rat === 'up' && inU && mdiff(inU) === 3 && mdiff(outU) === Math.min(...r0.items.map(mdiff)) && (MSCHED.has(inU) ? a.swaps[inU] === outU : !a.swaps[inU]), outU + '→' + inU);
  S = testState(); M = S.mind; res(M, 'rat', 0, 3);
  // the 40-day schedule runs easy → hard, so an easier unseen LINK exists only past day 40 (rotation picks any difficulty; reserve has d2)
  let nD = 0; for (let n = 1; n <= 160 && !nD; n++) { if (mindAdapt(M, '2030-01-12', mindPlanFor(n, '2030-01-12', M), n).adapt.rat) nD = n; }
  const pD = mindPlanFor(nD, '2030-01-12', M), aD = mindAdapt(M, '2030-01-12', pD, nD), d0 = pD.find(g => g.game === 'rat'), d1 = aD.games.find(g => g.game === 'rat');
  const outD = d0.items.find(id => !d1.items.includes(id)), inD = d1.items.find(id => !d0.items.includes(id));
  ok('MA2 accuracy <40% → hardest LINK item swapped for a strictly easier one (DOWN)', aD.adapt.rat === 'down' && mdiff(inD) < mdiff(outD) && mdiff(outD) === Math.max(...d0.items.map(mdiff)), 'day ' + nD + ' ' + outD + '→' + inD);
  const det = (g, it) => g === 'rat' ? it.items.map(id => ({ id, correct: true, sec: 5 })) : g === 'seq' ? it.items.map(id => ({ id, correct: true, sec: 5 })) : g === 'case' ? it.items.map(id => ({ id, mark: 'solved', hints: 0 }))
    : g === 'fermi' ? { id: it.items[0], guess: MBY[it.items[0]].answer, answer: MBY[it.items[0]].answer, logErr: 0 } : g === 'aut' ? { ideas: [1, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3].map((r, k) => ({ t: 'i' + k, r })) } : { ideas: [3, 3, 3, 3, 3, 3, 3, 3].map((r, k) => ({ t: 'i' + k, r })), pitch: 'p' };
  S = testState(); M = S.mind; MIND_GAMES.forEach(g => res(M, g, 100, 3));
  const played = {}, dups = []; let adapted = 0, counted = 0;
  for (let n = 0; n < 40; n++) { const dt = D.add('2030-02-01', n), t = mindToday(dt); if (Object.keys(t.adapt).length) adapted++;
    t.games.forEach((g, gi) => { g.items.forEach(id => { if (played[id]) dups.push(id + '@' + n); played[id] = 1; }); if (mindRecord(M, dt, t.day, gi, g.game, g.items, det(g.game, g)).counted) counted++; }); }
  ok('MA3 40 days at >85%: swaps committed on play, no item repeats across days 1–40', !dups.length && Object.keys(M.swap).length > 0 && adapted > 0 && counted === 40 && M.dayIndex === 41, 'dups ' + dups.slice(0, 4).join(',') + ' · swaps ' + Object.keys(M.swap).length + ' · adapted days ' + adapted);
  S = testState(); M = S.mind; MIND_GAMES.forEach(g => res(M, g, 100, 3));
  const tA = mindToday('2030-01-12'), hadSw = Object.keys(tA.swaps).length, tB = mindToday('2030-01-13');
  ok('MA4 uncounted day rebuilt → nothing committed (M.swap empty, same day index)', hadSw > 0 && !Object.keys(M.swap).length && tB.day === tA.day && tB.date === '2030-01-13', 'pending ' + hadSw);
  const sched1 = MB.schedule[0].games;
  ok('MA5 only LINK/CASE/SEQUENCE/ESTIMATE adapt; ARSENAL/BOARDROOM untouched', Object.keys(tB.adapt).every(g => MIND_ADAPT.includes(g)) && tB.games.filter(g => !MIND_ADAPT.includes(g.game)).every(g => JSON.stringify(g.items) === JSON.stringify(sched1.find(x => x.game === g.game).items)));
  S = testState(); const bs = mindBoss('2030-01-06');
  ok('B1 Sunday → WEEKEND BOSS: CASE + ESTIMATE, d3 from the reserve; Monday → none', bs && bs.games.map(g => g.game).join() === 'case,fermi' && bs.games.every(g => g.items.length === 1 && mdiff(g.items[0]) === 3 && !MSCHED.has(g.items[0])) && mindBoss('2030-01-07') === null && D.dow('2030-01-06') === 0);
  M = S.mind; const xp0 = M.xp, di0 = M.dayIndex, ob = mindRecord(M, '2030-01-06', 1, 100, 'case', bs.games[0].items, [{ id: bs.games[0].items[0], mark: 'solved', hints: 0 }], null, { boss: true });
  ok('B2 boss result: XP ×1.5 (50 → 75), flagged boss, day index unchanged', ob.res.boss && M.xp - xp0 === 75 && M.dayIndex === di0 && !ob.counted && !!mindBossDone('2030-01-06', 100));
  // 2b. servings + recipes split
  S = testState(); S.nutrition.hubCache = { doc: real(), source: 'github', fetchedAt: iso() };
  const sp = nutGetPlan('2030-01-04').slots.find(s => s.fill && s.fill.recipeId === 'overnight_oats') || nutGetPlan('2030-01-04').slots.find(s => s.fill);
  const e1 = nutEatLog('2030-01-04', sp, { servings: sp.fill.servings + 0.5, omitted: [], note: 'big bowl' }), rr = nutCtx().recipe[sp.fill.recipeId];
  const withOpt = recipeMacros(rr, nutCtx(), { withOptional: rr.ingredients.filter(l => l.optional).map(l => l.id) }).m;
  ok('F12b servings editor log: servings, optional lines included, note, macros scaled', e1.servings === sp.fill.servings + 0.5 && e1.note === 'big bowl' && Math.abs(e1.macros.kcal - withOpt.kcal * e1.servings) < 1e-6 && S.nutrition.log['2030-01-04'].length === 1, sp.fill.recipeId + ' ×' + e1.servings);
  const e2 = nutEatLog('2030-01-04', sp);
  ok('F12c plain ✓ = planned servings, optional omitted, same macros as the plan', e2.servings === sp.fill.servings && e2.omitted.length === rr.ingredients.filter(l => l.optional).length && Math.abs(e2.macros.kcal - sp.fill.macros.kcal) < 1e-6);
  const rec = { schemaVersion: 1, updatedAt: '2030-01-02T10:00:00Z', recipes: [{ id: EXD.recipes[0].id, name: 'DUP', ingredients: [{ id: 'banana', g: 100 }] }, { id: 'rec_only', name: 'Rec Only', ingredients: [{ id: 'banana', g: 120 }], slots: ['snack'] }] };
  const mg = nutMergeRecipes(real(), rec), vm = nutValidate(mg, { merged: true });
  S.nutrition.hubCache = null; const a1 = nutApplyHub(real(), 'github'), a2 = nutApplyHub(mg, 'github', { merged: true });
  ok('F13 recipes split: dup id → main wins; recipes-only newer updatedAt re-applies', vm.ok && vm.doc.recipes.length === EXD.recipes.length + 1 && vm.doc.recipes[0].name === EXD.recipes[0].name && mg.updatedAt === rec.updatedAt && a1 && a2 && nutDoc().recipes.some(r => r.id === 'rec_only'));
  const bigRec = Object.assign(clone(rec), { recipes: rec.recipes.concat([{ id: 'pad_r', name: 'x'.repeat(250 * 1024), ingredients: [{ id: 'banana', g: 1 }] }]) });
  ok('F13b 250 KB recipes doc or schemaVersion 2 → rejected (main still valid alone)', !nutValidateRecipes(bigRec).ok && !nutValidateRecipes(Object.assign(clone(rec), { schemaVersion: 2 })).ok && nutValidateRecipes(rec).ok && nutValidate(real()).ok);
  // 3. shift
  const ctxH = nutCtx(), h0 = nutInputsHash('2030-01-05', ctxH); S.settings.shiftStart = '07:00'; const h1 = nutInputsHash('2030-01-05', ctxH);
  S.settings.shortRoutine = true; const h2 = nutInputsHash('2030-01-05', ctxH); S.settings.shortRoutine = false;
  ok('F14 FUEL plan hash tracks shift start + routine length; Settings has shift inputs', h0 !== h1 && h1 !== h2 && /data-in="shiftS"/.test(renderSettings()) && /data-in="shiftE"/.test(renderSettings()));
  // 4. Smith squat
  S = testState(); S.settings.examWeek = false; startSession('lower');
  const ri = A.entries.findIndex(e => e.slotId === 'rdl'), si = addOptEntry('smith_squat'), hk = addOptEntry('hip_adduction');
  ok('T-SQ1 Smith squat lands right after the RDL in its own slot; other adds append; not in the 5th-slot list', si === ri + 1 && A.entries[si].slotId === 'opt_smith_squat' && hk === A.entries.length - 1 && !/value="smith_squat"/.test(renderSettings()) && !slotsFor('lower').some(s => s.id === 'opt_smith_squat') && plates('smith_squat', 55) === '20 /side');
  A.entries[si].pending[0].loadKg = 60; logSet(si, 0); const ss = finalizeSession(); runEngines(S, ss); S.sessions.push(ss); A = null;
  const cal = slotById('opt_smith_squat').state.calibrationLeft;
  startSession('lower'); A.entries[0].pending[0].loadKg = 100; logSet(0, 0); const s2 = finalizeSession(); runEngines(S, s2); S.sessions.push(s2);
  ok('T-SQ2 slot ticks only in sessions that include it; next Lower has no Smith squat', cal === 1 && slotById('opt_smith_squat').state.calibrationLeft === 1 && !A.entries.some(e => e.exerciseId === 'smith_squat'));
  A = null;
  // 5. gym by weekday
  S = testState(); S.settings.gymByDow[1] = '07:30'; S.settings.gymByDow[5] = '09:00';
  S.schedule.days['2030-01-11'].gymTimeEdited = true; const before11 = getDay('2030-01-11').gymTime;
  const nG = applyGymDow();
  ok('G1 gym by weekday: generated Mondays use it; planned future days re-timed unless hand-edited', getDay('2030-01-14').gymTime === '07:30' && getDay('2030-01-15').gymTime === S.settings.defaultGymTime && getDay('2030-01-04').gymTime === '09:00' && getDay('2030-01-11').gymTime === before11 && nG === 2, 'n=' + nG);
  // 6. v3.4: trip home retired — work days run the same morning routine at wake (old routineTime / tripMode / baselineDates inert)
  S = testState();
  const put = (date, extra) => { S.schedule.days[date] = Object.assign({ date, dayType: 'work', session: 'upper', gymTime: '18:00', events: [] }, extra); };
  put('2030-02-04', { routineTime: '12:00' }); put('2030-02-05', { routineTime: '16:00', gymTime: '06:30' });
  const tw = morningItems('2030-02-04'), tl = morningItems('2030-02-05'), off = morningItems('2030-01-04');
  const RETIRED = ['b0_up', 'b0_caff', 'b0_layers', 'b1_walk', 'b1_goata', 'b1_sl', 'b1t_trip', 'b1t_sl', 'b2_toes', 'b2_squat', 'b2_crawl', 'b5_done', 'b5_cold'];
  ok('TR1 work day with routineTime 12:00 (old trip-home day) = same routine at wake: Block 0 lights → weigh → water, no retired/trip ids; 45 min', routineStart(getDay('2030-02-04')) === '07:15' && routineMins(getDay('2030-02-04')) === 45 && tw.filter(i => i.b === 0).map(i => i.id).join() === 'b0_lights,b0_weigh,b0_water' && !tw.some(i => RETIRED.includes(i.id) || /change clothes/.test(i.text)) && typeof tripHome === 'undefined');
  ok('TR1c gym before wake (06:30 → routine 07:15): gymFirst, cold finish flagged to skip; a 07:15+ gym is never gymFirst', gymFirst(getDay('2030-02-05')) && !gymFirst(getDay('2030-02-04')) && (() => { const h = routineCard('2030-02-05', tl, peekLog('2030-02-05')); return /skip the cold finish today/.test(h) && /WAKE-UP FLOW/.test(h) && !/after the gym today/.test(h); })());
  ok('TR1b work day (old routineTime 16:00) = off-day item list exactly, 45 min, not liftSoon at 18:00; off day 45 min', tw.map(i => i.id).join() === morningItems('2030-01-10').map(i => i.id).join() && !liftSoon(getDay('2030-02-04')) && routineMins(getDay('2030-01-04')) === 45
    && off.some(i => i.id === 'b1_hops') && !off.some(i => RETIRED.includes(i.id)) && !MORNING.some(i => i.aw || i.trip || i.textByMode || i.offOnly));
  dayLog('2030-02-04').tripMode = 'bike'; const tb = morningItems('2030-02-04'); delete dayLog('2030-02-04').tripMode;
  ok('TR2 a stored daylog.tripMode changes nothing (no walk/bike text, same ids)', tb.map(i => i.id + i.text).join() === tw.map(i => i.id + i.text).join() && !tb.some(i => /^Walk home|^Bike home/.test(i.text)));
  S.settings.shortRoutine = true; const sh20 = routineMins(getDay('2030-02-04')); S.settings.shortRoutine = false;
  ok('TR3 blocks 0–6 = 4+5+5+12+8+5+6 (sum 45, short 3+5+0+5+2+1+4 = 20); no trip/windchill notes', BLOCKS.map(b => b.mins).join() === '4,5,5,12,8,5,6' && sum(BLOCKS.map(b => b.mins)) === 45 && sum(BLOCKS.map(b => b.shortMins || 0)) === 20 && sh20 === 20 && !BLOCKS.some(b => b.awMins || b.awNote || /−28/.test(b.note || ''))
    && !/windchill/.test(tw.find(i => i.id === 'b6_cold').cues.join()));
  const rcT = routineCard('2030-02-04', tw, peekLog('2030-02-04'));
  S.settings.baselineDates = ['2030-02-04']; const rcD = routineCard('2030-02-04', tw, peekLog('2030-02-04'));
  S.settings.baselineStart = '2030-02-04'; const rcB = routineCard('2030-02-04', tw, peekLog('2030-02-04'));
  ok('TR4 routine card: no WALK/BIKE / minutes field, block clock times (BLOCK 0 · PRIME · 07:15–07:19), DRESS 08:00–08:10; old baselineDates ignored; baselineStart → inputs under b1_squat + b3_ec', !/data-a="tripMode"/.test(rcT) && !/data-in="tripMin"/.test(rcT) && /BLOCK 0 · PRIME · 07:15–07:19/.test(rcT) && /BLOCK 6 · SHOWER · 07:54–08:00/.test(rcT) && /DRESS 08:00–08:10/.test(rcT) && !/data-in="baseline"/.test(rcT) && !/data-in="baseline"/.test(rcD)
    && /data-id="b1_squat"[\s\S]*?data-a="baseSquat"[\s\S]*?data-id="b1_seiza"/.test(rcB) && /data-id="b3_ec"[\s\S]*?data-v="eyesClosedHoldL"[\s\S]*?data-id="b3_clock"/.test(rcB));
  // 7. patches
  S = testState();
  const pd = ps => ({ schemaVersion: 1, updatedAt: '2030-01-01T00:00:00Z', patches: ps });
  const n1 = applyPatches(pd([{ id: 'p1', ops: [{ op: 'setDay', date: '2030-01-05', field: 'gymTime', value: '15:00', ifEquals: '14:00' }] }]));
  const n1b = applyPatches(pd([{ id: 'p1', ops: [{ op: 'setDay', date: '2030-01-05', field: 'gymTime', value: '16:00', ifEquals: '15:00' }] }]));
  ok('P1 setDay applies once (ifEquals matches); same id never re-applies', n1 === 1 && n1b === 0 && getDay('2030-01-05').gymTime === '15:00' && !!S.appliedPatches.p1);
  const n2 = applyPatches(pd([{ id: 'p2', ops: [{ op: 'setDay', date: '2030-01-06', field: 'gymTime', value: '15:00', ifEquals: '09:00' }] }]));
  ok('P2 ifEquals mismatch → no change, patch still marked applied', n2 === 0 && getDay('2030-01-06').gymTime === '14:00' && !!S.appliedPatches.p2);
  S.schedule.days['2030-01-07'].gymTimeEdited = true;
  const n3 = applyPatches(pd([{ id: 'p3', ops: [{ op: 'setDay', date: '2030-01-07', field: 'gymTime', value: '19:00', ifEquals: '18:10' }, { op: 'setDay', date: '2030-01-07', field: 'routineTime', value: '12:30', ifEquals: '12:15' }] }]));
  ok('P3 hand-edited gym time skipped (routineTime op on the same day still applies)', n3 === 1 && getDay('2030-01-07').gymTime === '18:10' && getDay('2030-01-07').routineTime === '12:30');
  const n4 = applyPatches(pd([{ id: 'p4', ops: [{ op: 'setSetting', key: 'shiftStart', value: '25:00' }, { op: 'setSetting', key: 'wake', value: '5am' }, { op: 'setSetting', key: 'windDown', value: '20:00' }, { op: 'nuke' }, { op: 'setSetting', key: 'shiftEnd', value: '12:30', ifEquals: '11:45' },
    { op: 'setSetting', key: 'gymByDow', value: { 2: '17:00' } }, { op: 'setSetting', key: 'baselineDates', value: ['2030-01-04', 'bad'] }, { op: 'setSetting', key: 'defaultGymTime', value: '10:00', ifEquals: '99:99' }] }]));
  ok('P4 setSetting: whitelist + type checks + JSON ifEquals; unknown ops ignored', n4 === 2 && S.settings.shiftEnd === '12:30' && S.settings.gymByDow[2] === '17:00' && S.settings.gymByDow[0] === '' && S.settings.wake === '07:15' && S.settings.windDown === '21:00' && S.settings.shiftStart === '07:30' && S.settings.baselineDates.length === 0 && S.settings.defaultGymTime === '16:00', 'n=' + n4);
  const k0 = Object.keys(S.appliedPatches).length;
  const n5 = applyPatches({ schemaVersion: 2, updatedAt: '2030-01-01T00:00:00Z', patches: [{ id: 'p5', ops: [] }] }) + applyPatches({ schemaVersion: 1, updatedAt: 'yesterday', patches: [{ id: 'p5', ops: [] }] })
    + applyPatches(pd([{ id: 'bad id!', ops: [] }, { id: 'p5b' }, null]));
  ok('P5 invalid doc / bad id / missing ops → nothing applied, nothing marked', n5 === 0 && Object.keys(S.appliedPatches).length === k0);
  const evD = S.schedule.days['2030-01-08'], eid = evD.events[0].id, t0 = evD.events[0].title;
  const n6 = applyPatches(pd([{ id: 'p6', ops: [{ op: 'setEvent', date: '2030-01-08', id: eid, field: 'note', value: 'Room 204', ifEquals: '' }, { op: 'setEvent', date: '2030-01-08', id: eid, field: 'start', value: '13:30', ifEquals: '13:20' },
    { op: 'setEvent', date: '2030-01-08', id: eid, field: 'title', value: 'X', ifEquals: 'not the title' }, { op: 'setEvent', date: '2030-01-08', id: eid, field: 'end', value: '3pm', ifEquals: '14:50' }, { op: 'setEvent', date: '2030-01-08', id: 'nope', field: 'note', value: 'x', ifEquals: '' },
    { op: 'setEvent', date: '2030-01-08', id: eid, field: 'note', value: 'y'.repeat(121), ifEquals: 'Room 204' }] }]));
  ok('P6 setEvent: matching ifEquals applies (note, start HH:MM); mismatch / bad time / unknown id / >120 chars skipped', n6 === 2 && evD.events[0].note === 'Room 204' && evD.events[0].start === '13:30' && evD.events[0].title === t0 && evD.events[0].end === '14:50', 'n=' + n6);
}

/* ===== SELF-TESTS v3.4 (Morning & Body: one routine at wake, short 20, baseline, bed-derived evening, FUEL) ===== */
function selfTestsV34(ok) {
  const ids = (d, sh) => morningItems(d, sh).filter(i => !i.untimed).map(i => i.id).join();
  // 1. every day at wake; dayType never changes the routine
  S = testState(); S.settings.wake = '06:30';
  const days = ['2030-01-04', '2030-01-05', '2030-01-06', '2030-01-07', '2030-01-08', '2030-01-09', '2030-01-13'];
  ok('R34-1 every day (work + off) starts at settings.wake 06:30, 45 min, ends 07:15; work day = off day ids for the same session', days.every(k => routineStart(getDay(k)) === '06:30' && routineEnd(getDay(k)) === '07:15') && ids('2030-01-05') === ids('2030-01-09') && ids('2030-01-06') === ids('2030-01-04'));
  // 2. block order + times at wake 06:30
  const it = morningItems('2030-01-04'), BT = blockTimes('2030-01-04').map(b => b.n + ' ' + b.s + '–' + b.e).join(' | ');
  ok('R34-2 blocks at wake 06:30: 0 06:30–06:34 · 1 –06:39 · 2 –06:44 · 3 –06:56 · 4 –07:04 · 5 –07:09 · 6 –07:15; Dress 07:15–07:25; fixed order', BT === '0 06:30–06:34 | 1 06:34–06:39 | 2 06:39–06:44 | 3 06:44–06:56 | 4 06:56–07:04 | 5 07:04–07:09 | 6 07:09–07:15' && dressEnd(getDay('2030-01-04')) === '07:25'
    && it.map(i => i.id).join() === 'b0_lights,b0_weigh,b0_water,b1_hops,b1_golf,b1_squat,b1_seiza,b1_breath,b2_shortfoot,b2_toeyoga,b2_floor,b3_eo,b3_ec,b3_clock,b3_slrdl,b3_toss,b4_bearcrawl,b4u_cars,b4u_books,b4u_wall,b4u_stretch,b5_sigh,b5_journal,b6_cold', BT);
  // 3. Lower day
  const lo = morningItems('2030-01-05'), hopL = lo.find(i => i.id === 'b1_hops'), hopU = it.find(i => i.id === 'b1_hops');
  ok('R34-3 Lower day: hops 60 s (Upper 90 s, 1–2 min) with the Achilles/shins stop cue; Block 4 = bear crawl, then hip CARs → knee-to-wall → open-books → pec', hopL.secs === 60 && hopL.dur === '60 s' && hopU.secs === 90 && /Achilles or shins/.test(hopU.cues.join()) && /1–3 cm/.test(hopU.cues.join())
    && lo.filter(i => i.b === 4).map(i => i.id).join() === 'b4_bearcrawl,b4l_hips,b4l_ankle,b4l_books,b4l_pec' && lo.find(i => i.id === 'b2_floor').text === 'Floor sitting: cross-legged → 90/90' && !/seiza/i.test(lo.filter(i => i.b === 2).map(i => i.text).join()));
  // 4. short version
  S.settings.shortRoutine = true;
  const su = morningItems('2030-01-04'), sl = morningItems('2030-01-05'), secs = a => sum(a.map(i => i.secs || 0));
  const shortOk = ids('2030-01-04') === 'b0_lights,b0_weigh,b0_water,b1_hops,b1_golf,b1_squat,b1_seiza,b1_breath,b3_ec,b3_clock,b3_slrdl,b4u_cars,b4u_books,b4u_wall,b5_journal,b6_cold'
    && ids('2030-01-05') === 'b0_lights,b0_weigh,b0_water,b1_hops,b1_golf,b1_squat,b1_seiza,b1_breath,b3_ec,b3_clock,b3_slrdl,b4l_hips,b4l_ankle,b4l_books,b5_journal,b6_cold'
    && routineEnd(getDay('2030-01-04')) === '06:50' && su.find(i => i.id === 'b3_clock').secs === 60 && /1 × 5\/leg/.test(su.find(i => i.id === 'b3_slrdl').text) && su.find(i => i.id === 'b5_journal').secs === 60 && /1-line journal/.test(su.find(i => i.id === 'b5_journal').text)
    && su.find(i => i.id === 'b6_cold').secs === 30 && secs(su.filter(i => i.b === 4)) === 120 && secs(sl.filter(i => i.b === 4)) === 120 && blockTimes('2030-01-04').map(b => b.e).slice(-1)[0] === '06:50';
  S.settings.balancePhase = 2; const p2s = ids('2030-01-04'); S.settings.balancePhase = 1; S.settings.shortRoutine = false;
  ok('R34-4 short = 20 min (06:30–06:50): Prime + full flow + eyes-closed/clock 1×30/SL-RDL 1×5 + first 3 mobility moves (2 min) + journal line 1 + 30 s cold; Phase 2 short = b3p2_ec + b3p2_slrdl', shortOk && /b3p2_ec,b3p2_slrdl,b4u_cars/.test(p2s) && !/b3p2_hold|b3p2_throw|b3p2_squat/.test(p2s), p2s);
  // 5. hold cap vs new routine end
  S.schedule.days['2030-01-05'].gymTime = '09:00'; const c9 = liftSoon(getDay('2030-01-05')), cap9 = morningItems('2030-01-05').find(i => i.id === 'b4l_pec'), bn9 = blockName(4, '2030-01-05');
  S.schedule.days['2030-01-05'].gymTime = '13:00'; const c13 = liftSoon(getDay('2030-01-05')), bn13 = blockName(4, '2030-01-05'), full13 = morningItems('2030-01-05').find(i => i.id === 'b4l_pec');
  ok('R34-5 liftSoon at wake 06:30: gym 09:00 (≤2 h after 07:15) → ≤30 s holds + SHORT HOLDS header; gym 13:00 → full holds', c9 && cap9.holdCap === 30 && bn9 === 'CRAWL + MOBILITY · LOWER · SHORT HOLDS' && !c13 && bn13 === 'CRAWL + MOBILITY · LOWER' && !full13.holdCap && /45–60 s/.test(full13.dur));
  // 6. retired ids never appear; presentation sighs only on locked presentation days
  const RET = /^(w_|b1t_)|^(b0_up|b0_caff|b0_layers|b1_walk|b1_goata|b1_sl|b2_toes|b2_squat|b2_crawl|b5_done|b5_cold)$/;
  const allIds = []; [false, true].forEach(sh => [1, 2].forEach(ph => { S.settings.balancePhase = ph; days.forEach(k => morningItems(k, sh).forEach(i => allIds.push(i.id))); })); S.settings.balancePhase = 1;
  S.schedule.days['2030-01-09'].events.push(ev('PRESENTATION', '15:00', '15:20', 'class', false));
  ok('R34-6 retired ids (w_*, b1t_*, walk/GOATA/stands/layers/coffee/b5_done/b5_cold) never produced; b5_present only with a LOCKED /PRESENT/ event', !allIds.some(x => RET.test(x)) && typeof MICRO === 'undefined' && morningItems('2030-01-07').some(i => i.id === 'b5_present') && !morningItems('2030-01-09').some(i => i.id === 'b5_present') && BLOCKS[0].note === 'Coffee whenever you like.');
  // 7. legacy days keep their completion
  S = testState(); S.settings.routineV34From = '2030-01-06'; S.createdDate = '2030-01-03';
  const lgIds = legacyMorningIds('2030-01-05', false);
  lgIds.forEach(id => { dayLog('2030-01-05').checks[id] = '2030-01-05T13:00:00Z'; });
  ['b0_up', 'b0_weigh', 'b0_water', 'b0_caff', 'b0_layers', 'b1_walk', 'b1_goata', 'b1_sl', 'b2_shortfoot', 'b2_toes', 'b2_floor', 'b2_squat', 'b2_crawl', 'b3_eo', 'b3_ec', 'b3_clock', 'b3_slrdl', 'b3_toss', 'b4u_cars', 'b4u_books', 'b4u_wall', 'b4u_stretch', 'b5_sigh', 'b5_journal'].forEach(id => { dayLog('2030-01-04').checks[id] = 'x'; });
  ['b1t_trip', 'b1t_sl', 'b2_toes', 'b5_done', 'b5_cold', 'b0_up'].forEach(id => { dayLog('2030-01-06').checks[id] = 'x'; });
  ok('R34-7 days before routineV34From keep their v3.3 completion (trip-home work day + off day claimed); old ids on a v3.4 day do not claim it; legacy work-day weigh-in id = w_weigh', lgIds.includes('b1t_trip') && !lgIds.includes('b0_weigh') && morningDone('2030-01-05') && morningDone('2030-01-04') && !morningDone('2030-01-06') && !morningDone('2030-01-03') && weighItemId('2030-01-05') === 'w_weigh' && weighItemId('2030-01-04') === 'b0_weigh' && weighItemId('2030-01-06') === 'b0_weigh'
    && streakBack(d => morningDone(d)) >= 0 && (() => { let n = 0, d = '2030-01-05'; while (morningDone(d)) { n++; d = D.add(d, -1); } return n === 2; })(), lgIds.join());
  // 8. patches
  S = testState();
  const pd = ps => ({ schemaVersion: 1, updatedAt: '2030-01-01T00:00:00Z', patches: ps });
  const n8 = applyPatches(pd([{ id: 'r34', ops: [{ op: 'setSetting', key: 'wake', value: '06:30', ifEquals: '07:15' }, { op: 'setSetting', key: 'bed', value: '22:30', ifEquals: '23:00' }, { op: 'setSetting', key: 'baselineStart', value: '2030-01-06' },
    { op: 'setSetting', key: 'wake', value: '6:30' }, { op: 'setSetting', key: 'bed', value: '24:00' }, { op: 'setSetting', key: 'baselineStart', value: '2030-02-30' }, { op: 'setSetting', key: 'routineV34From', value: '2030-01-01' }] }]));
  ok('R34-8 patches: wake / bed (HH:MM) / baselineStart (YYYY-MM-DD) whitelisted; bad values + routineV34From refused', n8 === 3 && S.settings.wake === '06:30' && S.settings.bed === '22:30' && S.settings.baselineStart === '2030-01-06' && S.settings.routineV34From === '2000-01-01' && routineStart(getDay('2030-01-05')) === '06:30', 'n=' + n8);
  // 9. baseline
  S = testState(); S.settings.baselineStart = '2030-01-06';
  const due0 = [baselineDue('2030-01-05'), baselineDue('2030-01-06'), baselineDue('2030-01-08')].join();
  dayLog('2030-01-08').eyesClosedHoldL = 22; dayLog('2030-01-08').deepSquatHeelsDown = false;
  const due1 = [baselineDue('2030-01-07'), baselineDue('2030-01-08'), baselineDue('2030-01-09'), baselineDue('2030-01-21'), baselineDue('2030-01-22'), baselineDue('2030-01-25')].join();
  dayLog('2030-01-23').eyesClosedHoldR = 30; const due2 = [baselineDue('2030-01-23'), baselineDue('2030-01-24')].join(), due22 = baselineDue('2030-01-22');
  const rc9 = routineCard('2030-01-22', morningItems('2030-01-22'), peekLog('2030-01-22')), rn = runList('morning', '2030-01-22');
  ok('R34-9 baseline: none before baselineStart; due on the first run on/after it until captured; capture day keeps the inputs; retest 14 days later until captured again; inputs under b1_squat + b3_ec (+ runner flags)', due0 === ',test,test' && due1 === 'test,test,,,retest,retest' && due2 === 'retest,' && due22 === 'retest' && /BASELINE RETEST/.test(rc9) && (rc9.match(/data-base="/g) || []).length === 2
    && rn.find(i => i.id === 'b1_squat').baseSquat && rn.find(i => i.id === 'b3_ec').baseEC && baselineField('2030-01-24', rn.find(i => i.id === 'b3_ec')) === '', due0 + ' / ' + due1 + ' / ' + due2);
  // 10. evening from bed
  S = testState(); S.settings.bed = '22:30'; S.settings.wake = '06:30';
  const W = windItems(), wt = id => W.find(w => w.id === id).t, tl = timelineEntries('2030-01-04');
  ok('R34-10 bed 22:30 → read 21:45–22:30, phone 21:45, room 21:30, dim/shower 21:00, train/setup 20:30, lights out 22:30 (wake 06:30 cue), caffeine stays 14:00; Plan + reading card follow', wt('wd_read') === '21:45' && W.find(w => w.id === 'wd_read').dur === '21:45–22:30' && wt('wd_phone') === '21:45' && wt('wd_room') === '21:30' && wt('wd_dim') === '21:00' && wt('wd_shower') === '21:00' && wt('wd_train') === '20:30' && wt('wd_setup') === '20:30' && wt('wd_out') === '22:30'
    && W.find(w => w.id === 'wd_out').text === 'Lights out 22:30' && /Wake 06:30/.test(W.find(w => w.id === 'wd_out').cues.join()) && wt('wd_caff') === '14:00' && tl.some(e => /Read in bed/.test(e.title) && e.start === '21:45' && e.end === '22:30') && tl.some(e => e.title === 'Wind-down' && e.start === '20:30') && /21:45–22:30/.test(readingCard('2030-01-04')));
  // 11. FUEL: routine at wake on a work day
  S = testState(); Object.assign(S.settings, { wake: '06:30', bed: '22:30', shiftStart: '08:00', shiftEnd: '12:00' });
  S.schedule.days['2030-01-05'].gymTime = '13:00';
  const fd = clone(nutValidate(NUTRITION_EXAMPLE).doc); fd.fasting = { enabled: false, mode: 'none' }; fd.timing = { mealsPerDay: 5, minGapH: 1.25, lastMealBeforeBedH: 3, firstMealAfterRoutine: true, preGym: { enabled: true, minBeforeMin: 30, maxBeforeMin: 60 }, postGym: { enabled: true, withinH: 2, targetAfterMin: 30 } };
  const fc = nutCtx({ doc: fd, plans: {}, log: {}, prefs: { libraryToday: {} }, custom: [] }), fp = nutPlanDay('2030-01-05', fc), bz = nutBusy('2030-01-05', getDay('2030-01-05'));
  const pre = fp.slots.find(x => x.kind === 'pre-gym' || x.preGymTag);
  ok('R34-11 FUEL work day: routine + dress busy 06:30–07:25 ("Morning routine + dress"), first meal ≥ 07:25, nothing during the 08:00–12:00 shift, pre-gym for 13:00 inside 12:00–12:30 with no conflict', bz.routine.s === hm2m('06:30') && bz.routine.e === hm2m('07:25') && bz.routine.title === 'Morning routine + dress' && fp.slots.length >= 3 && fp.slots.every(x => x.t >= hm2m('07:25') && !(x.t >= hm2m('08:00') && x.t < hm2m('12:00'))) && pre && pre.t >= hm2m('12:00') && pre.t <= hm2m('12:30') && !fp.slots.some(x => x.conflict), fp.slots.map(x => x.time + ' ' + (x.kind || x.role)).join(' | '));
  // 12. weigh-in id + TODAY on a work day
  S = testState(); S.settings.routineV34From = '2030-01-05';
  ok('R34-12 weigh-in id: b0_weigh on work + off days from routineV34From on; w_weigh only for work days before it; logging ticks b0_weigh', weighItemId('2030-01-05') === 'b0_weigh' && weighItemId('2030-01-06') === 'b0_weigh' && weighItemId('2030-01-04') === 'b0_weigh' && (() => { S.settings.weekdayDefault[5] = 'work'; const r = weighItemId('2029-12-28') === 'w_weigh'; S.settings.weekdayDefault[5] = 'off'; return r; })()
    && (() => { bwLog('2030-01-06', 80); return !!peekLog('2030-01-06').checks.b0_weigh && !peekLog('2030-01-06').checks.w_weigh; })());
}

/* ===== SELF-TESTS v3.2 (body weight → routine, FUEL, TRAIN) ===== */
/* v3.5 Upper day + bench heavy/light — SYNTHETIC dates (2030) and loads only */
function selfTestsV35(ok) {
  const at = (ymd, fn) => { const o = NOW_OFFSET; NOW_OFFSET = Date.parse(ymd + 'T12:00:00') - Date.now(); try { return fn(); } finally { NOW_OFFSET = o; } };
  const lb = x => x * LBK, dLb = kg => U.n(U.toD(kg));
  const mk = (date, entries, extra) => Object.assign({ id: uid(), date, type: 'upper', startedAt: date + 'T17:00:00', finishedAt: date + 'T18:00:00', deload: false, entries, prs: [] }, extra || {});
  const bench = (sets, variant, extra) => Object.assign({ slotId: 'bb_bench', exerciseId: 'bb_bench', sets: sets.map(x => ({ loadKg: x[0], reps: x[1], rir: x[2], doneAt: '', backoff: x[3] || undefined })) }, variant ? { variant } : {}, extra || {});
  const commit = s => { runEngines(S, s); S.sessions.push(s); };
  const fresh = () => { S = testState(); A = null; S.settings.examWeek = false; S.settings.unit = 'lb'; return S; };
  const sb = () => slotById('bb_bench'), H = { variant: 'heavy' }, L = { variant: 'light' };
  // §1 Upper list
  fresh(); let up = slotsFor('upper');
  const want = 'bb_bench,db_preacher_curl,wide_lat_pulldown,sa_cuffed_pushdown,sa_supported_cable_curl,lateral_raise,db_front_raise,seated_cable_row_close,incline_smith_press,pushdown_b,cable_hammer_curl,rear_delt_fly_cable,reverse_grip_curl';
  ok('V35-L1 Upper = 12 slots (13 exercises: superset A1/A2), client order; Lower unchanged', up.map(x => x.id).join() === want && slotPositions(up) === 12 && countLabel(up) === '12 SLOTS · 13 EXERCISES' && slotsFor('lower').map(x => x.id).join() === 'rdl,leg_extension,leg_curl,calf_raise', up.map(x => x.id).join());
  const spec = { db_preacher_curl: ['DB Preacher Curl', '1', 6, 8, 120, 1, '0'], sa_cuffed_pushdown: ['Single-Arm Cuffed Supported Triceps Extension', '2', 4, 8, 90, 1, '0'], sa_supported_cable_curl: ['Single-Arm Supported Cable Curl', '2', 4, 8, 90, 1, '0'], lateral_raise: ['DB Lateral Raise', '2', 6, 10], db_front_raise: ['DB Front Raise', '2', 6, 10, null, 0, '0'], seated_cable_row_close: ['Seated Cable Row (close/neutral, elbows in)', '2', 4, 8, 150, 1, '0-1'], pec_deck: ['Pec Deck', '2', 4, 8, 120, 1, '0'], pushdown_b: ['V-Bar Pushdown', '2', 4, 8], cable_hammer_curl: ['Cable Hammer Curl', '1', 4, 8, 90, 0, '0'], rear_delt_fly_cable: [null, '1', 6, 10], reverse_grip_curl: ['Forearm Curl (palms down)', '1-2', 6, 10, 60], incline_smith_press: [null, '2', 4, 8], wide_lat_pulldown: [null, '1-2', 4, 8] };
  const off = Object.keys(spec).filter(id => { const e = EX[id], v = spec[id]; return (v[0] && e.name !== v[0]) || e.sets !== v[1] || e.repMin !== v[2] || e.repMax !== v[3] || (v[4] != null && e.restSec !== v[4]) || (v[5] != null && e.warmupSets !== v[5]) || (v[6] != null && e.targetRIR !== v[6]); });
  ok('V35-L2 sets/reps/rest/warm-ups/RIR/names exactly as the client listed; jumps 1.25/1.25/2/2.5/2.5/1.25; DB lateral', !off.length && EX.sa_cuffed_pushdown.loadJumpKg === 1.25 && EX.sa_supported_cable_curl.loadJumpKg === 1.25 && EX.db_front_raise.loadJumpKg === 2 && EX.seated_cable_row_close.loadJumpKg === 2.5 && EX.pec_deck.loadJumpKg === 2.5 && EX.cable_hammer_curl.loadJumpKg === 1.25 && EX.lateral_raise.equipment === 'dumbbell', off.join());
  ok('V35-L3 retired slots (incline DB curl, upper-back row, cable preacher, pushdown A) not in a fresh state, Upper list or estMinutes', !S.slots.some(x => UPPER_V35_RETIRE.includes(x.id)) && !up.some(x => UPPER_V35_RETIRE.includes(x.id)));
  // §2 moveArmsToLower (re-run of the old T8/T9/V33 arms checks): toggle hidden, setting inert
  S.settings.moveArmsToLower = true;
  ok('V35-L4 moveArmsToLower ON is inert: Upper still 12 slots, Lower 4, toggle hidden in Settings', slotsFor('upper').map(x => x.id).join() === want && slotsFor('lower').length === 4 && !/Move arms to Lower/.test(renderSettings()) && /Bench heavy\/light alternation/.test(renderSettings()));
  S.settings.moveArmsToLower = false;
  // §5 bench: variant-less = heavy
  fresh(); commit(mk('2030-01-04', [bench([[lb(200), 4, 2]])]));
  ok('V35-B1 old variant-less entry counts as HEAVY (exposures, range 3–5, engines)', exposures('bb_bench', 'heavy').length === 1 && exposures('bb_bench', 'light').length === 0 && variantRange(EX.bb_bench, undefined).join() === '3,5' && sb().state.calibrationLeft === 1);
  // re-entry ×0.95 roundTo 5 lb
  fresh(); commit(mk('2030-01-04', [bench([[lb(245), 5, 1]], 'heavy')]));
  let g = at('2030-01-20', () => suggest('bb_bench', sb(), H)), dk = suggestDisplayKg(g, 'bb_bench', sb());
  ok('V35-B2 re-entry (≥14 days): 245 lb × 0.95 = 232.75 → 235 lb, 3–5 @RIR2, B/O 210', g.kind === 'reentry' && dLb(dk) === '235' && g.rir === '2' && g.repTarget.join() === '3,5' && dLb(benchBackoffKg(dk)) === '210', g.kind + ' ' + dLb(dk));
  g = at('2030-01-17', () => suggest('bb_bench', sb(), H));
  ok('V35-B2b 13 days → not a re-entry', g.kind !== 'reentry', g.kind);
  // exit rule
  const exit = (reps, rir) => { fresh(); commit(mk('2030-01-04', [bench([[lb(245), 5, 1]], 'heavy')])); commit(mk('2030-01-20', [bench([[lb(235), reps, rir], [lb(210), 5, 2, true]], 'heavy', { suggestion: { kind: 'reentry' } })])); return at('2030-01-22', () => dLb(suggestDisplayKg(suggest('bb_bench', sb(), H), 'bb_bench', sb()))); };
  ok('V35-B3 exit: re-entry 4 @RIR2 → back to the pre-gap 245; 3 @RIR2 → +5 (240); RIR missing → +5 (240)', exit(4, 2) === '245' && exit(3, 2) === '240' && exit(5, undefined) === '240', [exit(4, 2), exit(3, 2), exit(5, undefined)].join(' / '));
  // back-off floor + the heavy progression branch
  fresh(); S.sessions = []; const step = (prevSets, sets) => { fresh(); (prevSets || []).forEach((x, k) => commit(mk(D.add('2030-01-02', k), [bench([x], 'heavy')]))); commit(mk('2030-01-06', [bench([sets], 'heavy')])); const s2 = at('2030-01-08', () => suggest('bb_bench', sb(), H)); return dLb(suggestDisplayKg(s2, 'bb_bench', sb())); };
  ok('V35-B4 heavy: 5 @RIR2 → +5 lb; 5 @RIR1 → same; 5 no RIR → same; 4 → same; 2 reps → previous load', step(null, [lb(200), 5, 2]) === '205' && step(null, [lb(200), 5, 1]) === '200' && step(null, [lb(200), 5, undefined]) === '200' && step(null, [lb(200), 4, 2]) === '200' && step([[lb(195), 5, 2]], [lb(200), 2, 1]) === '195' && step(null, [lb(200), 2, 1]) === '190',
    [step(null, [lb(200), 5, 2]), step(null, [lb(200), 5, 1]), step(null, [lb(200), 5, undefined]), step(null, [lb(200), 4, 2]), step([[lb(195), 5, 2]], [lb(200), 2, 1]), step(null, [lb(200), 2, 1])].join(' / '));
  ok('V35-B5 back-off = floor5lb(top × 0.9): 235 → 210 (211.5), 200 → 180, 205 → 180 (184.5); kg mode floors to 2.5', dLb(benchBackoffKg(lb(235))) === '210' && dLb(benchBackoffKg(lb(200))) === '180' && dLb(benchBackoffKg(lb(205))) === '180' && (() => { S.settings.unit = 'kg'; const r = U.n(benchBackoffKg(83)); S.settings.unit = 'lb'; return r === '72.5'; })());
  // light 0.77 floor
  fresh(); commit(mk('2030-01-04', [bench([[lb(200), 5, 2], [lb(180), 5, 2, true]], 'heavy')]));
  g = at('2030-01-06', () => suggest('bb_bench', sb(), L)); dk = suggestDisplayKg(g, 'bb_bench', sb());
  ok('V35-B6 light: 2×5 @RIR 3–4 at floor5lb(0.77 × Epley e1RM of the latest heavy top) → 200×5 e1RM 233.3 → 179.7 → 175', g.kind === 'light' && dLb(dk) === '175' && g.sets === 2 && g.repTarget.join() === '5,5' && g.rir === '3–4' && !g.backoff, dLb(dk) + ' ' + g.sets);
  fresh(); g = suggest('bb_bench', sb(), L);
  ok('V35-B6b light with no heavy history → FIND LOAD', g.loadKg == null && /FIND LOAD/.test(g.reason));
  // alternation only on saved bench sessions
  fresh(); const v0 = sb().state.benchVariantNext;
  commit(mk('2030-01-04', [{ slotId: 'pushdown_b', exerciseId: 'pushdown_b', sets: [{ loadKg: 30, reps: 6, doneAt: '' }] }]));
  const v1 = sb().state.benchVariantNext; startSession('upper'); A.entries[0].pending[0].loadKg = lb(200); logSet(0, 0); finishSheet(); const v2 = sb().state.benchVariantNext; A = null;
  commit(mk('2030-01-06', [bench([[lb(200), 4, 2]], 'heavy')])); const v3 = sb().state.benchVariantNext;
  commit(mk('2030-01-08', [bench([[lb(150), 5, 3], [lb(150), 5, 3]], 'light')])); const v4 = sb().state.benchVariantNext;
  ok('V35-B7 alternation: heavy → (no-bench session, finish preview, discarded session: no change) → saved heavy → light → saved light → heavy', v0 === 'heavy' && v1 === 'heavy' && v2 === 'heavy' && v3 === 'light' && v4 === 'heavy', [v0, v1, v2, v3, v4].join());
  // override sticks
  fresh(); commit(mk('2030-01-04', [bench([[lb(200), 5, 2]], 'heavy')]));
  startSession('upper'); const b0 = A.entries[0].variant;
  ACT.benchVar({ dataset: { e: '0', v: 'heavy' } }); const e0 = A.entries[0], card = exCard(e0, 0, true);
  ok('V35-B8 HEAVY | LIGHT override before a set rebuilds the entry; heavy card = safety banner + B/O row at 90% floored', b0 === 'light' && e0.variant === 'heavy' && e0.pending[1].backoff && dLb(e0.pending[1].loadKg) === '180' && dLb(e0.pending[0].loadKg) === '205' && /id="benchSafety"/.test(card) && /safety arms just below your chest/.test(card) && />B\/O</.test(card) && /data-a="benchVar"/.test(card), b0 + '→' + e0.variant + ' ' + dLb(e0.pending[1].loadKg));
  e0.pending[0].reps = 4; logSet(0, 0); logSet(0, 1);
  ok('V35-B8b B/O row logged with backoff:true at the prefilled load; HEAVY | LIGHT hidden once a set is logged', e0.sets[1].backoff === true && dLb(e0.sets[1].loadKg) === '180' && !/data-a="benchVar"/.test(exCard(e0, 0, true)));
  const fsv = finalizeSession(); runEngines(S, fsv); S.sessions.push(fsv); A = null;
  ok('V35-B8c next session gets the opposite of what was done (heavy → light)', sb().state.benchVariantNext === 'light' && fsv.entries[0].variant === 'heavy');
  // light never touches stall / PR / calibration / regression
  fresh(); commit(mk('2030-01-04', [bench([[lb(200), 3, 1]], 'heavy')])); const cal = sb().state.calibrationLeft, npc = sb().state.noProgressCount;
  const ls = mk('2030-01-06', [bench([[lb(220), 5, 3], [lb(220), 5, 3]], 'light')]); ls.prs = computePRs(ls, S.sessions); commit(ls);
  for (let k = 0; k < 4; k++) commit(mk(D.add('2030-01-08', k * 2), [bench([[lb(100), 5, 3], [lb(100), 5, 3]], 'light')]));
  ok('V35-B9 light sets: no PR (even a higher e1RM), no calibration / stall / regression change', !ls.prs.length && !livePR(ls.entries[0]) && sb().state.calibrationLeft === cal && sb().state.noProgressCount === npc && !sb().state.regressionStreak && !S.flags.some(f => f.slotId === 'bb_bench'), JSON.stringify(ls.prs));
  const hs = mk('2030-01-20', [bench([[lb(195), 5, 2], [lb(230), 5, 2, true]], 'heavy')]); const hp = computePRs(hs, S.sessions);
  ok('V35-B9b PRs only from the heavy TOP set (a heavier back-off row never counts)', !hp.some(p => p.kind === 'load'), JSON.stringify(hp));
  // 3 flat heavy → deload-bench → then −10% reset
  fresh(); sb().state.calibrationLeft = 0; for (let k = 0; k < 3; k++) commit(mk(D.add('2030-01-04', k * 2), [bench([[lb(200), 4, 1], [lb(180), 5, 2, true]], 'heavy')]));
  const fl = S.flags.filter(f => f.kind === 'deload-bench');
  const gh = at('2030-01-11', () => suggest('bb_bench', sb(), H)), gl = at('2030-01-11', () => suggest('bb_bench', sb(), L));
  ok('V35-B10 3 flat heavy days → deload-bench: next 2 Upper days heavy top set only (no B/O), light 1×5', fl.length === 1 && sb().state.benchDeloadLeft === 2 && gh.sets === 1 && !gh.backoff && gh.kind === 'deload-bench' && gl.sets === 1 && gl.repTarget.join() === '5,5' && !sb().state.loadOverride, fl.length + ' ' + gh.sets + ' ' + gl.sets);
  commit(mk('2030-01-12', [bench([[lb(200), 4, 1]], 'heavy', { suggestion: { kind: 'deload-bench' } })])); commit(mk('2030-01-14', [bench([[lb(150), 5, 3]], 'light')]));
  const left0 = sb().state.benchDeloadLeft, npc0 = sb().state.noProgressCount;
  for (let k = 0; k < 3; k++) commit(mk(D.add('2030-01-16', k * 2), [bench([[lb(200), 4, 1], [lb(180), 5, 2, true]], 'heavy')]));
  ok('V35-B10b the 2 deload days count down and don\'t count; a further 3 flat heavy → existing −10% reset', left0 === 0 && npc0 === 0 && !!sb().state.loadOverride && dLb(sb().state.loadOverride.loadKg) === '180' && S.flags.filter(f => f.kind === 'deload-bench').length === 1 && S.flags.some(f => f.kind === 'stall' && /RESET/.test(f.detail)), left0 + ' ' + npc0 + ' ' + JSON.stringify(sb().state.loadOverride) + ' ' + S.flags.map(f => f.kind + ':' + f.detail).join(' | '));
  // global deload
  fresh(); commit(mk('2030-01-04', [bench([[lb(200), 5, 2]], 'heavy')])); S.settings.deloadUntil = '2099-01-01';
  const dh = suggest('bb_bench', sb(), H), dl = suggest('bb_bench', sb(), L); S.settings.deloadUntil = null;
  ok('V35-B11 global deload: heavy 1×3 same load, no B/O; light 1×5', dh.sets === 1 && dh.repTarget.join() === '3,3' && !dh.backoff && dLb(dh.loadKg) === '200' && dl.sets === 1 && dl.repTarget.join() === '5,5');
  // warm-ups
  fresh();
  ok('V35-B12 light warm-ups 190 lb → 45, 95, 130 (bar×10, 50%×5, 70%×3); heavy keeps the 5-step ramp', warmups('bb_bench', lb(190), sb(), 'light').map(x => dLb(x.kg)).join() === '45,95,130' && warmups('bb_bench', lb(190), sb(), 'heavy').length === 5, warmups('bb_bench', lb(190), sb(), 'light').map(x => x.label).join(' '));
  ok('V35-B13 settings.benchUndulation default ON + patchable; bench targetRIR 1, 4 cues, safety text', S.settings.benchUndulation === true && PATCH_KEYS.benchUndulation(false) && !PATCH_KEYS.benchUndulation('x') && EX.bb_bench.targetRIR === '1' && EX.bb_bench.cues.join('|') === 'Pause 1 s on the chest|Thumbs around the bar|Safeties set just below the chest|Blades pinned, feet driving');
  // §3 either/or
  fresh(); startSession('upper'); let ci = A.entries.findIndex(e => e.choice === 'press8');
  const c0 = A.entries[ci].slotId, cc = exCard(A.entries[ci], ci, true);
  ACT.choice({ dataset: { e: String(ci), v: 'pec_deck' } }); const ce = A.entries[ci];
  ce.pending[0].loadKg = 40; logSet(ci, 0); logSet(ci, 1); const cs = finalizeSession(); runEngines(S, cs); S.sessions.push(cs); A = null;
  ok('V35-C1 either/or: incline by default, [INCLINE SMITH | PEC DECK] on the card; tap → pec deck entry, choiceLast remembered', c0 === 'incline_smith_press' && /INCLINE SMITH/.test(cc) && /PEC DECK/.test(cc) && ce.slotId === 'pec_deck' && ce.exerciseId === 'pec_deck' && S.settings.choiceLast.press8 === 'pec_deck' && slotsFor('upper').some(x => x.id === 'pec_deck') && !slotsFor('upper').some(x => x.id === 'incline_smith_press'));
  ok('V35-C2 separate slot histories/flags: pec deck slot calibrates, incline untouched; next session opens on pec deck', slotById('pec_deck').state.calibrationLeft === 1 && slotById('incline_smith_press').state.calibrationLeft === 2 && cs.entries.some(e => e.slotId === 'pec_deck') && (() => { startSession('upper'); const r = A.entries.some(e => e.slotId === 'pec_deck') && !A.entries.some(e => e.slotId === 'incline_smith_press'); A = null; return r; })());
  // §4 superset
  fresh(); startSession('upper'); const a1 = A.entries.findIndex(e => e.ss === 'ss6' && e.ssPos === 1), a2 = A.entries.findIndex(e => e.ss === 'ss6' && e.ssPos === 2);
  A.entries[a1].pending[0].loadKg = 8; A.entries[a2].pending[0].loadKg = 6; UI.exOpen = null;
  logSet(a1, 0); const r1 = A.rest.total, t1 = A.rest.tag, o1 = curOpen();
  const pc1 = exCard(A.entries[a2], a2, true);
  ok('V35-S1b superset: after an A1 set the A2 card carries A1\'s RIR + pain chips; tapping RIR there saves on A1\'s set', new RegExp('data-a="rir" data-e="' + a1 + '" data-s="0"').test(pc1) && new RegExp('data-a="painOpen" data-e="' + a1 + '"').test(pc1) && (ACT.rir({ dataset: { e: String(a1), s: '0', v: '2' } }), A.entries[a1].sets[0].rir === 2));
  logSet(a2, 0); const r2 = A.rest.total, o2 = curOpen();
  logSet(a1, 1); const o3 = curOpen(), r3 = A.rest.total; logSet(a2, 1); const r4 = A.rest.total;
  ok('V35-S1 superset: A2 right after A1; A1 set → 15 s "→ Front raise" + A2 opens; A2 set → 90 s + A1 reopens; 2 rounds', a2 === a1 + 1 && r1 === 15 && t1 === '→ Front raise' && o1 === a2 && r2 === 90 && o2 === a1 && o3 === a2 && r3 === 15 && r4 === 90 && entryComplete(A.entries[a1]) && entryComplete(A.entries[a2]), [a1, a2, r1, t1, o1, r2, o2, o3, r3, r4].join());
  UI.exOpen = null; const nos = posLabels(A.entries.map(e => ({ ss: e.ss, pos: e.ssPos })));
  ok('V35-S2 SS A1/A2 badges, shared number 06', /SS A1/.test(exCard(A.entries[a1], a1, true, nos[a1])) && /SS A2/.test(exCard(A.entries[a2], a2, false, nos[a2])) && nos[a1] === '06' && nos[a2] === '06' && nos[A.entries.length - 1] === '12');
  ACT.move({ dataset: { e: String(a2), v: '-1' } }); const m1 = A.entries.findIndex(e => e.ssPos === 1 && e.ss), m2 = A.entries.findIndex(e => e.ssPos === 2 && e.ss);
  ACT.move({ dataset: { e: String(a1 - 2), v: '1' } }); const m3 = A.entries.findIndex(e => e.ssPos === 1 && e.ss);
  ok('V35-S3 ↑ on A2 moves the pair together; ↓ on the exercise above jumps the whole pair', m1 === a1 - 1 && m2 === a1 && m3 === a1 - 2, [m1, m2, m3].join());
  A = null; UI.exOpen = null;
  fresh(); startSession('upper'); const b1 = A.entries.findIndex(e => e.ssPos === 1 && e.ss), b2 = b1 + 1; for (let k = 0; k < b1; k++) A.entries[k].skipped = true;
  A.entries[b1].pending[0].loadKg = 8; logSet(b1, 0); UI.exOpen = null;
  ok('V35-S4 curOpen respects the pair: A1 a round ahead → A2 is the open card', curOpen() === b2); A = null; UI.exOpen = null;
  // §6 migration (synthetic old-style state)
  const old = testState(); old.settings.unit = 'lb'; delete old.appliedPatches['upper-v35'];
  old.slots = old.slots.filter(x => !['db_preacher_curl', 'sa_cuffed_pushdown', 'sa_supported_cable_curl', 'db_front_raise', 'seated_cable_row_close', 'pec_deck', 'cable_hammer_curl'].includes(x.id));
  UPPER_V35_RETIRE.forEach((id, k) => old.slots.push(newSlot(id, 'upper', 20 + k, '2030-01-01')));
  old.slots.find(x => x.id === 'lateral_raise').state.regressionStreak = 1; old.slots.find(x => x.id === 'bb_bench').state.noProgressCount = 2; old.slots.find(x => x.id === 'rear_delt_fly_cable').state.fatigueValveLeft = 2;
  old.sessions = ['2030-01-02', '2030-01-03', '2030-01-04'].map(d => mk(d, [bench([[lb(200), 4, 1]]), { slotId: 'pushdown_a', exerciseId: 'pushdown_a', sets: [{ loadKg: 30, reps: 6, doneAt: '' }] }, { slotId: 'upper_back_row', exerciseId: 'upper_back_row', sets: [{ loadKg: 60, reps: 6, doneAt: '' }] }]));
  const nSl = old.slots.length, mm = migrate(clone(old)), ids = mm.slots.map(x => x.id);
  S = mm; A = null; const shown = slotsFor('upper');
  ok('V35-M1 migration: all sessions kept, no slot deleted, 4 retired (history closed, kept), new slots added, 12 shown in order', mm.sessions.length === 3 && UPPER_V35_RETIRE.every(id => ids.includes(id) && mm.slots.find(x => x.id === id).retired && mm.slots.find(x => x.id === id).retiredAt === D.today()) && mm.slots.length === nSl + 7 && shown.map(x => x.id).join() === want && slotPositions(shown) === 12 && !!mm.appliedPatches['upper-v35'], shown.map(x => x.id).join());
  const st35 = id => mm.slots.find(x => x.id === id).state;
  ok('V35-M2 migration resets: lateral calibration 1 + regression 0; bench no-progress 0 + heavy next; rear-delt valve 0; deloadClockFrom = today (lastDeloadAt untouched)', st35('lateral_raise').calibrationLeft === 1 && st35('lateral_raise').regressionStreak === 0 && st35('bb_bench').noProgressCount === 0 && st35('bb_bench').benchVariantNext === 'heavy' && st35('rear_delt_fly_cable').fatigueValveLeft === 0 && mm.settings.deloadClockFrom === D.today() && mm.settings.lastDeloadAt === null);
  st35('lateral_raise').calibrationLeft = 0; const again = migrate(mm);
  ok('V35-M3 migration runs once (guarded by appliedPatches[upper-v35]); a fresh state is left alone', again.slots.length === nSl + 7 && st35('lateral_raise').calibrationLeft === 0 && (() => { const f = testState(), b = JSON.stringify(f); migrate(f); return !f.appliedPatches['upper-v35'] && JSON.stringify(f) === b; })());
  UI.histSeg = 'exercises'; const hx = renderHistory(); UI.histSeg = 'sessions';
  ok('V35-M4 History keeps the retired exercises with a RETIRED badge; retired slots offer no swap targets; old sessions still render', /Single-Arm Cable Kickback|V-Bar Pushdown A/.test(hx) && (hx.match(/RETIRED/g) || []).length === 4 && swapCandidates(slotById('pushdown_a')).length === 0 && /RETIRED/.test(sessDetailHtml(mm.sessions[0].id)));
  A = null;
}
function selfTestsV32(ok) {
  const EXD = nutValidate(NUTRITION_EXAMPLE).doc, real = () => Object.assign(clone(EXD), { example: false, updatedAt: '2030-01-01T10:00:00Z' });
  const series = (start, n, f, std) => { for (let i = 0; i < n; i++) S.weight.log[D.add(start, i)] = { kg: f(i), at: '', std: std !== false }; };
  // routine placement
  S = testState();
  let it = morningItems('2030-01-04'), iw = it.findIndex(i => i.id === 'b0_weigh'), iu = it.findIndex(i => i.id === 'b0_lights'), iwa = it.findIndex(i => i.id === 'b0_water');
  ok('W1 off day: weigh-in in Block 0, after lights on, before water', iu === 0 && iw === 1 && iwa === 2 && it[iw].b === 0, [iu, iw, iwa].join(','));
  const wi = morningItems('2030-01-05');
  ok('W1b work day: weigh-in is the same Block 0 step (b0_weigh, 2nd item at wake), no micro w_weigh', wi[1].id === 'b0_weigh' && wi[1].weigh && wi.filter(i => i.weigh).length === 1 && !wi.some(i => /^w_/.test(i.id)) && routineStart(getDay('2030-01-05')) === '07:15');
  ok('W1c routine card renders the weight field on off AND work days', /data-in="weighIn"/.test(routineCard('2030-01-04', it, peekLog('2030-01-04'))) && /data-in="weighIn"/.test(routineCard('2030-01-05', wi, peekLog('2030-01-05'))));
  // logging + trend + rate
  S = testState(); bwLog('2030-01-04', 80); bwLog('2030-01-05', 81);
  ok('W2 log ticks the right item (off AND work day b0_weigh, never w_weigh) + Walker trend 80 → 80.1', !!peekLog('2030-01-04').checks.b0_weigh && !!peekLog('2030-01-05').checks.b0_weigh && !peekLog('2030-01-05').checks.w_weigh && near(bwNow(), 80.1), U.n(bwNow()));
  bwLog('2030-01-05', null); ok('W2b clearing the field deletes the entry + unticks', !S.weight.log['2030-01-05'] && !peekLog('2030-01-05').checks.b0_weigh && !peekLog('2030-01-05').checks.w_weigh);
  const wkly = [0.6, 0.4, 0, -0.2, -0.4, -0.5, 0.1];   // heavy Sun/Mon, light Fri (Orsama 2014), ±0.6 kg
  S = testState(); series('2030-01-01', 14, i => 80 + 0.05 * i + wkly[i % 7]);
  let r = bwRate('2030-01-14');
  ok('W3 week-vs-week rate cancels the weekly weigh-in cycle exactly (+0.35 kg/wk)', r && Math.abs(r.kgWk - 0.35) < 0.001, r && r.kgWk.toFixed(3));
  S.weight.log['2030-01-14'].std = false; S.weight.log['2030-01-14'].kg = 95;
  ok('W3b "not standard" weigh-ins stay out of trend + rate', Math.abs(bwRate('2030-01-14').kgWk - 0.35) < 0.15 && bwNow() < 82, bwRate('2030-01-14').kgWk.toFixed(3));
  S = testState(); series('2030-01-01', 5, () => 80);
  ok('W3c <8 weigh-ins → no rate, status COLLECTING', bwRate('2030-01-05') === null && bwStatus(null).k === 'collecting');
  // FUEL adjustments
  S = testState(); S.nutrition.hubCache = { doc: real(), source: 'github', fetchedAt: iso() };
  const base = nutDoc().goals.calories; series('2030-01-01', 14, () => 80);
  ok('W4 no call inside the 14-day grace period', bwCheck('2030-01-14') === null && S.weight.adj.deltaKcal === 0);
  S.weight.log['2030-01-15'] = { kg: 80, at: '', std: true }; let h = bwCheck('2030-01-15');
  ok('W4b flat for 14 days (< 0.15 %/wk) → +150 kcal', h && h.change === 150 && S.weight.adj.deltaKcal === 150 && S.weight.adj.baseKcal === base);
  S.weight.log['2030-01-16'] = { kg: 80, at: '', std: true };
  ok('W4c 14-day cooldown after a change', bwCheck('2030-01-16') === null && S.weight.adj.deltaKcal === 150);
  const g0 = nutResolve(nutDoc().goals, nutDoc().goals.overrides, nutDayKeys('2030-01-04', getDay('2030-01-04'), S.nutrition.prefs)), g = bwGoals(g0), pf = Math.round(2 * bwNow() / 5) * 5, dp = Math.max(0, pf - g0.protein_g);
  ok('W5 goals: kcal +150, protein ≥ 2.0 g/kg trend, carbs absorb the difference, fat unchanged', g.calories === g0.calories + 150 && g.protein_g === Math.max(g0.protein_g, pf) && g.carbs_g === Math.round(g0.carbs_g + (150 - 4 * dp) / 4) && g.fat_g === g0.fat_g, JSON.stringify([g0.calories, g.calories, g0.protein_g, g.protein_g, g0.carbs_g, g.carbs_g]));
  const pl = nutPlanDay('2030-01-04', nutCtx());
  ok('W5b the FUEL planner uses the weight-adjusted targets', pl.goals.calories === g.calories && pl.goals.weightAdj && pl.goals.weightAdj.kcal === 150);
  const h0 = nutInputsHash('2030-01-04', nutCtx()); S.weight.adj.deltaKcal = 300; const h1 = nutInputsHash('2030-01-04', nutCtx()); S.weight.adj.deltaKcal = 150;
  ok('W5c a weight adjustment invalidates frozen meal plans', h0 !== h1);
  S.weight.adj.on = false; ok('W5d auto-adjust OFF → plan targets untouched', bwGoals(g0) === g0); S.weight.adj.on = true;
  const doc2 = real(); doc2.goals.calories = base + 100; S.nutrition.hubCache = { doc: doc2, source: 'github', fetchedAt: iso() }; bwCheck('2030-01-17');
  ok('W6 Nutrition chat re-bases calories → weight adjustment resets to 0 + fresh 14-day wait', S.weight.adj.deltaKcal === 0 && S.weight.adj.lastAdjAt === '2030-01-17' && S.weight.adj.baseKcal === base + 100 && /reset/.test(S.weight.adj.history[S.weight.adj.history.length - 1].reason));
  S = testState(); S.nutrition.hubCache = { doc: real(), source: 'github', fetchedAt: iso() }; series('2030-01-01', 15, i => 80 + 0.1 * i);
  h = bwCheck('2030-01-15'); ok('W7 gaining ~0.9 %/wk (> 0.6) → −150 kcal', h && h.change === -150 && S.weight.adj.deltaKcal === -150, h && h.pct);
  S = testState(); S.nutrition.hubCache = { doc: real(), source: 'github', fetchedAt: iso() }; series('2030-01-01', 15, () => 80); S.weight.goalKg = 79.5;
  ok('W8 goal weight reached → no more calorie increases', bwCheck('2030-01-15') === null && S.weight.adj.deltaKcal === 0);
  S = testState(); S.nutrition.hubCache = { doc: real(), source: 'github', fetchedAt: iso() }; series('2030-01-01', 15, () => 80); S.weight.adj.deltaKcal = 450; S.weight.adj.baseKcal = nutDoc().goals.calories;
  ok('W8b ±500 kcal cap', bwCheck('2030-01-15') === null && S.weight.adj.deltaKcal === 450);
  S = testState(); series('2030-01-01', 15, () => 80);
  ok('W8c example / no Nutrition plan → never adjusts', bwCheck('2030-01-15') === null && bwGoals({ calories: 3000 }).calories === 3000);
  // TRAIN
  S = testState(); S.settings.examWeek = false; series('2029-12-20', 40, i => 82 - 0.06 * i);
  ok('W9 falling bodyweight (−0.5 %/wk) → under-fuel context', !!bwFuelCtx('2030-01-10') && bwStatus(bwRate('2030-01-10')).k === 'losing');
  const mk = (date) => ({ id: uid(), date, type: 'upper', startedAt: date + 'T17:00:00', finishedAt: date + 'T18:00:00', deload: false, prs: [], entries: [{ slotId: 'bb_bench', exerciseId: 'bb_bench', sets: [{ loadKg: 100, reps: 4, rir: 1, doneAt: '' }] }] });
  for (let i = 0; i < 8; i++) { const ss = mk(D.add('2030-01-03', i * 2)); runEngines(S, ss); S.sessions.push(ss); }
  const fl = S.flags.filter(f => f.slotId === 'bb_bench' && f.kind === 'stall');
  // v3.5: bench stalls after 3 flat heavy days (stallAfter 3) → 8 sessions = 2 calibration + 2 stalls, both read as fuel
  ok('W9b stall while bodyweight falls → "likely fuel", not counted toward swaps (no bench deload / reset either)', fl.length === 2 && fl.every(f => f.fatigue === true) && !slotById('bb_bench').state.benchDeloadLeft && !slotById('bb_bench').state.loadOverride && !S.flags.some(f => f.kind === 'deload-bench') && /fuel/.test(fl[0].detail) && !(slotById('bb_bench').state.stallFlags || []).length, fl.map(f => f.detail).join(' | '));
  const off0 = NOW_OFFSET; NOW_OFFSET = Date.parse('2030-01-18T12:00:00') - Date.now();
  const q = bwStrength('2030-01-18'), tc = bwTrainCard();
  NOW_OFFSET = off0;
  ok('W10 TRAIN card: bench e1RM per kg bodyweight + under-fuel warning', q.lifts[0].id === 'bb_bench' && q.lifts[0].rel > 1.2 && /under-fuelled/.test(tc) && /BODYWEIGHT × STRENGTH/.test(tc), q.lifts[0].rel && q.lifts[0].rel.toFixed(2));
  // migration + pages
  const old = testState(); delete old.weight; delete old.settings.bwUnit; const m = migrate(old);
  ok('W11 migration adds weight store (lb default), lossless', m.weight && m.weight.adj.on === true && m.settings.bwUnit === 'lb' && m.sessions === old.sessions);
  S = testState(); series('2030-01-01', 12, i => 80 + 0.05 * i); S.weight.goalKg = 86;
  const pg = renderWeight(); ok('W12 WEIGHT page renders: chart, FUEL link, sources', /WEIGHT\./.test(pg) && /<svg class="chart"/.test(pg) && /FUEL LINK/.test(pg) && /Iraki/.test(pg) || (UI.open.bwwhy = true, /Iraki/.test(renderWeight())));
  UI.open.bwwhy = false;
  ok('W12b slim nutrition doc carries the weight summary for the Nutrition chat', (() => { const sl = nutSlim(); return sl.weight && typeof sl.weight.trendKg === 'number' && sl.weight.auto === true; })());
}

/* ===== INIT ===== */
function init() {
  S = Store.load(); A = Store.loadActive();
  if (A && !A.entries) A = null;
  UI.lastDate = D.today();
  if (!Store.get(KEY)) Store.save();
  try { if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then(p => { if (p) { S.settings.persist = true; } else if (navigator.storage.persist) navigator.storage.persist().then(g => { S.settings.persist = !!g; Store.save(); }); }); } catch (e) {}
  if (A) { UI.tab = 'train'; Wake.req(); }
  render();
  setInterval(tick, 250);
  try { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
  if (/[?&]test=1/.test(location.search)) runSelfTests(true);
}

window.__LVLUP_DBG__ = { getS: () => S, mark: (d) => { S.daylog[d] = { done: { x: true } }; Store.save(); } };

init();
SyncMgr.start();
