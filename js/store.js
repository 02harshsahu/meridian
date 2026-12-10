/* Meridian store: data model, local cache, cloud sync (artifact db), samples. */
(function () {
  const M = window.M;
  const { today, addDays, uid, guessCurrency, dow } = M;

  /* ---------- vocabulary ---------- */
  M.KINDS = {
    todo: { label: 'To-do', icon: 'check' },
    call: { label: 'Call', icon: 'phone' },
    errand: { label: 'Errand', icon: 'bag' },
    booking: { label: 'Booking', icon: 'ticket' },
    chore: { label: 'Chore', icon: 'chores' },
    fix: { label: 'Get fixed', icon: 'wrench' },
    visit: { label: 'Visit', icon: 'pin' },
    pay: { label: 'Bill', icon: 'card' },
    reminder: { label: 'Reminder', icon: 'bell' },
  };
  M.STAGES = [
    { id: 'idea', label: 'Ideas' }, { id: 'reached', label: 'Reached out' }, { id: 'talks', label: 'In talks' },
    { id: 'proposal', label: 'Proposal sent' }, { id: 'won', label: 'Won' }, { id: 'lost', label: 'Lost' },
  ];
  M.OPEN_STAGES = ['idea', 'reached', 'talks', 'proposal'];
  M.PSTATUS = [{ id: 'planning', label: 'Planning' }, { id: 'active', label: 'Active' }, { id: 'paused', label: 'Paused' }, { id: 'done', label: 'Done' }];
  M.RELATIONS = [
    { id: 'family', label: 'Family' }, { id: 'friend', label: 'Friend' }, { id: 'client', label: 'Client contact' },
    { id: 'colleague', label: 'Colleague' }, { id: 'service', label: 'Service' }, { id: 'other', label: 'Other' },
  ];
  M.MOODS = [
    { v: 1, label: 'Rough', sky: 'Storm', color: '#6E62A8' },
    { v: 2, label: 'Low', sky: 'Overcast', color: '#A49CC0' },
    { v: 3, label: 'Okay', sky: 'Clear', color: '#9DD9D2' },
    { v: 4, label: 'Good', sky: 'Sunny', color: '#F4D06F' },
    { v: 5, label: 'Great', sky: 'Radiant', color: '#FF8811' },
  ];
  M.HABIT_ICONS = ['leaf', 'flame', 'book', 'heart', 'droplet', 'moon', 'sun', 'pen', 'pin', 'sparkles'];
  M.PALETTE = ['#FF8811', '#E0A81E', '#2A9488', '#6B5BB5', '#C8566F', '#3F7CAC', '#4E9A5B', '#7FB8B0', '#B5651D', '#8A6FB8'];
  // colours from the first palette, mapped onto the new one for data saved before the change
  const OLD2NEW = { '#2b7bb9': '#6B5BB5', '#e8694a': '#FF8811', '#2c9d72': '#2A9488', '#c24d86': '#C8566F', '#d8962a': '#E0A81E', '#6a5fd6': '#6B5BB5', '#13a3a3': '#3F7CAC', '#8a6d3b': '#B5651D', '#d14b5a': '#C8566F', '#5a7d2a': '#4E9A5B', '#3f7fd9': '#6B5BB5', '#e0874a': '#FF8811', '#7a5fcf': '#8A6FB8', '#7b8597': '#8C84A3', '#5b6a92': '#8A6FB8' };
  const DEFAULT_CATS = [
    { id: 'learning', label: 'Learning', icon: 'grad', color: '#6B5BB5' },
    { id: 'writing', label: 'Writing', icon: 'pen', color: '#C8566F' },
    { id: 'home', label: 'Home', icon: 'home', color: '#FF8811' },
    { id: 'health', label: 'Health', icon: 'heart', color: '#2A9488' },
    { id: 'creative', label: 'Creative', icon: 'sparkles', color: '#8A6FB8' },
    { id: 'other', label: 'Other', icon: 'folder', color: '#8C84A3' },
  ];
  const DEFAULT_FEELINGS = ['Calm', 'Grateful', 'Focused', 'Energised', 'Proud', 'Hopeful', 'Loved', 'Content', 'Excited', 'Anxious', 'Tired', 'Stressed', 'Frustrated', 'Lonely', 'Sad', 'Overwhelmed'];

  function defaultSettings() {
    return {
      id: 'settings', type: 'settings', name: '', dayStart: '09:00', dayEnd: '18:00', wrapTime: '18:00',
      workdays: [1, 2, 3, 4, 5], weekStart: 1, sky: 'auto', currency: guessCurrency(), outreachGoal: 5,
      sources: ['Referral', 'LinkedIn', 'Cold email', 'Upwork', 'Website', 'Community'],
      spaces: [], categories: DEFAULT_CATS, feelings: DEFAULT_FEELINGS,
      nav: { work: true, life: true, habits: true, journal: true }, dismissed: {}, lastWrap: null, started: false,
      updatedAt: 0,
    };
  }

  /* ---------- store ---------- */
  const KEY = 'meridian.v1';
  const S = (M.store = { items: {}, mode: 'demo', sync: 'local', ver: 0, undo: null });
  const subs = new Set();
  S.subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
  let emitQ = false;
  const emit = () => { S.ver++; if (emitQ) return; emitQ = true; queueMicrotask(() => { emitQ = false; subs.forEach((f) => f()); }); };
  S.emit = emit;

  S.get = (id) => S.items[id];
  S.all = (type) => { const out = []; for (const k in S.items) { const it = S.items[k]; if (it.type === type) out.push(it); } return out; };
  S.st = () => S.items.settings || (S.items.settings = defaultSettings());

  let stamp = 0;
  const now = () => { const t = Date.now(); stamp = t > stamp ? t : stamp + 1; return stamp; };

  S.put = (item) => {
    item.updatedAt = now();
    S.items[item.id] = item;
    touched(item.id);
    emit();
    return item;
  };
  S.patch = (id, ch) => { const it = S.items[id]; if (!it) return null; return S.put({ ...it, ...ch }); };
  S.setSettings = (ch) => S.put({ ...S.st(), ...ch });
  const PREFIX = { task: 't', event: 'e', client: 'c', project: 'p', lead: 'l', person: 'pp', note: 'n', habit: 'h', journal: 'j' };
  S.add = (type, fields = {}) => {
    const base = { id: fields.id || uid(PREFIX[type] || 'x'), type, createdAt: now(), links: [] };
    if (type === 'task') Object.assign(base, { title: '', kind: 'todo', area: 'personal', date: null, time: null, done: false, priority: 0, notes: '' });
    if (type === 'event') Object.assign(base, { title: '', date: today(), time: null, area: 'personal', notes: '' });
    if (type === 'client') Object.assign(base, { name: '', status: 'active', color: M.PALETTE[Math.floor(Math.random() * 6)], notes: '' });
    if (type === 'project') Object.assign(base, { name: '', area: 'work', status: 'active', category: 'other', notes: '' });
    if (type === 'lead') Object.assign(base, { name: '', stage: 'idea', value: '', notes: '', touches: [] });
    if (type === 'person') Object.assign(base, { name: '', relation: 'friend', cadence: 0, notes: '', history: [] });
    if (type === 'note') Object.assign(base, { title: '', body: '', area: 'personal', pinned: false });
    if (type === 'habit') Object.assign(base, { name: '', icon: 'leaf', color: '#2A9488', when: 'morning', days: [0, 1, 2, 3, 4, 5, 6], target: '', log: {} });
    return S.put({ ...base, ...fields });
  };
  S.remove = (id) => {
    const it = S.items[id];
    if (!it) return;
    S.undo = { item: it };
    delete S.items[id];
    touched(id);
    emit();
  };
  S.restore = () => { if (S.undo) { S.put(S.undo.item); S.undo = null; } };

  /* completing tasks: recurring ones roll forward and keep a log */
  S.toggleTask = (id, on = true) => {
    const t = S.items[id];
    if (!t) return null;
    if (t.repeat && on) {
      const d = t.date || today();
      const log = [...(t.log || []), d].slice(-120);
      const next = M.nextOccurrence(t.repeat, t.repeatStart || d, d < today() ? addDays(today(), -1) : d);
      S.put({ ...t, log, date: next, repeatStart: t.repeatStart || d, lastDone: today() });
      if (t.kind === 'call') logContacts(t);
      return next;
    }
    S.put({ ...t, done: on, doneAt: on ? today() : null });
    if (on && t.kind === 'call') logContacts(t);
    return null;
  };
  function logContacts(t) {
    for (const pid of [t.personId, ...(t.links || [])]) {
      const p = pid && S.items[pid];
      if (p && p.type === 'person') S.put({ ...p, lastContact: today(), history: [{ date: today(), note: t.title }, ...(p.history || [])].slice(0, 60) });
    }
  }
  S.logCall = (pid, note) => {
    const p = S.items[pid];
    if (!p) return;
    S.put({ ...p, lastContact: today(), history: [{ date: today(), note: note || 'Called' }, ...(p.history || [])].slice(0, 60) });
    for (const t of S.all('task')) if (!t.done && !t.repeat && t.kind === 'call' && (t.personId === pid || (t.links || []).includes(pid)) && (!t.date || t.date <= today())) S.put({ ...t, done: true, doneAt: today() });
  };
  S.toggleHabit = (id, date = today()) => {
    const h = S.items[id];
    if (!h) return;
    const log = { ...(h.log || {}) };
    if (log[date]) delete log[date]; else log[date] = 1;
    S.put({ ...h, log });
  };

  /* ---------- relations ---------- */
  const refsOf = (it) => [...(it.links || []), it.projectId, it.personId, it.clientId, it.leadId, it.eventId].filter(Boolean);
  M.refsOf = refsOf;
  S.related = (id) => {
    const me = S.items[id];
    if (!me) return [];
    const out = new Map();
    for (const r of refsOf(me)) if (S.items[r] && r !== id) out.set(r, S.items[r]);
    for (const k in S.items) { const x = S.items[k]; if (k !== id && x.type !== 'settings' && refsOf(x).includes(id)) out.set(k, x); }
    return [...out.values()];
  };
  S.link = (a, b) => { const x = S.items[a]; if (!x || a === b) return; if (!(x.links || []).includes(b)) S.put({ ...x, links: [...(x.links || []), b] }); };
  S.unlink = (a, b) => {
    const x = S.items[a];
    if (x) { const ch = { links: (x.links || []).filter((l) => l !== b) }; for (const f of ['projectId', 'personId', 'clientId', 'leadId', 'eventId']) if (x[f] === b) ch[f] = null; S.put({ ...x, ...ch }); }
    const y = S.items[b];
    if (y && refsOf(y).includes(a)) { const ch = { links: (y.links || []).filter((l) => l !== a) }; for (const f of ['projectId', 'personId', 'clientId', 'leadId', 'eventId']) if (y[f] === a) ch[f] = null; S.put({ ...y, ...ch }); }
  };
  S.titleOf = (it) => (it ? it.title || it.name || (it.type === 'journal' ? `Journal · ${M.fmt(it.date)}` : 'Untitled') : '');
  // [[Title]] and @Name inside free text become links
  S.textLinks = (text = '') => {
    const ids = new Set();
    const all = Object.values(S.items);
    for (const m of text.matchAll(/\[\[([^\]]+)\]\]/g)) { const t = m[1].trim().toLowerCase(); const hit = all.find((x) => S.titleOf(x).toLowerCase() === t); if (hit) ids.add(hit.id); }
    for (const m of text.matchAll(/@([\p{L}][\p{L}\d_.-]*)/gu)) { const n = m[1].toLowerCase(); const hit = S.all('person').find((p) => p.name.toLowerCase().split(' ')[0] === n || p.name.toLowerCase().replace(/\s+/g, '') === n); if (hit) ids.add(hit.id); }
    return [...ids];
  };

  /* ---------- local cache ---------- */
  let unsynced = new Set();
  let saveT = 0;
  function saveLocal() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      if (S.mode !== 'live') return;
      try { localStorage.setItem(KEY, JSON.stringify({ v: 1, mode: S.mode, items: S.items, unsynced: [...unsynced] })); } catch (e) {}
    }, 250);
  }
  function loadLocal() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || !d.items || d.mode !== 'live') return false;
      S.items = d.items; S.mode = 'live'; unsynced = new Set(d.unsynced || []);
      S.items.settings = { ...defaultSettings(), ...(S.items.settings || {}) };
      return true;
    } catch (e) { return false; }
  }

  /* ---------- cloud sync (claude.ai artifact db), local-first ---------- */
  let col = null, flushT = 0;
  const pending = new Set(), inflight = new Set();
  function touched(id) {
    if (S.mode !== 'live') return;
    unsynced.add(id);
    saveLocal();
    if (col) { pending.add(id); clearTimeout(flushT); flushT = setTimeout(flush, 400); }
  }
  async function flush() {
    for (const id of [...pending]) {
      if (inflight.has(id)) continue;
      pending.delete(id);
      inflight.add(id);
      const it = S.items[id];
      try {
        if (it) await col.doc(id).set(JSON.parse(JSON.stringify(it)));
        else await col.doc(id).delete();
        if (!pending.has(id)) unsynced.delete(id);
        if (S.sync !== 'cloud') { S.sync = 'cloud'; emit(); }
      } catch (e) {
        console.warn('sync write failed', id, e);
        S.sync = 'error'; emit();
      }
      inflight.delete(id);
    }
    saveLocal();
    if (pending.size) { clearTimeout(flushT); flushT = setTimeout(flush, 1500); }
  }
  function pushAll() { for (const id in S.items) { unsynced.add(id); pending.add(id); } for (const id of unsynced) pending.add(id); clearTimeout(flushT); flushT = setTimeout(flush, 50); }

  function applyRemote(snap) {
    const fromCache = !!(snap.metadata && snap.metadata.fromCache);
    const remote = {};
    for (const d of snap.docs || []) { const v = d.data(); if (v && v.type) remote[v.id || d.id] = v; }
    const ids = Object.keys(remote);
    if (!ids.length) {
      if (!fromCache) { if (S.mode === 'live') pushAll(); S.sync = 'cloud'; emit(); }
      return;
    }
    if (S.mode === 'demo') { S.items = {}; S.mode = 'live'; unsynced = new Set(); }
    for (const id of ids) {
      if (pending.has(id) || inflight.has(id)) continue;
      const r = remote[id], l = S.items[id];
      if (!l || (r.updatedAt || 0) >= (l.updatedAt || 0)) { S.items[id] = r; unsynced.delete(id); }
      else if (unsynced.has(id)) pending.add(id);
    }
    if (!fromCache) {
      for (const id of Object.keys(S.items)) {
        if (remote[id] || pending.has(id) || inflight.has(id)) continue;
        if (unsynced.has(id)) pending.add(id); else delete S.items[id];
      }
      for (const id of unsynced) if (!S.items[id] && !remote[id]) unsynced.delete(id);
      if (pending.size) { clearTimeout(flushT); flushT = setTimeout(flush, 200); }
      S.sync = 'cloud';
    }
    S.items.settings = { ...defaultSettings(), ...(S.items.settings || {}) };
    if (!fromCache) S.migrate();
    saveLocal();
    emit();
  }

  S.connectCloud = async () => {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    let db = null, user = null;
    try { db = await window.claude.use('db'); } catch (e) {}
    if (!db) return;
    try { user = await window.claude.use('user'); } catch (e) {}
    let me = null;
    try { me = user && (await user.id()); } catch (e) {}
    if (!me) return;
    col = db.collection(`data/users/${me}`);
    S.sync = 'connecting'; emit();
    const timer = setTimeout(() => { if (S.sync === 'connecting') { S.sync = 'offline'; emit(); } }, 10000);
    try {
      col.onSnapshot((snap) => { clearTimeout(timer); try { applyRemote(snap); } catch (e) { console.error(e); } },
        (err) => { clearTimeout(timer); console.warn('sync', err); S.sync = 'error'; emit(); });
    } catch (e) { clearTimeout(timer); S.sync = 'error'; emit(); }
  };

  S.migrate = () => {
    if (S.mode !== 'live') return;
    const st = S.st();
    if ((st.paletteV || 1) >= 2) return;
    const m = (c) => (c && OLD2NEW[c.toLowerCase()]) || c;
    for (const id in S.items) { const it = S.items[id]; if (id !== 'settings' && it.color && m(it.color) !== it.color) S.put({ ...it, color: m(it.color) }); }
    S.setSettings({ paletteV: 2, categories: (st.categories || []).map((c) => ({ ...c, color: m(c.color) })), spaces: (st.spaces || []).map((x) => ({ ...x, color: m(x.color) })) });
  };

  /* ---------- lifecycle ---------- */
  S.boot = () => {
    if (!loadLocal()) { S.items = makeSamples(); S.mode = 'demo'; }
    S.migrate();
    emit();
  };
  S.start = (keep) => {
    const st = S.st();
    if (!keep) S.items = { settings: { ...defaultSettings(), name: st.name } };
    S.mode = 'live';
    S.items.settings = { ...S.st(), started: true };
    unsynced = new Set(Object.keys(S.items));
    for (const id in S.items) S.items[id].updatedAt = now();
    saveLocal();
    if (col) pushAll();
    emit();
  };
  S.wipe = () => {
    const keep = { settings: { ...S.st(), dismissed: {} } };
    for (const id in S.items) if (id !== 'settings') { delete S.items[id]; touched(id); }
    S.items = keep; S.put(S.items.settings);
  };
  S.loadSamples = () => { const smp = makeSamples(); for (const id in smp) if (id !== 'settings') S.put(smp[id]); };
  S.exportJSON = () => JSON.stringify({ app: 'meridian', v: 1, exported: new Date().toString(), items: Object.values(S.items) }, null, 1);
  S.importJSON = (text) => {
    const d = JSON.parse(text);
    const list = Array.isArray(d) ? d : d.items;
    if (!Array.isArray(list)) throw new Error('No items found in that file');
    if (S.mode !== 'live') S.start(false);
    let n = 0;
    for (const it of list) if (it && it.id && it.type) { S.put(it); n++; }
    return n;
  };

  /* ---------- samples ---------- */
  function makeSamples() {
    const T = today();
    const D = (n) => addDays(T, n);
    let seed = 20261210;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const nextDow = (w) => { let d = D(1); while (dow(d) !== w) d = addDays(d, 1); return d; };
    const prevDow = (w, k) => { let d = D(-1); while (dow(d) !== w) d = addDays(d, -1); return addDays(d, -7 * k); };
    const items = { settings: defaultSettings() };
    let c = 0;
    const put = (type, f) => { const it = { type, createdAt: Date.now() - 864e5 * 30 + c++, updatedAt: 1, links: [], ...f }; items[it.id] = it; return it; };

    // people
    put('person', { id: 'pp-mom', name: 'Mom', relation: 'family', phone: '+1 555 0142', cadence: 7, lastContact: D(-8), birthday: '1964-03-14', notes: 'Prefers calls after 6 pm.', history: [{ date: D(-8), note: 'Sunday call' }, { date: D(-15), note: 'Sunday call' }] });
    put('person', { id: 'pp-dad', name: 'Dad', relation: 'family', phone: '+1 555 0143', cadence: 14, lastContact: D(-4), birthday: '1961-08-02', history: [{ date: D(-4), note: 'Talked about the garden' }] });
    put('person', { id: 'pp-neha', name: 'Neha Kapoor', relation: 'family', phone: '+1 555 0177', cadence: 14, lastContact: D(-17), birthday: `1993-${D(5).slice(5)}`, notes: 'Sister. Loves ceramics and anything matcha.', history: [{ date: D(-17), note: 'Dinner at hers' }] });
    put('person', { id: 'pp-aarav', name: 'Aarav Mehta', relation: 'friend', phone: '+1 555 0190', cadence: 21, lastContact: D(-31), history: [{ date: D(-31), note: 'Coffee' }] });
    put('person', { id: 'pp-lena', name: 'Lena Fischer', relation: 'friend', phone: '+1 555 0121', cadence: 30, lastContact: D(-12), history: [] });
    put('person', { id: 'pp-rakesh', name: 'Rakesh Plumbing', relation: 'service', phone: '+1 555 0109', cadence: 0, notes: 'Fixed the bathroom tap in March. Fair prices.' });
    put('person', { id: 'pp-sara', name: 'Sara Kim', relation: 'client', email: 'sara@northwind.example', cadence: 0, clientId: 'c-northwind', lastContact: D(-2) });
    put('person', { id: 'pp-dan', name: 'Daniel Ortiz', relation: 'client', email: 'dan@bluepeak.example', cadence: 0, clientId: 'c-bluepeak', lastContact: D(-6) });
    put('person', { id: 'pp-meera', name: 'Meera Iyer', relation: 'client', email: 'meera@lotusleaf.example', cadence: 0, clientId: 'c-lotus', lastContact: D(-9) });
    put('person', { id: 'pp-tom', name: 'Tom Becker', relation: 'other', email: 'tom@kitelabs.example', cadence: 0 });

    // clients and work projects
    put('client', { id: 'c-northwind', name: 'Northwind Studio', contact: 'Sara Kim', personId: 'pp-sara', status: 'active', color: '#6B5BB5', rate: 'Fixed fee', notes: 'Architecture studio. Decisions go through Sara; invoices to accounts@.' });
    put('client', { id: 'c-bluepeak', name: 'Bluepeak Fitness', contact: 'Daniel Ortiz', personId: 'pp-dan', status: 'active', color: '#2A9488', rate: 'Hourly', notes: 'Gym chain, 4 locations. Weekly check-in on Mondays.' });
    put('client', { id: 'c-lotus', name: 'Lotus & Leaf Café', contact: 'Meera Iyer', personId: 'pp-meera', status: 'active', color: '#E0A81E', rate: 'Fixed fee', notes: '' });
    put('client', { id: 'c-orbit', name: 'Orbit Books', contact: '', status: 'past', color: '#B5651D', notes: 'Happy past client: ask for a testimonial.' });
    put('project', { id: 'p-nw-site', name: 'Website redesign', area: 'work', clientId: 'c-northwind', status: 'active', start: D(-24), due: D(9), value: 6800, notes: 'Homepage, projects index, studio page, contact.' });
    put('project', { id: 'p-bp-onb', name: 'App onboarding flow', area: 'work', clientId: 'c-bluepeak', status: 'active', start: D(-14), due: D(4), value: 4200 });
    put('project', { id: 'p-ll-brand', name: 'Menu & brand kit', area: 'work', clientId: 'c-lotus', status: 'active', start: D(-6), due: D(21), value: 2600 });
    put('project', { id: 'p-ob-cat', name: 'Catalogue site', area: 'work', clientId: 'c-orbit', status: 'done', due: D(-60), value: 3900 });

    // personal projects
    put('project', { id: 'p-spanish', name: 'Learn Spanish (A2)', area: 'personal', category: 'learning', status: 'active', due: D(110), notes: 'Goal: hold a 10-minute conversation on the Jaipur trip with the Spanish couple from the hostel group chat.', sessions: [5, 6, 8, 10, 12, 13, 15, 18, 20].map((n, i) => ({ date: D(-n), min: [25, 30, 20, 40, 30, 15, 30, 25, 35][i], note: '' })) });
    put('project', { id: 'p-stories', name: 'Short story collection', area: 'personal', category: 'writing', status: 'active', notes: 'Five linked stories set on one coastline.', sessions: [1, 3, 4, 9, 11, 16].map((n, i) => ({ date: D(-n), min: [45, 30, 60, 40, 25, 50][i], note: '' })) });
    put('project', { id: 'p-balcony', name: 'Balcony garden', area: 'personal', category: 'home', status: 'planning', notes: 'Herbs + two tomato plants. Morning sun only.' });
    put('project', { id: 'p-run', name: 'Half-marathon prep', area: 'personal', category: 'health', status: 'active', due: D(70), sessions: [2, 4, 7, 9, 11].map((n, i) => ({ date: D(-n), min: [45, 35, 70, 40, 35][i], note: '' })) });

    // events
    put('event', { id: 'e-dentist', title: 'Dentist check-up', date: D(3), time: '11:00', area: 'personal', location: 'Smile Dental, 4th Ave', remind: true });
    put('event', { id: 'e-jaipur', title: 'Jaipur trip', date: D(12), endDate: D(15), area: 'personal', notes: 'Long weekend with Lena.', links: ['pp-lena'] });
    put('event', { id: 'e-aarav', title: "Aarav's housewarming", date: nextDow(6), time: '19:00', area: 'personal', location: 'Aarav & Priya’s new flat', links: ['pp-aarav'] });
    put('event', { id: 'e-nw-review', title: 'Northwind design review', date: D(1), time: '15:00', area: 'work', clientId: 'c-northwind', projectId: 'p-nw-site', remind: true });
    put('event', { id: 'e-kite-call', title: 'Kite Labs proposal call', date: D(2), time: '16:30', area: 'work', leadId: 'l-kite', links: ['pp-tom'] });

    // leads
    put('lead', { id: 'l-kite', name: 'Brand refresh for Kite Labs', company: 'Kite Labs', personId: 'pp-tom', source: 'Referral', stage: 'proposal', value: 5400, followUp: T, notes: 'Referred by Sara. Wants a refresh before their Series A.', touches: [{ date: D(-1), note: 'Sent proposal v2' }, { date: D(-6), note: 'Discovery call' }] });
    put('lead', { id: 'l-ember', name: 'Shopify store for Ember Candles', company: 'Ember Candles', source: 'Website', stage: 'talks', value: 3200, followUp: D(2), touches: [{ date: D(-2), note: 'Replied to enquiry' }] });
    put('lead', { id: 'l-arbor', name: 'Newsletter retainer', company: 'Arbor Health', source: 'LinkedIn', stage: 'reached', value: 900, followUp: D(-1), touches: [{ date: D(-8), note: 'DM on LinkedIn' }] });
    put('lead', { id: 'l-nine', name: 'Portfolio site for Studio Nine', company: 'Studio Nine Architects', source: 'Cold email', stage: 'idea', value: 2800, notes: 'Their site is from 2014. Similar to Northwind work, so use it as the case study.' });
    put('lead', { id: 'l-fern', name: 'Landing page for Fernway Travel', company: 'Fernway Travel', source: 'Upwork', stage: 'reached', value: 1500, followUp: D(4), touches: [{ date: D(-3), note: 'Submitted proposal' }] });
    put('lead', { id: 'l-pulse', name: 'UX audit for Pulse Pay', company: 'Pulse Pay', source: 'Referral', stage: 'won', value: 3000, touches: [{ date: D(-20), note: 'Signed' }] });
    put('lead', { id: 'l-glass', name: 'Pitch deck for Glasshouse', company: 'Glasshouse', source: 'Community', stage: 'lost', value: 1200, notes: 'Went with an in-house designer.' });

    // tasks
    const task = (f) => put('task', { id: f.id || `t-s${c}`, kind: 'todo', area: 'personal', done: false, priority: 0, notes: '', date: null, time: null, ...f });
    task({ title: 'Send revised homepage mockups to Sara', area: 'work', date: T, time: '11:00', projectId: 'p-nw-site', personId: 'pp-sara', priority: 1, remind: true });
    task({ title: 'Write onboarding microcopy for screens 4–7', area: 'work', date: T, projectId: 'p-bp-onb', priority: 1 });
    task({ title: 'Invoice Bluepeak for November', area: 'work', kind: 'pay', date: D(-1), clientId: 'c-bluepeak' });
    task({ title: 'QA mobile nav on staging', area: 'work', date: D(1), projectId: 'p-nw-site' });
    task({ title: 'Prep shot list for the Lotus & Leaf menu shoot', area: 'work', date: D(2), projectId: 'p-ll-brand' });
    task({ title: 'Export final icon set', area: 'work', date: D(3), projectId: 'p-bp-onb' });
    task({ title: 'Collect logo files and fonts from Meera', area: 'work', date: D(-3), done: true, doneAt: D(-3), projectId: 'p-ll-brand' });
    for (const [n, t] of [['Homepage wireframes', -18], ['Moodboard + type pairing', -15], ['Projects index layout', -9], ['Studio page copy draft', -5]]) task({ title: n, area: 'work', done: true, doneAt: D(t), date: D(t), projectId: 'p-nw-site' });
    for (const [n, t] of [['Map current sign-up drop-off', -12], ['Sketch 3 onboarding concepts', -8], ['Hi-fi screens 1–3', -4]]) task({ title: n, area: 'work', done: true, doneAt: D(t), date: D(t), projectId: 'p-bp-onb' });
    task({ title: 'Weekly planning + invoices check', area: 'work', date: nextDow(1), time: '09:00', repeat: { freq: 'weekly', days: [1] }, repeatStart: prevDow(1, 3), log: [prevDow(1, 2), prevDow(1, 1), prevDow(1, 0)] });

    task({ id: 't-rakesh', title: 'Call Rakesh about the kitchen tap', kind: 'call', date: T, time: '17:30', personId: 'pp-rakesh', remind: true });
    task({ title: 'Get the kitchen tap fixed', kind: 'fix', date: null, createdAt: Date.now() - 864e5 * 14, links: ['pp-rakesh', 'n-home'] });
    task({ title: 'Pick up dry cleaning', kind: 'errand', date: T, time: '18:30' });
    task({ title: 'Return library books', kind: 'errand', date: D(-2) });
    task({ title: 'Water the plants', kind: 'chore', date: T, repeat: { freq: 'every', n: 3 }, repeatStart: D(-9), log: [D(-9), D(-6), D(-3)] });
    task({ title: 'Call Mom', kind: 'call', date: nextDow(0), time: '18:00', personId: 'pp-mom', repeat: { freq: 'weekly', days: [0] }, repeatStart: prevDow(0, 4), log: [prevDow(0, 3), prevDow(0, 1), prevDow(0, 0)] });
    task({ title: 'Pay electricity bill', kind: 'pay', date: D(2), time: '10:00', remind: true, repeat: { freq: 'monthly' }, repeatStart: addDays(D(2), -30) });
    task({ title: 'Book train tickets to Jaipur', kind: 'booking', date: D(1), eventId: 'e-jaipur', priority: 1 });
    task({ title: 'Buy a birthday gift for Neha', kind: 'errand', date: D(3), personId: 'pp-neha', notes: 'Ideas: a matcha set, the ceramics class voucher.' });
    task({ title: 'Book car service', kind: 'booking', date: D(5) });
    task({ title: 'Renew passport: fill the online form', kind: 'todo', date: D(10), priority: 1 });
    task({ title: 'Finish unit 6: past tense', date: D(1), projectId: 'p-spanish' });
    task({ title: 'Watch one episode without subtitles', date: D(4), projectId: 'p-spanish' });
    task({ title: "Draft the ending of 'The Lighthouse Keeper'", date: D(2), projectId: 'p-stories' });
    task({ title: 'Outline story three', projectId: 'p-stories' });
    task({ title: 'Buy 3 planters and potting mix', kind: 'errand', projectId: 'p-balcony', date: nextDow(6) });
    task({ title: 'Long run: 12 km easy', date: nextDow(0), time: '07:00', projectId: 'p-run' });
    task({ title: 'Look into a standing desk', kind: 'todo' });
    task({ title: 'Plan a weekend hike with Lena', kind: 'todo', personId: 'pp-lena' });
    for (let k = 1; k <= 4; k++) { const d = prevDow(6, k - 1); task({ title: 'Grocery run', kind: 'errand', done: true, doneAt: d, date: d }); }
    for (const n of [-2, -6, -7, -10]) task({ title: 'Laundry', kind: 'chore', done: true, doneAt: D(n), date: D(n) });

    // habits with history
    const habit = (f, p) => {
      const log = {};
      for (let i = 70; i >= 1; i--) if (rnd() < p + (i < 9 ? 0.15 : 0)) { const d = D(-i); if (!f.days || f.days.includes(dow(d))) log[d] = 1; }
      return put('habit', { log, ...f });
    };
    habit({ id: 'h-med', name: 'Meditate', target: '10 min', icon: 'leaf', color: '#2A9488', when: 'morning', days: [0, 1, 2, 3, 4, 5, 6] }, 0.78).log[T] = 1;
    habit({ id: 'h-ex', name: 'Exercise', target: '30 min', icon: 'flame', color: '#FF8811', when: 'morning', days: [1, 2, 3, 4, 5, 6] }, 0.7);
    habit({ id: 'h-read', name: 'Read', target: '20 pages', icon: 'book', color: '#6B5BB5', when: 'evening', days: [0, 1, 2, 3, 4, 5, 6] }, 0.72);
    habit({ id: 'h-water', name: 'Drink 2 L of water', target: '', icon: 'droplet', color: '#3F7CAC', when: 'anytime', days: [0, 1, 2, 3, 4, 5, 6] }, 0.6).log[T] = 1;
    habit({ id: 'h-screens', name: 'No screens after 10 pm', target: '', icon: 'moon', color: '#8A6FB8', when: 'evening', days: [0, 1, 2, 3, 4, 5, 6] }, 0.5);

    // journal
    const texts = {
      1: [4, 3, ['Focused', 'Content'], 'Long session on the Northwind homepage and the hero layout finally works. Evening walk with no phone. Called Dad, he sounded cheerful.', 'Quiet morning coffee on the balcony'],
      2: [3, 2, ['Tired', 'Hopeful'], 'Slept badly. Kept the day simple: onboarding copy, groceries, early night.', 'Neha sending me silly videos'],
      3: [5, 4, ['Excited', 'Proud'], 'Kite Labs asked for a proposal! Spent the evening sketching directions. Need to keep momentum on outreach.', 'Sara referring me'],
      5: [2, 2, ['Stressed', 'Overwhelmed'], 'Too many open loops. Wrote every single one down and that helped more than expected.', 'A long shower'],
      8: [4, 4, ['Grateful', 'Loved'], "Dinner at Neha's. Laughed a lot. She's planning a ceramics class.", 'Family nearby'],
      11: [3, 3, ['Calm'], 'Steady day. 40 minutes of Spanish, unit 5 done.', ''],
    };
    for (let i = 1; i <= 26; i++) {
      const d = D(-i), t = texts[i];
      if (!t && rnd() < 0.3) continue;
      const mood = t ? t[0] : Math.min(5, Math.max(1, Math.round(2.4 + rnd() * 2.6)));
      put('journal', { id: `j-${d}`, date: d, mood, energy: t ? t[1] : 2 + Math.floor(rnd() * 3), feelings: t ? t[2] : [], body: t ? t[3] : '', grateful: t ? t[4] : '', links: i === 1 ? ['pp-dad'] : i === 8 ? ['pp-neha'] : [] });
    }

    // notes
    put('note', { id: 'n-pitch', title: 'Pitch ideas for Q1', area: 'work', pinned: true, body: '- Offer a fixed-price website health check to past clients\n- Case study: catalogue site for [[Orbit Books]], ask for a testimonial\n- Two process posts a week on LinkedIn\n- Reach out to 3 agencies for overflow work', links: ['c-orbit'] });
    put('note', { id: 'n-books', title: 'Books to read', area: 'personal', body: '[x] Deep Work\n[ ] The Creative Act\n[ ] Pachinko\n[ ] Four Thousand Weeks' });
    put('note', { id: 'n-story', title: "Story idea: the lighthouse keeper's daughter", area: 'personal', body: 'She inherits the light the year it is automated. What does she keep doing anyway?\n\nLinks to [[Short story collection]].', links: ['p-stories'] });
    put('note', { id: 'n-home', title: 'Home: things to fix', area: 'personal', pinned: true, body: '[ ] Kitchen tap drips (call @Rakesh)\n[ ] Bedroom door squeaks\n[x] Replace the hallway bulb', links: ['pp-rakesh'] });
    put('note', { id: 'n-jaipur', title: 'Jaipur trip plan', area: 'personal', body: 'Day 1: Amber Fort early, before the heat\nDay 2: Old city, stepwells\nStay: still need to book something near the old city', links: ['e-jaipur', 'pp-lena'] });
    put('note', { id: 'n-nw', title: 'Northwind: feedback from Sara', area: 'work', body: '- Bigger project photos, less text on the homepage\n- Studio page needs the team photo\n- Launch must happen before their January open house', links: ['c-northwind', 'p-nw-site', 'pp-sara'] });
    return items;
  }
  M.makeSamples = makeSamples;
  M.defaultSettings = defaultSettings;
})();
