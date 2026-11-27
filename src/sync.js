/* ===== SYNC ADAPTERS — one interface: { name, label, status, init(), pull(), push(state, active), readHub(name), writeHub?(name, data), writeSlim?(data) }
   LocalOnly (always on) · ClaudeDb (artifact db; per-user docs data/users/<id>/meta + chunkN; shared hub/…) · GitHub (contents API; disabled until token + repo set)
   The GitHub token lives ONLY in localStorage (key lvlup.gh) on this device — never in S, never in cloud pushes or exports. ===== */
const GH_KEY = 'lvlup.gh';
const b64enc = s => { const u = new TextEncoder().encode(s); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(b); };
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0)));
const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r('__timeout__'), ms))]);
const stripSecrets = o => JSON.parse(JSON.stringify(o, (k, v) => /token|secret|password/i.test(k) ? undefined : v));
function hubUpdated(d) { return d && (d.updatedAt || d.updated_at) ? String(d.updatedAt || d.updated_at) : ''; }

const LocalOnly = {
  name: 'local', label: 'This device (localStorage)', status: 'on', detail: '',
  async init() { this.status = Store.failed ? 'error' : 'on'; return true; },
  async pull() { return null; }, async push() { return true; }, async readHub() { return null; }
};

const ClaudeDb = {
  name: 'claudeDb', label: 'Claude account (artifact db)', status: 'off', detail: 'not in a Claude artifact', db: null, base: null, on: false, lastPushed: null, CHUNK: 180000, watching: {},
  async init() {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') { this.status = 'off'; return false; }
      const db = await window.claude.use('db'), user = await window.claude.use('user');
      if (!db || !user) { this.status = 'off'; return false; }
      const id = await user.id(); if (!id) { this.status = 'off'; return false; }
      this.db = db; this.base = 'data/users/' + id; this.on = true; this.status = 'on'; this.detail = this.base;
      return true;
    } catch (e) { this.status = 'off'; this.detail = 'unavailable'; return false; }
  },
  async pull() {
    if (!this.on) return null;
    const meta = await withTimeout(this.db.doc(this.base + '/meta').get(), 10000);
    if (meta === '__timeout__') throw new Error('meta read timed out');
    const m = meta.exists ? meta.data() : null; if (!m || !m.n) return null;
    let str = '';
    for (let i = 0; i < m.n; i++) { const c = await withTimeout(this.db.doc(this.base + '/chunk' + i).get(), 10000); if (c === '__timeout__') throw new Error('chunk ' + i + ' read timed out'); if (!c.exists) throw new Error('missing chunk ' + i); str += c.data().s; }
    let active = null; try { active = m.active ? JSON.parse(m.active) : null; } catch (e) {}
    return { state: JSON.parse(str), active, updatedAt: m.updatedAt || '' };
  },
  async push(state, active) {
    if (!this.on) return false;
    const str = JSON.stringify(state), n = Math.max(1, Math.ceil(str.length / this.CHUNK));
    for (let i = 0; i < n; i++) await this.db.doc(this.base + '/chunk' + i).set({ s: str.slice(i * this.CHUNK, (i + 1) * this.CHUNK) });
    await this.db.doc(this.base + '/meta').set({ n, updatedAt: state.updatedAt, active: active ? JSON.stringify(active) : '', app: 'levelup', v: 1 });
    this.lastPushed = state.updatedAt; this.status = 'on'; return true;
  },
  async readHub(name) {
    if (!this.on) return null;
    const r = await withTimeout(this.db.doc('hub/' + name).get(), 8000);
    if (r === '__timeout__' || !r || !r.exists) return null;
    return { data: r.data(), updatedAt: hubUpdated(r.data()), source: 'claudeDb' };
  },
  async writeHub(name, data) { if (!this.on) return false; await this.db.doc('hub/' + name).set(data); return true; },
  async writeSlim(data) { if (!this.on) return false; await this.db.doc(this.base + '/nutrition').set(data); return true; },
  watchHub(name, cb) {
    if (!this.on || this.watching[name]) return;
    try { const d = this.db.doc('hub/' + name); if (typeof d.onSnapshot === 'function') { this.watching[name] = d.onSnapshot(s => { try { if (s && s.exists) cb({ data: s.data(), updatedAt: hubUpdated(s.data()), source: 'claudeDb' }); } catch (e) {} }); } } catch (e) {}
  }
};

