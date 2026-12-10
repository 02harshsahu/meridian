/* Meridian views: Work overview, Clients, Projects, Pipeline. */
(function () {
  const M = window.M;
  const S = M.store;
  const ui = M.ui;
  const { html, useState } = window.htmPreact;
  const { Icon, Card, Avatar, Ring, Empty, TaskRow, Bar, Seg } = M;
  const { today, addDays, fmt, relDay, plural, diffDays, money, moneyShort } = M;

  const WORK_TABS = [['work', 'Overview', 'grid'], ['clients', 'Clients', 'users'], ['work-projects', 'Projects', 'folder'], ['pipeline', 'Pipeline', 'trend']];
  const Tabs = ({ tabs }) => html`<nav class="tabs scroll">${tabs.map(([id, l, ic]) => html`<a href=${`#${id}`} class=${ui.route === id ? 'on' : ''} aria-current=${ui.route === id ? 'page' : null}><${Icon} n=${ic} s=${16} />${l}</a>`)}</nav>`;
  M.Tabs = Tabs;

  function WorkHead({ title, action }) {
    return html`<header class="vh"><div><h1>${title}</h1></div><div class="vh-a">${action}</div></header><${Tabs} tabs=${WORK_TABS} />`;
  }

  /* ---------- overview ---------- */
  function WorkOverview() {
    const T = today();
    const st = S.st();
    const cur = st.currency;
    const wEnd = addDays(M.startOfWeek(T, st.weekStart ?? 1), 6);
    const work = S.all('task').filter((t) => t.area === 'work');
    const openW = work.filter((t) => !t.done);
    const todayW = openW.filter((t) => t.date && t.date <= T).sort(M.sortTasks);
    const weekW = openW.filter((t) => t.date && t.date > T && t.date <= wEnd).sort(M.sortTasks);
    const clients = S.all('client').filter((c) => c.status === 'active');
    const projects = S.all('project').filter((p) => p.area === 'work' && p.status !== 'done').sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    const leads = S.all('lead');
    const openLeads = leads.filter((l) => M.OPEN_STAGES.includes(l.stage));
    const pipe = openLeads.reduce((a, l) => a + (+l.value || 0), 0);
    const weighted = openLeads.reduce((a, l) => a + (+l.value || 0) * ({ idea: 0.1, reached: 0.2, talks: 0.4, proposal: 0.6 }[l.stage] || 0), 0);
    const follow = openLeads.filter((l) => l.followUp && l.followUp <= addDays(T, 3)).sort((a, b) => a.followUp.localeCompare(b.followUp));
    const goal = st.outreachGoal || 5;
    const outN = M.weekOutreach();
    const sources = {};
    for (const l of leads) { const s = l.source || 'Unknown'; sources[s] = sources[s] || { n: 0, won: 0 }; sources[s].n++; if (l.stage === 'won') sources[s].won++; }
    const srcMax = Math.max(1, ...Object.values(sources).map((s) => s.n));
    const won = leads.filter((l) => l.stage === 'won').length, lost = leads.filter((l) => l.stage === 'lost').length;

    return html`<div class="view">
      <${WorkHead} title="Work" action=${html`<button class="btn sm ink" onClick=${() => ui.set({ capture: { k: Date.now(), type: 'task', text: '#work ' } })}><${Icon} n="plus" s=${15} />Work task</button>`} />
      <div class="kpis">
        <button class="kpi" onClick=${() => ui.go('clients')}><span>Active clients</span><b>${clients.length}</b></button>
        <button class="kpi" onClick=${() => ui.go('work-projects')}><span>Live projects</span><b>${projects.length}</b><small>${money(projects.reduce((a, p) => a + (+p.value || 0), 0), cur)} booked</small></button>
        <div class="kpi"><span>Due this week</span><b>${todayW.length + weekW.length}</b><small>${todayW.length} today or late</small></div>
        <button class="kpi" onClick=${() => ui.go('pipeline')}><span>Open pipeline</span><b>${moneyShort(pipe, cur)}</b><small>~${moneyShort(weighted, cur)} weighted</small></button>
        <button class="kpi" onClick=${() => ui.go('pipeline')}><span>Outreach this week</span><b>${outN}<em>/${goal}</em></b><${Bar} pct=${(outN / goal) * 100} color="var(--lead)" /></button>
      </div>
      <div class="tgrid">
        <div class="col">
          <${Card} title="On your desk" icon="briefcase" color="var(--work)">
            ${todayW.map((t) => html`<${TaskRow} t=${t} showDate hideArea />`)}
            ${!todayW.length && html`<${Empty} icon="check" title="Desk is clear for today" />`}
            <${M.QuickAdd} ph="Add a work task for today" fields=${{ date: T, area: 'work' }} />
            ${weekW.length > 0 && html`<div class="grp"><div class="grp-h"><span>Later this week</span></div>${weekW.map((t) => html`<${TaskRow} t=${t} showDate hideArea />`)}</div>`}
          <//>
          <${Card} title="Projects and deadlines" icon="flag" color="var(--work)" action=${html`<button class="btn sm ghost" onClick=${() => ui.go('work-projects')}>All<${Icon} n="right" s=${14} /></button>`}>
            ${projects.map((p) => html`<${ProjRow} p=${p} />`)}
            ${!projects.length && html`<${Empty} icon="folder" title="No live projects" action=${html`<button class="btn sm ink" onClick=${() => ui.create('project', { area: 'work' })}>New project</button>`} />`}
          <//>
        </div>
        <div class="col">
          <${Card} title="Follow-ups" icon="trend" color="var(--lead)" action=${html`<button class="btn sm ghost" onClick=${() => ui.go('pipeline')}>Pipeline<${Icon} n="right" s=${14} /></button>`}>
            ${follow.map((l) => html`<div class="prow" onClick=${() => ui.open(l.id)} role="button" tabindex="0"><span class="sg-i" style=${{ color: 'var(--lead)', background: 'color-mix(in oklab, var(--lead) 14%, transparent)' }}><${Icon} n="trend" s=${16} /></span><div class="row-m"><div class="row-t">${l.company || l.name}</div><div class="row-s"><span class="meta">${M.STAGES.find((s) => s.id === l.stage).label}</span><span class="meta">${money(l.value, cur)}</span></div></div><span class=${`tm ${l.followUp < T ? 'late' : ''}`}>${relDay(l.followUp)}</span></div>`)}
            ${!follow.length && html`<${Empty} icon="trend" title="No follow-ups due" />`}
          <//>
          <${Card} title="Finding new work" icon="target" color="var(--lead)">
            <div class="outreach"><${Ring} pct=${(outN / goal) * 100} size=${74} sw=${7} color="var(--lead)"><b>${outN}</b><//><div><b>${outN >= goal ? 'Weekly goal met' : `${goal - outN} more ${goal - outN === 1 ? 'touch' : 'touches'} this week`}</b><span class="muted sm">A touch is any pitch, follow-up or intro you log on an opportunity.</span>
              <div class="row2"><button class="btn sm ink" onClick=${() => ui.create('lead', { followUp: addDays(T, 2) })}><${Icon} n="plus" s=${15} />New opportunity</button><button class="btn sm ghost" onClick=${() => ui.go('pipeline')}>Log a touch</button></div></div></div>
            <h4 class="sub">Where work comes from</h4>
            <div class="bars">${Object.entries(sources).sort((a, b) => b[1].n - a[1].n).map(([s, v]) => html`<div class="brow"><span>${s}</span><span class="bar"><i style=${{ width: `${(v.n / srcMax) * 100}%`, background: 'var(--lead)' }}></i></span><span class="num">${v.n}${v.won ? html` <em>· ${v.won} won</em>` : ''}</span></div>`)}</div>
            <p class="muted sm">Win rate so far: ${won + lost ? Math.round((won / (won + lost)) * 100) : 0}% of ${plural(won + lost, 'closed deal')}.</p>
          <//>
        </div>
      </div>
    </div>`;
  }
  M.WorkOverview = WorkOverview;

  function ProjRow({ p }) {
    const T = today();
    const pr = M.projectProgress(p.id);
    const c = p.clientId && S.get(p.clientId);
    const n = p.due ? diffDays(p.due, T) : null;
    const color = c ? c.color : M.metaOf(p).color;
    return html`<button class="proj" onClick=${() => ui.open(p.id)}>
      <span class="pj-c" style=${{ background: color }}></span>
      <span class="pj-m"><b>${p.name}</b><span class="muted sm">${c ? c.name : M.catOf(p.category) ? M.catOf(p.category).label : ''}${pr.open[0] ? ` · next: ${pr.open[0].title}` : ''}</span><${Bar} pct=${pr.pct} color=${color} /></span>
      <span class="pj-r"><b class=${n !== null && n < 0 ? 'late' : n !== null && n <= 5 ? 'soon' : ''}>${p.due ? relDay(p.due) : M.PSTATUS.find((s) => s.id === p.status).label}</b><span class="muted sm">${pr.done}/${pr.total} done</span></span>
    </button>`;
  }
  M.ProjRow = ProjRow;

  /* ---------- clients ---------- */
  function Clients() {
    const [f, setF] = useState('active');
    const all = S.all('client');
    const list = all.filter((c) => f === 'all' || c.status === f).sort((a, b) => a.name.localeCompare(b.name));
    const cur = S.st().currency;
    return html`<div class="view">
      <${WorkHead} title="Clients" action=${html`<button class="btn sm ink" onClick=${() => ui.create('client', {})}><${Icon} n="plus" s=${15} />Client</button>`} />
      <div class="filters"><${Seg} small value=${f} onChange=${setF} options=${[{ v: 'active', label: 'Active' }, { v: 'paused', label: 'Paused' }, { v: 'past', label: 'Past' }, { v: 'all', label: 'All' }]} /></div>
      <div class="cgrid">${list.map((c) => {
        const projs = S.all('project').filter((p) => p.clientId === c.id);
        const live = projs.filter((p) => p.status !== 'done');
        const tasks = S.all('task').filter((t) => !t.done && M.clientOf(t) === c);
        const contact = c.personId && S.get(c.personId);
        const value = projs.reduce((a, p) => a + (+p.value || 0), 0);
        return html`<button class="client" style=${{ '--c': c.color }} onClick=${() => ui.open(c.id)}>
          <span class="cl-top"><span class="cl-mark">${M.initials(c.name)}</span><span><b>${c.name}</b><span class="muted sm">${c.contact || 'No contact yet'}${contact && contact.lastContact ? ` · spoke ${M.ago(contact.lastContact)}` : ''}</span></span></span>
          <span class="cl-stats"><span><b>${live.length}</b> live ${live.length === 1 ? 'project' : 'projects'}</span><span><b>${tasks.length}</b> open tasks</span><span><b>${moneyShort(value, cur)}</b> billed</span></span>
          ${live.slice(0, 2).map((p) => { const pr = M.projectProgress(p.id); return html`<span class="cl-p"><span>${p.name}</span><${Bar} pct=${pr.pct} color=${c.color} /></span>`; })}
        </button>`;
      })}
      ${!list.length && html`<${Empty} icon="users" title="No clients here" text="Add your first client, or convert a won opportunity from the pipeline." />`}</div>
    </div>`;
  }
  M.Clients = Clients;

  /* ---------- projects ---------- */
  function WorkProjects() {
    const [f, setF] = useState('live');
    const [cl, setCl] = useState('');
    const list = S.all('project').filter((p) => p.area === 'work' && (f === 'all' || (f === 'live' ? p.status !== 'done' : p.status === 'done')) && (!cl || p.clientId === cl)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    return html`<div class="view">
      <${WorkHead} title="Projects" action=${html`<button class="btn sm ink" onClick=${() => ui.create('project', { area: 'work', clientId: cl || null })}><${Icon} n="plus" s=${15} />Project</button>`} />
      <div class="filters"><${Seg} small value=${f} onChange=${setF} options=${[{ v: 'live', label: 'In progress' }, { v: 'done', label: 'Done' }, { v: 'all', label: 'All' }]} />
        <select class="in sm" value=${cl} onChange=${(e) => setCl(e.target.value)} aria-label="Client"><option value="">All clients</option>${S.all('client').map((c) => html`<option value=${c.id}>${c.name}</option>`)}</select></div>
      <div class="card">${list.map((p) => html`<${ProjRow} p=${p} />`)}${!list.length && html`<${Empty} icon="folder" title="No projects match" />`}</div>
    </div>`;
  }
  M.WorkProjects = WorkProjects;

  /* ---------- pipeline ---------- */
  function Pipeline() {
    const [drag, setDrag] = useState(null);
    const [over, setOver] = useState(null);
    const [showLost, setShowLost] = useState(false);
    const T = today();
    const st = S.st();
    const cur = st.currency;
    const leads = S.all('lead');
    const open = leads.filter((l) => M.OPEN_STAGES.includes(l.stage));
    const total = open.reduce((a, l) => a + (+l.value || 0), 0) || 1;
    const stages = M.STAGES.filter((s) => showLost || s.id !== 'lost');
    const COL = { idea: '#a29bea', reached: '#8a80e4', talks: '#6a5fd6', proposal: '#4c41b8', won: '#2c9d72', lost: '#9aa1ad' };
    return html`<div class="view">
      <${WorkHead} title="Pipeline" action=${html`<button class="btn sm ink" onClick=${() => ui.create('lead', { followUp: addDays(T, 2) })}><${Icon} n="plus" s=${15} />Opportunity</button>`} />
      <div class="funnel">
        <div class="fn-bar">${M.OPEN_STAGES.map((s) => { const v = open.filter((l) => l.stage === s).reduce((a, l) => a + (+l.value || 0), 0); return v ? html`<i style=${{ flex: v, background: COL[s] }} title=${`${M.STAGES.find((x) => x.id === s).label}: ${money(v, cur)}`}></i>` : null; })}</div>
        <div class="fn-l">${M.OPEN_STAGES.map((s) => { const ls = open.filter((l) => l.stage === s); const v = ls.reduce((a, l) => a + (+l.value || 0), 0); return html`<span><i style=${{ background: COL[s] }}></i>${M.STAGES.find((x) => x.id === s).label}<b>${moneyShort(v, cur)}</b></span>`; })}<span class="grow"></span><span>Open total <b>${money(total === 1 && !open.length ? 0 : total, cur)}</b></span></div>
      </div>
      <div class="filters"><span class="muted sm">Drag cards between stages, or open one to change it.</span><span class="grow"></span><button class="lnk sm" onClick=${() => setShowLost(!showLost)}>${showLost ? 'Hide lost' : 'Show lost'}</button></div>
      <div class="kanban">${stages.map((s) => {
        const ls = leads.filter((l) => l.stage === s.id).sort((a, b) => (a.followUp || '9999').localeCompare(b.followUp || '9999'));
        const v = ls.reduce((a, l) => a + (+l.value || 0), 0);
        return html`<section class=${`kcol ${over === s.id ? 'over' : ''}`} onDragOver=${(e) => { e.preventDefault(); setOver(s.id); }} onDragLeave=${() => setOver(null)} onDrop=${(e) => { e.preventDefault(); setOver(null); if (drag) { S.patch(drag, { stage: s.id, touches: s.id !== S.get(drag).stage && M.OPEN_STAGES.includes(s.id) ? [{ date: T, note: `Moved to ${s.label}` }, ...(S.get(drag).touches || [])] : S.get(drag).touches }); setDrag(null); } }}>
          <header><i style=${{ background: COL[s.id] }}></i><b>${s.label}</b><span class="muted sm">${ls.length} · ${moneyShort(v, cur)}</span></header>
          ${ls.map((l) => html`<article class="lead" draggable="true" onDragStart=${(e) => { setDrag(l.id); try { e.dataTransfer.setData('text/plain', l.id); } catch (x) {} }} onDragEnd=${() => setDrag(null)} onClick=${() => ui.open(l.id)}>
            <b>${l.name}</b>
            <span class="muted sm">${[l.company, l.source].filter(Boolean).join(' · ')}</span>
            <span class="ld-f"><span class="val">${l.value ? money(l.value, cur) : ''}</span>${l.followUp && M.OPEN_STAGES.includes(l.stage) && html`<span class=${`tm ${l.followUp < T ? 'late' : l.followUp === T ? 'soon' : ''}`}><${Icon} n="clock" s=${12} />${relDay(l.followUp)}</span>`}</span>
            ${l.stage === 'won' && !l.clientId && html`<span class="pill">Ready to convert</span>`}
          </article>`)}
          <button class="kadd" onClick=${() => ui.create('lead', { stage: s.id, followUp: addDays(T, 2) })}><${Icon} n="plus" s=${14} />Add</button>
        </section>`;
      })}</div>
    </div>`;
  }
  M.Pipeline = Pipeline;
})();
