/* on <owner>.github.io the GitHub owner is known: prefill it (the token is still entered by hand) */
function ghPagesOwner() { try { const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname); return m ? m[1] : ''; } catch (e) { return ''; } }
/* ===== MORE hub · CHATS · sync + nutrition settings cards ===== */
function renderMore() {
  const items = [
    ['history', 'HISTORY', S.sessions.length + ' sessions · PRs · charts'],
    ['weight', 'WEIGHT', (() => { const t = bwNow(), r = bwRate(D.today()); return t ? 'Trend ' + BWU.f(t) + ' ' + BWU.u() + (r ? ' · ' + BWU.sgn(r.kgWk, 2) + '/wk · ' + bwStatus(r).t : '') : 'Daily weigh-in · trend · FUEL + TRAIN link'; })()],
    ['plan', 'PLAN', 'Days, events, work-day routine times'],
    ['chats', 'CHATS', S.chats.items.filter(c => !c.deleted).length + ' project chats'],
    ['inspo', 'INSPO / GEAR', 'Reels, sounds, buy list'],
    ['settings', 'SETTINGS', 'Units, routine, sync, data']
  ];
  return `<header class="hdr2"><h1>MORE.</h1><span class="mono dim small">v${VERSION}</span></header><div class="card">${items.map(([v, t, d]) => `<button class="srow" data-a="tab" data-v="${v}"><span class="grow"><span class="disp" style="font-size:22px">${t}</span><span class="dim small" style="display:block">${esc(d)}</span></span><span class="amber disp" style="font-size:20px">›</span></button>`).join('')}</div>`;
}
function renderChats() {
  const list = S.chats.items.filter(c => !c.deleted).slice().sort((a, b) => String(b.lastUsed || '').localeCompare(String(a.lastUsed || '')) || 0);
  let h = `<header class="hdr2"><h1>CHATS.</h1><span class="row gap6"><button class="btn sm ghost" data-a="chatsRefresh" aria-label="refresh">↻</button>${backBtn()}</span></header>
    <div class="small muted" style="margin:0 2px 6px">Every chat in the "Leveling up" project. Chats can register their own link via <span class="mono">hub/chats</span>; newest edit wins per chat.</div>`;
  h += `<div class="card">${list.map(c => `<div class="lnk">${safeUrl(c.url) ? `<a href="${esc(safeUrl(c.url))}" target="_blank" rel="noopener" data-chat="${esc(c.id)}"><b>${esc(c.name)} <span class="amber">↗</span></b><small>${esc(c.purpose || '')}${okIso(c.lastUsed) ? ' · used ' + D.short(D.ymdOfIso(c.lastUsed)) : ''}</small></a>`
    : `<div class="grow"><b>${esc(c.name)}</b><small class="dim" style="display:block;font:11.5px/1.3 var(--f-mono)">${esc(c.purpose || '')} · no link yet</small></div>`}<button class="btn sm ghost" data-a="chatEdit" data-v="${esc(c.id)}">EDIT</button></div>`).join('')}</div>
    <button class="btn big" data-a="chatEdit" data-v="">+ ADD CHAT</button>
    <div class="dim tiny mono" style="margin-top:8px">${S.chats.hubSeenAt ? 'hub checked ' + ago(S.chats.hubSeenAt) : 'hub not checked yet'}</div>`;
  return h;
}
function chatSheet(id) {
  const c = id ? S.chats.items.find(x => x.id === id) : null;
  return `<div class="grab"></div><h2>${c ? 'EDIT CHAT' : 'ADD CHAT'}</h2>
    <div class="field"><span class="lbl">NAME</span><input class="inp" id="chN" value="${esc(c ? c.name : '')}"></div>
    <div class="field"><span class="lbl">PURPOSE</span><input class="inp" id="chP" value="${esc(c ? c.purpose || '' : '')}"></div>
    <div class="field"><span class="lbl">URL (https://claude.ai/chat/…)</span><input class="inp" id="chU" inputmode="url" value="${esc(c ? c.url || '' : '')}" placeholder="https://"></div>
    <button class="btn primary big" data-a="chatSave" data-v="${esc(id || '')}">SAVE</button>
    <div class="row between" style="margin-top:6px"><button class="link" data-a="closeSheet">Cancel</button>${c ? `<button class="link" style="color:var(--danger-txt)" data-a="chatDel" data-v="${esc(c.id)}">${UI.delConfirm === c.id ? 'Tap again to delete' : 'Delete'}</button>` : ''}</div>`;
}
function syncCard() {
  const lbl = { on: 'ON', off: 'OFF', offline: 'OFFLINE', error: 'ERROR', blocked: 'BLOCKED', conflict: 'CONFLICT' };
  const g = GitHub.cfg() || {};
  return `<div class="card"><h2>SYNC</h2>${SyncMgr.statusRows().map(r => `<div class="set-row"><span class="k">${esc(r.label)}<small>${esc(r.detail)}</small></span><span class="badge ${r.status === 'on' ? 'a' : (r.status === 'error' || r.status === 'conflict') ? 'r' : ''}">${lbl[r.status] || esc(r.status)}</span></div>`).join('')}
    <div class="row gap6" style="margin-top:6px"><button class="btn grow" data-a="syncNow">SYNC NOW</button><button class="btn grow" data-a="copyProgress">COPY PROGRESS FOR CLAUDE</button></div>
    <h3>GITHUB DATA REPO</h3><div class="small dim">Fine-grained token limited to the private data repo (Contents: read/write). Stored only on this device — never synced, never exported.</div>
    <div class="row" style="gap:6px;margin-top:6px"><input class="inp grow" id="ghO" placeholder="owner" value="${esc(g.owner || ghPagesOwner())}" autocapitalize="off"><input class="inp grow" id="ghR" placeholder="level-up-data" value="${esc(g.repo || '')}" autocapitalize="off"><input class="inp" style="width:84px" id="ghB" placeholder="main" value="${esc(g.branch || '')}" autocapitalize="off"></div>
    <input class="inp" style="width:100%;margin-top:6px" id="ghT" type="password" autocomplete="off" placeholder="${g.token ? 'token saved — leave blank to keep' : 'github_pat_…'}">
    <div class="row gap6" style="margin-top:6px"><button class="btn primary grow" data-a="ghSave">SAVE</button><button class="btn grow" data-a="ghTest">TEST</button>${g.token ? '<button class="btn danger" data-a="ghForget">FORGET</button>' : ''}</div></div>`;
}
function nutSettingsCard() {
  const c = S.nutrition.hubCache, ex = isExample();
  return `<div class="card"><h2>FUEL DATA</h2><div class="set-row"><span class="k">hub/nutrition<small>${c ? (ex ? 'EXAMPLE fixture loaded' : 'from ' + esc(c.source) + ' · ' + esc(c.doc.updatedAt)) : 'waiting for the Nutrition chat'}</small></span>${ex ? '<span class="badge a">EXAMPLE</span>' : ''}</div>
    <div class="row gap6">${!c || ex ? '<button class="btn grow" data-a="nutExample">LOAD EXAMPLE (TEST)</button>' : ''}${ex ? '<button class="btn grow danger" data-a="nutClearExample">CLEAR EXAMPLE</button>' : ''}</div></div>`;
}