const GitHub = {
  name: 'github', label: 'GitHub data repo', status: 'off', detail: 'set token + repo in Settings', on: false, shas: {}, lastPushed: null, PART: 700 * 1024, API: 'https://api.github.com', DEBOUNCE: 20000, MIN_GAP: 15000, lastPutAt: 0, lastPayload: null, flushing: false,
  cfg() { try { const c = JSON.parse(Store.get(GH_KEY) || 'null'); return c && c.token && c.owner && c.repo ? Object.assign({ branch: 'main' }, c) : (c || null); } catch (e) { return null; } },
  ready() { const c = this.cfg(); return !!(c && c.token && c.owner && c.repo); },
  inClaudeFrame() { try { return !!window.claude || /claude\.ai|claudeusercontent/.test(location.hostname); } catch (e) { return true; } },
  url(path) { const c = this.cfg(); return `${this.API}/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${path}`; },
  async req(method, path, body, raw) {
    const c = this.cfg(), payload = body ? JSON.stringify(body) : undefined;
    const r = await withTimeout(fetch(this.url(path) + (method === 'GET' ? '?ref=' + encodeURIComponent(c.branch || 'main') : ''), {
      method, headers: { 'Authorization': 'Bearer ' + c.token, 'Accept': raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: payload, cache: 'no-store', keepalive: !!(this.flushing && payload && payload.length < 60000) }), 15000);
    if (r === '__timeout__') throw new Error(method + ' ' + path + ' timed out');
    if (raw) { let t = null; try { t = await r.text(); } catch (e) {} return { status: r.status, ok: r.ok, text: t }; }
    let j = null; try { j = await r.json(); } catch (e) {}
    return { status: r.status, ok: r.ok, json: j };
  },
  async init() {
    this.on = false; this.pulledOk = false;
    if (!this.ready()) { this.status = 'off'; this.detail = 'set token + repo in Settings'; return false; }
    const c = this.cfg();
    try {
      const r = await withTimeout(fetch(`${this.API}/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`, { headers: { 'Authorization': 'Bearer ' + c.token, 'Accept': 'application/vnd.github+json' }, cache: 'no-store' }), 10000);
      if (r === '__timeout__') { this.status = 'offline'; this.detail = 'timeout'; return false; }
      if (r.status === 401 || r.status === 403) { this.status = 'error'; this.detail = 'token rejected (' + r.status + ')'; return false; }
      if (r.status === 404) { this.status = 'error'; this.detail = 'repo not found / no access'; return false; }
      if (!r.ok) { this.status = 'error'; this.detail = 'HTTP ' + r.status; return false; }
      this.on = true; this.status = 'on'; this.detail = c.owner + '/' + c.repo + '@' + (c.branch || 'main'); return true;
    } catch (e) {
      // TypeError "Failed to fetch": CSP / network. Inside the Claude artifact frame, api.github.com is blocked by CSP.
      this.status = 'blocked'; this.detail = this.inClaudeFrame() ? 'available in the GitHub-hosted version (the Claude artifact frame blocks api.github.com)' : 'network blocked: ' + (e && e.message); return false;
    }
  },
  async getFile(path) {
    const r = await this.req('GET', path);
    if (r.status === 404) { delete this.shas[path]; return null; }
    if (!r.ok) throw new Error('GET ' + path + ' ' + r.status);
    if (!r.json || !r.json.sha) throw new Error('GET ' + path + ': unreadable response');
    this.shas[path] = r.json.sha;
    let text = r.json.content ? b64dec(r.json.content) : '';
    // files over 1 MB come back without inline content (encoding "none") → fetch the raw bytes; never treat them as empty
    if (!text && (r.json.size > 0 || r.json.encoding === 'none')) {
      const rr = await this.req('GET', path, null, true);
      if (!rr.ok || !rr.text) throw new Error('GET ' + path + ': ' + r.json.size + ' bytes but no content');
      text = rr.text;
    }
    return { sha: r.json.sha, text };
  },
  async putFile(path, text, message, retry, onConflict) {
    const body = { message: message || ('levelup: update ' + path), content: b64enc(text), branch: this.cfg().branch || 'main' };
    if (this.shas[path]) body.sha = this.shas[path];
    const r = await this.req('PUT', path, body);
    if (r.ok) { this.shas[path] = r.json && r.json.content ? r.json.content.sha : null; return true; }
    if ((r.status === 409 || r.status === 422) && !retry) {   // stale sha → refetch; progress files only overwrite if the remote is not newer
      const cur = await this.getFile(path).catch(() => null);
      if (onConflict && !(await onConflict(cur))) { this.status = 'conflict'; this.detail = 'newer data on GitHub from another device — reopen the app to load it'; const e = new Error('conflict: ' + path); e.conflict = true; throw e; }
      return this.putFile(path, text, message, true, onConflict);
    }
    throw new Error('PUT ' + path + ' ' + r.status);
  },
  /* split a payload into ≤700 KB parts (pure; exported for tests) */
  /* split a payload into parts of ≤ PART UTF-8 bytes, cutting only between code points (pure; exported for tests) */
  bytes(str) { return new TextEncoder().encode(str).length; },
  split(str) {
    const parts = []; let cur = '', n = 0;
    for (const ch of str) { const cp = ch.codePointAt(0), b = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4; if (n + b > this.PART) { parts.push(cur); cur = ''; n = 0; } cur += ch; n += b; }
    if (cur || !parts.length) parts.push(cur); return parts;
  },
  async pull() {
    if (!this.on) return null;
    const f = await this.getFile('progress/state.json'); if (!f) return null;   // only a 404 means "no remote yet"
    if (!f.text) throw new Error('progress/state.json is empty or unreadable');
    let o = JSON.parse(f.text);
    if (o.chunked) { let s = ''; for (let i = 0; i < o.n; i++) { const p = await this.getFile('progress/state.part' + i + '.json'); if (!p || !p.text) throw new Error('missing part ' + i); s += p.text; } o = JSON.parse(s); }
    this.lastPayload = null;
    return { state: o.root, active: o.activeSession || null, updatedAt: o.updatedAt || (o.root && o.root.updatedAt) || '' };
  },
  async push(state, active) {
    if (!this.on) return false;
    const payload = JSON.stringify(stripSecrets({ app: 'levelup', updatedAt: state.updatedAt, root: state, activeSession: active || null }));
    if (payload === this.lastPayload) return true;   // nothing changed since the last commit
    const notNewer = async cur => { if (!cur || !cur.text) return true; try { const o = JSON.parse(cur.text); return !(String(o.updatedAt || '') > String(state.updatedAt || '')); } catch (e) { return false; } };
    this.lastPutAt = Date.now();
    if (this.bytes(payload) <= this.PART) await this.putFile('progress/state.json', payload, 'progress: ' + state.updatedAt, false, notNewer);
    else {
      // check BEFORE touching any part file: never overwrite a newer remote's parts
      const cur = await this.getFile('progress/state.json').catch(() => null);
      if (!(await notNewer(cur))) { this.status = 'conflict'; this.detail = 'newer data on GitHub from another device — reopen the app to load it'; const e = new Error('conflict: progress/state.json'); e.conflict = true; throw e; }
      const parts = this.split(payload);
      for (let i = 0; i < parts.length; i++) await this.putFile('progress/state.part' + i + '.json', parts[i], 'progress part ' + i);
      await this.putFile('progress/state.json', JSON.stringify({ app: 'levelup', chunked: true, n: parts.length, updatedAt: state.updatedAt }), 'progress: ' + state.updatedAt + ' (' + parts.length + ' parts)', false, notNewer);
    }
    this.lastPayload = payload; this.lastPushed = state.updatedAt; this.status = 'on'; this.detail = this.cfg().owner + '/' + this.cfg().repo + ' · saved ' + new Date().toLocaleTimeString(); return true;
  },
  async readHub(name) { if (!this.on) return null; const f = await this.getFile('hub/' + name + '.json'); if (!f || !f.text) return null; const d = JSON.parse(f.text); return { data: d, updatedAt: hubUpdated(d), source: 'github' }; },
  async writeHub(name, data) { if (!this.on) return false; if (!this.shas['hub/' + name + '.json']) await this.getFile('hub/' + name + '.json').catch(() => null); return this.putFile('hub/' + name + '.json', JSON.stringify(data, null, 2), name + ': update from app'); },
  async writeSlim(data) { if (!this.on) return false; if (!this.shas['progress/nutrition.json']) await this.getFile('progress/nutrition.json').catch(() => null); return this.putFile('progress/nutrition.json', JSON.stringify(data), 'nutrition slim'); }
};

/* ---------- CHATS merge (newer per-entry timestamp wins; tombstones keep deletions) ---------- */
function chatKey(c) { return (typeof c.id === 'string' && c.id) || String(c.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_'); }
const safeUrl = u => typeof u === 'string' && /^https:\/\//i.test(u.trim()) ? u.trim() : '';
const okIso = t => typeof t === 'string' && !isNaN(Date.parse(t)) ? t : null;
/* hub/chats is written by other chats: coerce every entry to {id,name,purpose,url(https only),lastUsed,updatedAt,deleted} or drop it */
function cleanChat(rc, docT) {
  if (!rc || typeof rc !== 'object' || typeof rc.name !== 'string' || !rc.name.trim()) return null;
  const o = { name: rc.name.trim().slice(0, 80), purpose: typeof rc.purpose === 'string' ? rc.purpose.slice(0, 200) : '', url: safeUrl(rc.url),
    lastUsed: okIso(rc.lastUsed), updatedAt: okIso(rc.updatedAt) || docT };
  o.id = chatKey({ id: rc.id, name: o.name }); if (rc.deleted === true) o.deleted = true;
  return o;
}
function mergeChats(local, remoteDoc) {
  let list = Array.isArray(remoteDoc) ? remoteDoc : (remoteDoc && typeof remoteDoc === 'object' && (remoteDoc.chats || remoteDoc.items)) || [];
  if (!Array.isArray(list)) list = [];
  const docT = okIso(hubUpdated(remoteDoc)) || '1970-01-01T00:00:00Z', out = local.map(c => Object.assign({}, c));
  list.forEach(raw => {
    const r = cleanChat(raw, docT); if (!r) return;
    const k = r.id;
    const i = out.findIndex(c => chatKey(c) === k || String(c.name || '').toLowerCase() === r.name.toLowerCase());
    if (i < 0) out.push(r);
    else if (Date.parse(r.updatedAt) > Date.parse(out[i].updatedAt || 0)) out[i] = Object.assign({}, out[i], r, { id: out[i].id, lastUsed: [out[i].lastUsed, r.lastUsed].filter(Boolean).sort().pop() || null });
    else if (r.lastUsed && (!out[i].lastUsed || r.lastUsed > out[i].lastUsed)) out[i].lastUsed = r.lastUsed;
  });
  return out;
}
function chatsHubDoc() { return { updatedAt: iso(), updatedBy: 'LEVEL UP app', chats: S.chats.items.map(c => ({ id: c.id, name: c.name, purpose: c.purpose || '', url: c.url || '', lastUsed: c.lastUsed || null, updatedAt: c.updatedAt, deleted: c.deleted || undefined })) }; }

/* ---------- manager ---------- */
const SyncMgr = {
  adapters: [LocalOnly, ClaudeDb, GitHub], timers: {}, slimTs: {}, busy: {}, again: {}, lastHubAt: null,
  remotes() { return this.adapters.filter(a => a !== LocalOnly && a.on); },
  isEmpty(st) { return !st.sessions.length && !Object.keys(st.daylog || {}).length; },
  async start() {
    await LocalOnly.init();
    await Promise.all([ClaudeDb.init(), GitHub.init()]);
    // pull: adopt the newest remote state if local is empty or older
    let best = null;
    this.adapters.forEach(a => { a.pulledOk = false; });
    for (const a of this.remotes()) { try { const r = await a.pull(); a.pulledOk = true; if (r && validRoot(r.state) && (!best || String(r.updatedAt) > String(best.updatedAt))) best = Object.assign({ from: a.name }, r); } catch (e) { a.on = false; a.status = 'offline'; a.detail = 'paused this session (pull failed: ' + String(e && e.message || e) + ') — reopen the app to retry'; } }   // a failed pull must never lead to a push over unread remote data
    // a local state born after the remote's last write never saw the remote data (fresh device / iOS storage eviction) → remote wins unless local has sessions
    const bornAfter = best && !S.sessions.length && String(S.createdAt || '') > String(best.updatedAt);
    // lineage: every device that ever synced shares the remote's createdAt. A local state with a DIFFERENT createdAt
    // (fresh install used before the token was entered, iOS storage eviction, …) must never be pushed over the remote:
    // the remote wins and the local state is kept as the backup copy (Settings → Data → Import can restore it).
    const foreign = !!(best && best.state.createdAt && S.createdAt !== best.state.createdAt);
    this.pulled = true;
    if (best && (this.isEmpty(S) || bornAfter || foreign || String(best.updatedAt) > String(S.updatedAt || ''))) {
      if (foreign && !this.isEmpty(S)) { try { Store.set('lvlup.v1.presync', JSON.stringify(S)); } catch (e) {} this.keptLocal = true; }
      S = migrate(best.state); if (best.active) A = best.active;
      Store.saveRaw(); Store.saveActiveRaw(); this.remotes().forEach(a => { a.lastPushed = S.updatedAt; });
      render(); toast('SYNCED FROM ' + (best.from === 'github' ? 'GITHUB' : 'CLOUD') + '.' + (this.keptLocal ? ' THIS DEVICE\'S OLDER DATA KEPT AS BACKUP.' : ''));
    } else if (this.remotes().length) this.queue(0);
    this.pendingPush = false;
    await this.refreshHub();
    ClaudeDb.watchHub('nutrition', r => { const rd = this.recDoc, d = rd ? nutMergeRecipes(r.data, rd) : r.data; if (nutApplyHub(d, 'claudeDb', { merged: !!rd })) { Store.save(); render(); } });
    ClaudeDb.watchHub('chats', r => { const m = mergeChats(S.chats.items, r.data); if (JSON.stringify(m) !== JSON.stringify(S.chats.items)) { S.chats.items = m; Store.save(); if (UI.tab === 'chats') render(); } });
  },
  queue(ms) {
    if (Store.disabled || !this.remotes().length) return;
    if (!this.pulled) { this.pendingPush = true; return; }   // never push before the first pull decided which state wins
    for (const a of this.remotes()) {
      let wait = ms == null ? (a.DEBOUNCE || 1500) : ms;
      if (a.MIN_GAP) wait = Math.max(wait, a.MIN_GAP - (Date.now() - (a.lastPutAt || 0)));   // GitHub: ≥15 s between commits
      clearTimeout(this.timers[a.name]); this.timers[a.name] = setTimeout(() => this.pushAll(a), wait);
    }
  },
  /* page hidden / closing: push everything now (GitHub's 20 s debounce must not lose the last set) */
  flush() {
    if (Store.disabled || !this.pulled || !this.remotes().length) return;
    Object.keys(this.timers).forEach(k => clearTimeout(this.timers[k])); this.timers = {};
    GitHub.flushing = true; Promise.resolve(this.pushAll()).finally(() => { GitHub.flushing = false; });
    if (this.slimDirty) { this.slimDirty = false; Object.keys(this.slimTs).forEach(k => clearTimeout(this.slimTs[k])); this.writeSlim(); }
  },
  async pushAll(only) {
    for (const a of (only ? [only] : this.remotes())) {
      if (!a.on || !a.pulledOk) continue;   // never push to a remote this session has not read yet
      if (this.busy[a.name]) { this.again[a.name] = true; continue; }
      this.busy[a.name] = true;
      try { await a.push(S, A); } catch (e) { if (e && e.conflict) a.on = false; else { a.status = 'error'; a.detail = String(e && e.message || e); } }   // conflict: stop pushing over newer remote data this session
      this.busy[a.name] = false;
      if (this.again[a.name]) { this.again[a.name] = false; this.queue(document.visibilityState === 'hidden' ? 0 : undefined); }   // backgrounded: don't wait for the debounce iOS will suspend
    }
  },
  queueSlim() { this.slimDirty = true; for (const a of this.remotes()) { if (!a.writeSlim) continue; clearTimeout(this.slimTs[a.name]); this.slimTs[a.name] = setTimeout(() => this.writeSlim(a), a.DEBOUNCE || 1200); } },
  async writeSlim(only) { const d = nutSlim(); if (!only || only === GitHub) this.slimDirty = false; for (const a of (only ? [only] : this.remotes())) if (a.writeSlim && a.pulledOk) { try { await a.writeSlim(d); } catch (e) {} } },
  async readHubAll(name) {
    const out = [];
    for (const a of this.remotes()) { try { const r = await a.readHub(name); if (r) out.push(r); } catch (e) {} }
    return out;
  },
  async refreshHub(manual) {
    try { return await this.refreshHub0(manual); } catch (e) { this.lastHubError = String(e && e.message || e); return false; }
  },
  async refreshHub0(manual) {
    let changed = false;
    const newest = a => a.sort((x, y) => String(y.updatedAt).localeCompare(String(x.updatedAt)));
    const recs = newest((await this.readHubAll('nutrition_recipes')).filter(r => nutValidateRecipes(r.data).ok));
    const rd = this.recDoc = recs.length ? recs[0].data : null, o = { merged: !!rd };
    const nuts = newest(await this.readHubAll('nutrition'));
    for (const r of nuts) { const d = rd ? nutMergeRecipes(r.data, rd) : r.data; if (nutValidate(d, o).ok) { changed = nutApplyHub(d, r.source, o) || changed; break; } else nutApplyHub(d, r.source, o); }
    if (manual && !nuts.length && this.remotes().length) toast('NO hub/nutrition YET');
    const chats = await this.readHubAll('chats');
    chats.forEach(r => { const m = mergeChats(S.chats.items, r.data); if (JSON.stringify(m) !== JSON.stringify(S.chats.items)) { S.chats.items = m; changed = true; } });
    // private plan patches: only after this session has read the remote state (never on a failed pull)
    if (this.pulled && GitHub.on && GitHub.pulledOk) {   // the PRIVATE data repo only (never the shared Claude db)
      let r = null; try { r = await GitHub.readHub('patches'); } catch (e) {}
      const ps = r && patchDocOk(r.data) ? [r] : [];
      if (ps.length) { const before = Object.keys(S.appliedPatches || {}).length, n = applyPatches(ps[0].data);
        if (n > 0) toast('APPLIED ' + n + ' PLAN UPDATES');
        if (n > 0 || Object.keys(S.appliedPatches).length !== before) changed = true; }
    }
    S.chats.hubSeenAt = iso(); this.lastHubAt = iso();
    if (changed) { Store.save(); render(); }
    return changed;
  },
  async writeChats() { const d = chatsHubDoc(); for (const a of this.remotes()) if (a.writeHub && a.pulledOk) { try { await a.writeHub('chats', d); } catch (e) {} } },
  statusRows() { return this.adapters.map(a => ({ name: a.name, label: a.label, status: a.status, detail: a.detail || '' })); }
};
const Cloud = ClaudeDb; // legacy alias
{ const _save = Store.save.bind(Store), _act = Store.saveActive.bind(Store);
  Store.saveRaw = _save; Store.saveActiveRaw = _act;
  Store.save = function () { _save(); SyncMgr.queue(); };
  Store.saveActive = function () { _act(); SyncMgr.queue(); }; }
window.__LVLUP_CLOUD__ = ClaudeDb;
window.__LVLUP_SYNC__ = SyncMgr;
try { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') SyncMgr.flush(); }); window.addEventListener('pagehide', () => SyncMgr.flush()); } catch (e) {}
