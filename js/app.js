/* Meridian shell: navigation, routing, platform (claude.ai artifact, desktop app, PWA), boot. */
(function () {
  const M = window.M;
  const S = M.store;
  const ui = M.ui;
  const { html, render, useState, useEffect, useErrorBoundary } = window.htmPreact;
  const { Icon } = M;
  const { today, diffDays, fmtTime } = M;

  /* ---------- navigation ---------- */
  M.NAV = [
    { id: 'today', label: 'Today', icon: 'sun' },
    { id: 'calendar', label: 'Calendar', icon: 'calendar' },
    { group: 'Work', key: 'work' },
    { id: 'work', label: 'Overview', pl: 'Work overview', icon: 'grid', key: 'work' },
    { id: 'clients', label: 'Clients', icon: 'briefcase', key: 'work' },
    { id: 'work-projects', label: 'Projects', pl: 'Work projects', icon: 'folder', key: 'work' },
    { id: 'pipeline', label: 'Pipeline', pl: 'Pipeline and new work', icon: 'trend', key: 'work' },
    { group: 'Life', key: 'life' },
    { id: 'tasks', label: 'Tasks', icon: 'check', key: 'life' },
    { id: 'people', label: 'People', icon: 'users', key: 'life' },
    { id: 'life-projects', label: 'Projects', pl: 'Personal projects', icon: 'sparkles', key: 'life' },
    { id: 'notes', label: 'Notes', icon: 'note', key: 'life' },
    { group: 'Rituals' },
    { id: 'habits', label: 'Habits', icon: 'leaf', key: 'habits' },
    { id: 'journal', label: 'Journal', icon: 'book', key: 'journal' },
    { id: 'preferences', label: 'Settings', icon: 'sliders', hideSide: true },
  ];
  const VIEWS = {
    today: M.Today, calendar: M.Calendar, work: M.WorkOverview, clients: M.Clients, 'work-projects': M.WorkProjects, pipeline: M.Pipeline,
    life: M.LifeHub, tasks: M.Tasks, people: M.People, 'life-projects': M.LifeProjects, notes: M.Notes, habits: M.Habits, journal: M.Journal, preferences: M.Prefs,
  };
  const WORKR = ['work', 'clients', 'work-projects', 'pipeline'];
  const LIFER = ['life', 'tasks', 'people', 'life-projects', 'notes', 'habits', 'journal', 'preferences'];

  const Mark = ({ s = 26 }) => html`<svg width=${s} height=${s} viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="mk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#mk)"/><path d="M6 22a10 10 0 0 1 20 0" fill="none" stroke="var(--sky-ink)" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1.5 3.6"/><circle cx="21.5" cy="14.5" r="3.4" fill="var(--sun)"/><path d="M5 22h22" stroke="var(--sky-ink)" stroke-width="2" stroke-linecap="round"/></svg>`;

  function counts() {
    const T = today();
    const open = S.all('task').filter((t) => !t.done);
    return {
      today: open.filter((t) => t.date && t.date <= T).length,
      people: S.all('person').filter((p) => p.cadence && (!p.lastContact || diffDays(T, p.lastContact) >= p.cadence)).length,
      pipeline: S.all('lead').filter((l) => M.OPEN_STAGES.includes(l.stage) && l.followUp && l.followUp <= T).length,
      tasks: open.filter((t) => t.area !== 'work' && t.date && t.date <= T).length,
      work: open.filter((t) => t.area === 'work' && t.date && t.date <= T).length,
    };
  }

  function Side() {
    const st = S.st();
    const nav = st.nav || {};
    const c = counts();
    const r = ui.route;
    const T = today();
    return html`<aside class="side" aria-label="Main">
      <div class="brand"><${Mark} /><span>Meridian</span><span class="grow"></span><${ThemeBtn} /></div>
      <button class="side-cap" onClick=${() => ui.set({ capture: { k: Date.now() } })}><${Icon} n="plus" s=${17} w=${2.2} /><span>Add anything</span><kbd>N</kbd></button>
      <button class="side-search" onClick=${() => ui.set({ palette: true })}><${Icon} n="search" s=${16} /><span>Search</span><kbd>${navigator.platform && /Mac/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd></button>
      <nav>${M.NAV.filter((n) => !n.hideSide && (!n.key || nav[n.key] !== false)).map((n) => n.group
        ? html`<div class="ngroup">${n.group}</div>`
        : html`<a href=${`#${n.id}`} class=${r === n.id ? 'on' : ''} aria-current=${r === n.id ? 'page' : null}><${Icon} n=${n.icon} s=${18} /><span>${n.label}</span>${c[n.id] ? html`<em>${c[n.id]}</em>` : ''}${n.id === 'journal' && !S.get(`j-${T}`) && new Date().getHours() >= 18 ? html`<i class="nd"></i>` : ''}</a>`)}
        ${nav.life !== false && (st.spaces || []).length > 0 && html`<div class="ngroup">Spaces</div>${st.spaces.map((s) => html`<a href=${`#space-${s.id}`} class=${r === `space-${s.id}` ? 'on' : ''}><i class="dot" style=${{ background: s.color }}></i><span>${s.name}</span></a>`)}`}
      </nav>
      <div class="side-f">
        <button class="side-wrap" onClick=${() => ui.set({ wrap: true })}><${Icon} n="sunset" s=${18} /><span>Wrap up the day</span><small>${st.lastWrap === T ? 'done' : fmtTime(st.wrapTime || '18:00')}</small></button>
        <a href="#preferences" class=${r === 'preferences' ? 'on' : ''}><${Icon} n="sliders" s=${18} /><span>Settings</span><${SyncDot} /></a>
      </div>
    </aside>`;
  }
  const SyncDot = () => {
    const t = S.mode === 'demo' ? ['smp', 'Sample data, not saved'] : { cloud: ['ok', 'Synced'], connecting: ['wait', 'Connecting'], offline: ['wait', 'Offline, saved here'], error: ['err', 'Sync problem, saved here'], local: ['ok', 'Saved on this device'] }[S.sync] || ['ok', ''];
    return html`<i class=${`sync ${t[0]}`} title=${t[1]} aria-label=${t[1]}></i>`;
  };

  const ThemeBtn = () => {
    const d = M.isDark();
    const label = d ? 'Switch to light mode' : 'Switch to dark mode';
    return html`<button class="icon-btn theme-btn" aria-label=${label} title=${label} onClick=${M.toggleMode}><${Icon} n=${d ? 'sun' : 'moon'} /></button>`;
  };

  function Top() {
    return html`<div class="topbar">
      <a class="tb-brand" href="#today"><${Mark} s=${24} /><span>Meridian</span></a>
      <span class="grow"></span>
      <${ThemeBtn} />
      <button class="icon-btn" aria-label="Search" onClick=${() => ui.set({ palette: true })}><${Icon} n="search" /></button>
      <button class="icon-btn" aria-label="Wrap up the day" onClick=${() => ui.set({ wrap: true })}><${Icon} n="sunset" /></button>
      <a class="icon-btn" aria-label="Settings" href="#preferences"><${Icon} n="sliders" /></a>
    </div>`;
  }

  function Tabbar() {
    const r = ui.route;
    const nav = S.st().nav || {};
    const c = counts();
    const tab = (id, label, icon, on, badge) => html`<a href=${`#${id}`} class=${on ? 'on' : ''} aria-current=${on ? 'page' : null}><span class="tb-i"><${Icon} n=${icon} s=${22} />${badge ? html`<em>${badge}</em>` : ''}</span><span>${label}</span></a>`;
    return html`<nav class="tabbar" aria-label="Main">
      ${tab('today', 'Today', 'sun', r === 'today', c.today)}
      ${tab('calendar', 'Calendar', 'calendar', r === 'calendar')}
      <button class="fab" aria-label="Add anything" onClick=${() => ui.set({ capture: { k: Date.now() } })}><${Icon} n="plus" s=${26} w=${2.4} /></button>
      ${nav.work !== false ? tab('work', 'Work', 'briefcase', WORKR.includes(r), c.work) : tab('habits', 'Habits', 'leaf', r === 'habits')}
      ${tab('life', 'Life', 'life', LIFER.includes(r) || r.startsWith('space-'), c.people || '')}
    </nav>`;
  }

  function Welcome() {
    const st = S.st();
    if (!ui.welcome) return null;
    const close = () => ui.set({ welcome: false });
    return html`<div class="scrim wl-s" onClick=${close}></div><div class="welcome" role="dialog" aria-label="Welcome">
      <div class="wl-sky" data-sky="dawn"><${Mark} s=${44} /><h2>Welcome to Meridian</h2><p>A calm place for work, life and the little things you'd otherwise forget.</p></div>
      <div class="wl-b">
        <${M.Fld} label="What should we call you?"><${M.Txt} id="w-name" value=${st.name} onSave=${(v) => S.setSettings({ name: v })} ph="First name" autoFocus /><//>
        <div class="form"><${M.Fld} label="Your workday ends"><${M.TimeIn} value=${st.dayEnd} onChange=${(v) => S.setSettings({ dayEnd: v || '18:00', wrapTime: v || '18:00' })} /><//></div>
        <ul class="tips">
          <li><b>Add anything in plain words.</b> “Call Mom Sunday 6pm” or “book flights next week”. Press N or the + button.</li>
          <li><b>At the end of your workday</b> Meridian shows what's still open and what you might be forgetting.</li>
          <li><b>It learns your rhythms.</b> Things you repeat become suggested routines you can accept, edit or ignore.</li>
        </ul>
        <button class="btn ink wide" onClick=${close}>Let's go</button>
      </div></div>`;
  }

  function View() {
    const [err, reset] = useErrorBoundary((e) => console.error(e));
    if (err) return html`<div class="view"><div class="card"><${M.Empty} icon="x" title="This view hit a snag" text=${String(err.message || err)} action=${html`<button class="btn sm ink" onClick=${() => { reset(); ui.go('today'); }}>Back to Today</button>`} /></div></div>`;
    const r = ui.route;
    if (r.startsWith('space-')) return html`<${M.Space} id=${r.slice(6)} />`;
    const V = VIEWS[r] || M.Today;
    return html`<${V} />`;
  }

  function App() {
    const [, force] = useState(0);
    useEffect(() => S.subscribe(() => force((x) => x + 1)), []);
    return html`<div class="app">
      <${Side} />
      <main class="main" id="main"><${Top} /><${View} /></main>
      <${Tabbar} />
    </div>
    <${M.Drawer} /><${M.Capture} /><${M.Palette} /><${M.Wrap} /><${Welcome} /><${M.Toasts} />`;
  }

  /* ---------- light / dark mode: auto follows the device (or Claude's theme) ---------- */
  const MKEY = 'meridian.mode';
  M.getMode = () => {
    const m = S.st().mode;
    if (m) return m;
    try { return localStorage.getItem(MKEY) || 'auto'; } catch (e) { return 'auto'; }
  };
  M.isDark = () => {
    const m = M.getMode();
    if (m !== 'auto') return m === 'dark';
    const th = document.documentElement.dataset.theme;
    return th === 'dark' || (th !== 'light' && !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
  };
  M.setMode = (m) => {
    try { localStorage.setItem(MKEY, m); } catch (e) {}
    S.setSettings({ mode: m });
    M.applySky();
  };
  M.toggleMode = () => M.setMode(M.isDark() ? 'light' : 'dark');
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { M.applySky(); S.emit(); }); } catch (e) {}

  /* ---------- ambient sky ---------- */
  M.applySky = () => {
    const st = S.st();
    let s = st.sky;
    if (!s || s === 'auto') {
      const d = new Date(), h = d.getHours() + d.getMinutes() / 60;
      s = h < 5 ? 'night' : h < 8.5 ? 'dawn' : h < 16.5 ? 'day' : h < 20 ? 'dusk' : 'night';
    }
    document.documentElement.dataset.sky = s;
    const meta = document.querySelector('meta[name="theme-color"]');
    const mode = M.getMode();
    if (mode === 'light' || mode === 'dark') document.documentElement.dataset.mode = mode;
    else delete document.documentElement.dataset.mode;
    const dark = M.isDark();
    if (meta) meta.content = (dark ? { dawn: '#584D2F', day: '#3C4C49', dusk: '#613A13', night: '#0E0D0C' } : { dawn: '#F4D06F', day: '#9DD9D2', dusk: '#FF8811', night: '#DED8EE' })[s];
  };

  /* ---------- platform: claude.ai artifact, Claude desktop app, or installable web app ---------- */
  const P = (M.platform = { desktop: null, sample: null, dictation: null, downloads: null, pwaPrompt: null, dn: 'default' });
  P.inClaude = !!(window.claude && typeof window.claude.use === 'function');
  P.notifyState = () => {
    if (P.desktop && P.desktop.notification) return P.dn;
    if (!P.inClaude && 'Notification' in window) return Notification.permission;
    return 'unavailable';
  };
  P.askNotify = async () => {
    try {
      if (P.desktop && P.desktop.permissions) {
        const r = await P.desktop.permissions.request(['notifications']);
        P.dn = { granted: 'granted', denied: 'denied', prompt: 'default' }[r.notifications] || 'unavailable';
        return P.dn;
      }
      if ('Notification' in window) return await Notification.requestPermission();
    } catch (e) {}
    return P.notifyState();
  };
  P.notify = async (title, body, id) => {
    ui.toast(`${title}${body ? ` · ${body}` : ''}`, id ? { label: 'Open', run: () => ui.open(id) } : null);
    try {
      if (P.desktop && P.desktop.notification && P.dn === 'granted') { await P.desktop.notification.show({ body: `${title}${body ? ` — ${body}` : ''}`.slice(0, 300) }); return; }
      if (!P.inClaude && 'Notification' in window && Notification.permission === 'granted') {
        const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
        if (reg) reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: id || title });
        else new Notification(title, { body });
      }
    } catch (e) {}
  };
  P.installState = async () => { try { return P.desktop && P.desktop.install ? await P.desktop.install.state() : 'unavailable'; } catch (e) { return 'unavailable'; } };
  P.canDownload = () => !!P.downloads || !P.inClaude;
  P.download = async (name, text) => {
    if (P.downloads) {
      try { await P.downloads.save({ filename: name, data: text }); } catch (e) { if (e && e.code !== 'declined') ui.toast("Couldn't save the file here."); }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: name.endsWith('.ics') ? 'text/calendar' : 'application/json' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  };
  P.pwaInstall = async () => { if (!P.pwaPrompt) return; P.pwaPrompt.prompt(); try { await P.pwaPrompt.userChoice; } catch (e) {} P.pwaPrompt = null; S.emit(); };

  function drawIcon(size = 256) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d'), s = size / 32;
    const g = x.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#FF8811'); g.addColorStop(1, '#F4D06F');
    x.fillStyle = g;
    x.beginPath(); x.roundRect ? x.roundRect(0, 0, size, size, 7 * s) : x.rect(0, 0, size, size); x.fill();
    x.strokeStyle = '#392F5A'; x.lineWidth = 2.2 * s; x.lineCap = 'round';
    x.setLineDash([1.5 * s, 3.6 * s]); x.beginPath(); x.arc(16 * s, 22 * s, 10 * s, Math.PI, 0); x.stroke();
    x.setLineDash([]); x.lineWidth = 2 * s; x.beginPath(); x.moveTo(5 * s, 22 * s); x.lineTo(27 * s, 22 * s); x.stroke();
    x.fillStyle = '#FFF8F0'; x.beginPath(); x.arc(21.5 * s, 14.5 * s, 3.4 * s, 0, Math.PI * 2); x.fill();
    return c.toDataURL('image/png');
  }

  async function initPlatform() {
    if (!P.inClaude) {
      if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.self === window.top) navigator.serviceWorker.register('sw.js').catch(() => {});
      addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); P.pwaPrompt = e; S.emit(); });
      return;
    }
    const use = (n) => window.claude.use(n).catch(() => null);
    use('sample').then((x) => { P.sample = x; S.emit(); });
    use('dictation').then((x) => { P.dictation = x; S.emit(); });
    use('downloads').then((x) => { P.downloads = x; S.emit(); });
    const d = await use('desktop');
    P.desktop = d;
    if (d && d.window) {
      document.documentElement.classList.add('in-desktop');
      d.app.dock.setIcon(drawIcon()).catch(() => {});
      d.window.setOptions({ titleBarStyle: 'hiddenInset', dragHeight: 30, width: 1280, height: 840, minWidth: 380, minHeight: 560 }).catch(() => {});
      try { const s = await d.permissions.state('notifications'); P.dn = { granted: 'granted', denied: 'denied', prompt: 'default' }[s] || 'unavailable'; } catch (e) { P.dn = 'unavailable'; }
    }
    S.emit();
  }

  /* ---------- reminders, badge and the moving sun ---------- */
  let lastBadge = '';
  function tick() {
    M.applySky();
    for (const r of M.checkReminders()) {
      if (r.wrap) {
        P.notify(r.title, r.body);
        if (document.visibilityState === 'visible' && !ui.drawer && !ui.capture) ui.set({ wrap: true });
      } else P.notify(r.title, r.body, r.id);
    }
    if (P.desktop && P.desktop.app) {
      const n = counts().today;
      const b = n ? String(n) : '';
      if (b !== lastBadge) { lastBadge = b; P.desktop.app.dock.setBadge(b).catch(() => {}); }
    }
    S.emit();
  }

  /* ---------- routing & keys ---------- */
  function route() {
    let r = decodeURIComponent(location.hash.slice(1)) || 'today';
    if (r === 'review') { r = 'today'; ui.wrap = true; }
    if (!VIEWS[r] && !r.startsWith('space-')) r = 'today';
    ui.set({ route: r, drawer: null });
    const m = document.getElementById('main');
    if (m) m.scrollTop = 0;
  }
  addEventListener('hashchange', route);
  addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ui.set({ palette: !ui.palette }); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); ui.set({ capture: { k: Date.now() } }); }
    else if (e.key === '/') { e.preventDefault(); ui.set({ palette: true }); }
    else if (e.key === 'Escape') { if (ui.palette) ui.set({ palette: false }); else if (ui.capture) ui.set({ capture: null }); else if (ui.wrap) ui.set({ wrap: false }); else if (ui.welcome) ui.set({ welcome: false }); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });

  /* ---------- boot ---------- */
  S.boot();
  M.applySky();
  route();
  render(html`<${App} />`, document.getElementById('root'));
  const boot = document.getElementById('boot');
  if (boot) boot.remove();
  // the claude.ai runtime may attach a moment after the page's scripts run
  const waitClaude = () => new Promise((res) => {
    if (window.claude && typeof window.claude.use === 'function') return res(true);
    let n = 0;
    const iv = setInterval(() => {
      if (window.claude && typeof window.claude.use === 'function') { clearInterval(iv); res(true); }
      else if (++n > 30) { clearInterval(iv); res(false); }
    }, 50);
  });
  waitClaude().then((ok) => { P.inClaude = ok; S.connectCloud(); initPlatform(); });
  setTimeout(tick, 1500);
  setInterval(tick, 30000);
})();
