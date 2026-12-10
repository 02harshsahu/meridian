/* Meridian views: Life hub, Tasks, People, Personal projects, Notes, Habits, Journal, Spaces, Settings. */
(function () {
  const M = window.M;
  const S = M.store;
  const ui = M.ui;
  const { html, useState, useEffect } = window.htmPreact;
  const { Icon, Card, Avatar, Ring, Empty, TaskRow, Bar, Seg, Txt, Tabs, Heat, HabitPill, MoodPick } = M;
  const { today, addDays, fmt, relDay, plural, diffDays, fmtTime } = M;

  const LIFE_TABS = [['tasks', 'Tasks', 'check'], ['people', 'People', 'users'], ['life-projects', 'Projects', 'sparkles'], ['notes', 'Notes', 'note']];
  const LifeHead = ({ title, action, sub }) => html`<header class="vh"><div><h1>${title}</h1>${sub && html`<p class="muted">${sub}</p>`}</div><div class="vh-a">${action}</div></header><${Tabs} tabs=${LIFE_TABS} />`;

  /* ---------- hub (mobile "Life" tab) ---------- */
  function LifeHub() {
    const T = today();
    const st = S.st();
    const open = S.all('task').filter((t) => !t.done && t.area !== 'work');
    const dueP = S.all('person').filter((p) => p.cadence && (!p.lastContact || diffDays(T, p.lastContact) >= p.cadence)).length;
    const habits = S.all('habit').filter((h) => M.habitDue(h, T));
    const tiles = [
      ['tasks', 'Tasks', 'check', 'var(--life)', `${open.filter((t) => t.date && t.date <= T).length} today · ${open.length} open`],
      ['people', 'People', 'users', 'var(--people)', dueP ? `${dueP} due a call` : 'All caught up'],
      ['life-projects', 'Projects', 'sparkles', 'var(--life)', `${S.all('project').filter((p) => p.area !== 'work' && p.status !== 'done').length} in progress`],
      ['notes', 'Notes', 'note', 'var(--note)', plural(S.all('note').length, 'note')],
      ['habits', 'Habits', 'leaf', 'var(--habit)', `${habits.filter((h) => h.log[T]).length} of ${habits.length} today`],
      ['journal', 'Journal', 'book', 'var(--journal)', S.get(`j-${T}`) ? 'Written today' : 'Not written today'],
      ...(st.spaces || []).map((s) => [`space-${s.id}`, s.name, 'folder', s.color, `${S.all('task').filter((t) => !t.done && t.area === s.id).length} open`]),
      ['review', 'Wrap-up', 'sunset', 'var(--lead)', st.lastWrap === T ? 'Done today' : `At ${fmtTime(st.wrapTime || '18:00')}`],
      ['preferences', 'Settings', 'sliders', 'var(--note)', 'Make it yours'],
    ];
    return html`<div class="view"><header class="vh"><h1>Life</h1></header>
      <div class="hub">${tiles.map(([id, l, ic, c, sub]) => html`<a class="tile" href=${`#${id}`} style=${{ '--c': c }}><span class="tl-i"><${Icon} n=${ic} s=${22} /></span><b>${l}</b><span>${sub}</span></a>`)}</div></div>`;
  }
  M.LifeHub = LifeHub;

  /* ---------- tasks ---------- */
  const bucketOf = (d, T) => {
    if (!d) return 'No date';
    const n = diffDays(d, T);
    if (n < 0) return 'Overdue';
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n < 7) return 'This week';
    if (n < 14) return 'Next week';
    return 'Later';
  };
  function Tasks({ space }) {
    const T = today();
    const [area, setArea] = useState(space || 'personal');
    const list = ui.taskList, kind = ui.taskKind;
    let ts = S.all('task').filter((t) => (space ? t.area === space : area === 'all' || t.area === area || (area === 'personal' && t.area !== 'work')));
    if (kind !== 'all') ts = ts.filter((t) => (t.kind || 'todo') === kind);
    const lists = {
      today: ts.filter((t) => !t.done && t.date && t.date <= T),
      upcoming: ts.filter((t) => !t.done && t.date && t.date > T),
      inbox: ts.filter((t) => !t.done && !t.date),
      all: ts.filter((t) => !t.done),
      done: ts.filter((t) => t.done && t.doneAt && diffDays(T, t.doneAt) <= 30),
    };
    const cur = (lists[list] || lists.today).sort(list === 'done' ? (a, b) => b.doneAt.localeCompare(a.doneAt) : M.sortTasks);
    const groups = [];
    for (const t of cur) { const b = list === 'done' ? relDay(t.doneAt) : bucketOf(t.date, T); let g = groups.find((x) => x[0] === b); if (!g) groups.push((g = [b, []])); g[1].push(t); }
    const kinds = ['all', ...Object.keys(M.KINDS)].filter((k) => k === 'all' || S.all('task').some((t) => !t.done && (t.kind || 'todo') === k));
    const sp = space && (S.st().spaces || []).find((x) => x.id === space);
    const body = html`
      <div class="filters">
        <${Seg} small value=${list} onChange=${(v) => ui.set({ taskList: v })} options=${[{ v: 'today', label: `Today ${lists.today.length || ''}` }, { v: 'upcoming', label: 'Upcoming' }, { v: 'inbox', label: `Inbox ${lists.inbox.length || ''}` }, { v: 'all', label: 'All' }, { v: 'done', label: 'Done' }]} />
        ${!space && html`<select class="in sm" value=${area} onChange=${(e) => setArea(e.target.value)} aria-label="Area"><option value="personal">Personal</option><option value="work">Work</option><option value="all">Everything</option>${(S.st().spaces || []).map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select>`}
      </div>
      <div class="kinds scroll">${kinds.map((k) => html`<button class=${`lay ${kind === k ? 'on' : ''}`} onClick=${() => ui.set({ taskKind: k })}>${k === 'all' ? 'All types' : html`<${Icon} n=${M.KINDS[k].icon} s=${14} />${M.KINDS[k].label}`}</button>`)}</div>
      <div class="card">
        <${M.QuickAdd} ph=${list === 'inbox' ? 'Capture anything, sort it later' : 'Add a task: “book dentist next Tuesday”'} fields=${{ area: space || (area === 'all' ? 'personal' : area), date: list === 'today' ? T : null }} />
        ${groups.map(([g, items]) => html`<div class="grp"><div class=${`grp-h ${g === 'Overdue' ? 'late' : ''}`}><span>${g}</span><span class="muted sm">${items.length}</span></div>${items.map((t) => html`<${TaskRow} t=${t} showDate=${!['Today', 'Tomorrow'].includes(g)} hideArea=${area !== 'all'} />`)}</div>`)}
        ${!cur.length && html`<${Empty} icon=${list === 'done' ? 'check' : 'inbox'} title=${list === 'done' ? 'Nothing finished in the last 30 days' : list === 'inbox' ? 'Inbox zero' : 'Nothing here'} text=${list === 'inbox' ? 'Tasks without a date land here.' : ''} />`}
      </div>`;
    if (space) return body;
    return html`<div class="view"><${LifeHead} title="Tasks" action=${html`<button class="btn sm ink" onClick=${() => ui.set({ capture: { k: Date.now(), type: 'task' } })}><${Icon} n="plus" s=${15} />Task</button>`} />${body}</div>`;
  }
  M.Tasks = Tasks;

  /* ---------- people ---------- */
  function People() {
    const T = today();
    const [f, setF] = useState('all');
    const [q, setQ] = useState('');
    const all = S.all('person');
    const due = (p) => p.cadence && (!p.lastContact || diffDays(T, p.lastContact) >= p.cadence);
    let list = all.filter((p) => (f === 'all' ? true : f === 'due' ? due(p) : p.relation === f) && (!q || p.name.toLowerCase().includes(q.toLowerCase())));
    list.sort((a, b) => (due(b) ? 1 : 0) - (due(a) ? 1 : 0) || a.name.localeCompare(b.name));
    const bdays = all.filter((p) => p.birthday).map((p) => { let d = `${T.slice(0, 4)}-${p.birthday.slice(5)}`; if (d < T) d = `${+T.slice(0, 4) + 1}-${p.birthday.slice(5)}`; return [p, d]; }).filter(([, d]) => diffDays(d, T) <= 60).sort((a, b) => a[1].localeCompare(b[1]));
    return html`<div class="view"><${LifeHead} title="People" action=${html`<button class="btn sm ink" onClick=${() => ui.create('person', {})}><${Icon} n="plus" s=${15} />Person</button>`} />
      ${bdays.length > 0 && html`<div class="bdays scroll">${bdays.map(([p, d]) => html`<button class="bday" onClick=${() => ui.open(p.id)}><${Icon} n="gift" s=${16} /><b>${p.name.split(' ')[0]}</b><span>${relDay(d)}</span></button>`)}</div>`}
      <div class="filters"><${Seg} small value=${f} onChange=${setF} options=${[{ v: 'all', label: 'Everyone' }, { v: 'due', label: `Due a call ${all.filter(due).length || ''}` }, { v: 'family', label: 'Family' }, { v: 'friend', label: 'Friends' }, { v: 'client', label: 'Clients' }, { v: 'service', label: 'Services' }]} />
        <input class="in sm" placeholder="Find someone" value=${q} onInput=${(e) => setQ(e.target.value)} aria-label="Find someone" /></div>
      <div class="card">${list.map((p) => {
        const days = p.lastContact ? diffDays(T, p.lastContact) : null;
        const left = p.cadence && days !== null ? p.cadence - days : null;
        const call = S.all('task').find((t) => !t.done && t.kind === 'call' && (t.personId === p.id || (t.links || []).includes(p.id)));
        return html`<div class="prow" onClick=${() => ui.open(p.id)} role="button" tabindex="0"><${Avatar} name=${p.name} size=${40} />
          <div class="row-m"><div class="row-t">${p.name}</div><div class="row-s"><span class="meta">${(M.RELATIONS.find((r) => r.id === p.relation) || {}).label}</span><span class="meta">${p.lastContact ? `Spoke ${M.ago(p.lastContact)}` : 'No contact logged'}</span>${p.phone && html`<span class="meta">${p.phone}</span>`}${call && html`<span class="meta"><${Icon} n="phone" s=${13} />${call.date ? relDay(call.date) : 'call planned'}</span>`}</div></div>
          ${p.cadence ? html`<span class=${`pill ${due(p) ? 'due' : ''}`}>${due(p) ? 'Due' : `in ${plural(left, 'day')}`}</span>` : ''}
          <button class="btn sm ghost" onClick=${(e) => { e.stopPropagation(); S.logCall(p.id); ui.toast(`Logged a call with ${p.name.split(' ')[0]}`); }}>Called</button>
        </div>`;
      })}${!list.length && html`<${Empty} icon="users" title="No one here yet" text="Add the people you want to stay close to, and how often." />`}</div>
    </div>`;
  }
  M.People = People;

  /* ---------- personal projects ---------- */
  function LifeProjects() {
    const T = today();
    const cats = S.st().categories || [];
    const ps = S.all('project').filter((p) => p.area !== 'work');
    const live = ps.filter((p) => p.status !== 'done');
    return html`<div class="view"><${LifeHead} title="Personal projects" action=${html`<button class="btn sm ink" onClick=${() => ui.create('project', { area: 'personal', category: 'learning', status: 'active' })}><${Icon} n="plus" s=${15} />Project</button>`} />
      <div class="pgrid">${live.map((p) => {
        const c = M.catOf(p.category) || cats[cats.length - 1] || { label: 'Other', icon: 'folder', color: '#8C84A3' };
        const pr = M.projectProgress(p.id);
        const mon = (p.sessions || []).filter((s) => s.date.slice(0, 7) === T.slice(0, 7)).reduce((a, s) => a + (+s.min || 0), 0);
        const last = (p.sessions || []).map((s) => s.date).sort().pop();
        return html`<button class="pcard" style=${{ '--c': c.color }} onClick=${() => ui.open(p.id)}>
          <span class="pc-top"><span class="pc-i"><${Icon} n=${c.icon} s=${20} /></span><span class="pill">${c.label}</span>${p.status !== 'active' && html`<span class="pill">${M.PSTATUS.find((s) => s.id === p.status).label}</span>`}</span>
          <b class="pc-t">${p.name}</b>
          <span class="pc-next">${pr.open[0] ? html`Next: ${pr.open[0].title}` : html`<span class="muted">No next step yet</span>`}</span>
          <${Bar} pct=${pr.pct} color=${c.color} />
          <span class="pc-f"><span>${pr.done}/${pr.total} steps</span><span>${mon ? `${Math.round(mon / 6) / 10} h this month` : last ? `last session ${M.ago(last)}` : ''}</span>${p.due && html`<span>due ${relDay(p.due)}</span>`}</span>
        </button>`;
      })}
      <button class="pcard add" onClick=${() => ui.create('project', { area: 'personal', category: 'other', status: 'planning' })}><${Icon} n="plus" s=${22} /><b>Start something new</b><span class="muted sm">Learning, writing, a home project, anything. Kinds are editable in Settings.</span></button></div>
      ${ps.length > live.length && html`<details class="done-list"><summary>${plural(ps.length - live.length, 'finished project')}</summary>${ps.filter((p) => p.status === 'done').map((p) => html`<${M.ProjRow} p=${p} />`)}</details>`}
    </div>`;
  }
  M.LifeProjects = LifeProjects;

  /* ---------- notes ---------- */
  function Notes() {
    const [q, setQ] = useState('');
    const [area, setArea] = useState('all');
    const ql = q.toLowerCase();
    const ns = S.all('note').filter((n) => (area === 'all' || n.area === area) && (!q || n.title.toLowerCase().includes(ql) || (n.body || '').toLowerCase().includes(ql))).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt);
    const plain = (s) => (s || '').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/^\s*(?:- )?\[( |x)\]\s?/gim, '• ').replace(/^\s*[-*]\s+/gm, '• ');
    return html`<div class="view"><${LifeHead} title="Notes" action=${html`<button class="btn sm ink" onClick=${() => ui.create('note', { area: area === 'all' ? 'personal' : area })}><${Icon} n="plus" s=${15} />Note</button>`} />
      <div class="filters"><input class="in sm" placeholder="Search notes" value=${q} onInput=${(e) => setQ(e.target.value)} aria-label="Search notes" /><${Seg} small value=${area} onChange=${setArea} options=${[{ v: 'all', label: 'All' }, { v: 'personal', label: 'Personal' }, { v: 'work', label: 'Work' }]} /></div>
      <div class="ngrid">${ns.map((n) => {
        const rel = S.related(n.id).slice(0, 3);
        return html`<button class="ncard" onClick=${() => ui.open(n.id)}>
          <span class="nc-h">${n.pinned && html`<span class="pin-i"><${Icon} n="flag" s=${13} /></span>`}<b>${n.title || 'Untitled'}</b></span>
          <span class="nc-b">${plain(n.body).slice(0, 220)}</span>
          <span class="nc-f">${rel.map((r) => html`<span class="meta"><${Icon} n=${M.metaOf(r).icon} s=${12} />${S.titleOf(r)}</span>`)}<span class="grow"></span><span class="muted sm">${M.areaLabel(n.area)}</span></span>
        </button>`;
      })}${!ns.length && html`<${Empty} icon="note" title=${q ? 'No notes match' : 'No notes yet'} />`}</div>
    </div>`;
  }
  M.Notes = Notes;

  /* ---------- habits ---------- */
  function Habits() {
    const T = today();
    const hs = S.all('habit');
    const active = hs.filter((h) => !h.archived);
    const dueT = active.filter((h) => M.habitDue(h, T));
    const doneT = dueT.filter((h) => h.log[T]).length;
    const last7 = Array.from({ length: 7 }, (_, i) => addDays(T, i - 6));
    let perfect = 0;
    for (let i = 0; i < 30; i++) { const d = addDays(T, -i); const ds = active.filter((h) => M.habitDue(h, d)); if (ds.length && ds.every((h) => h.log[d])) perfect++; }
    const groups = [['morning', 'Morning routine', 'sun'], ['afternoon', 'Afternoon', 'clock'], ['evening', 'Evening routine', 'moon'], ['anytime', 'Any time', 'repeat']];
    return html`<div class="view"><header class="vh"><div><h1>Habits & routines</h1><p class="muted">Small things, done often.</p></div><div class="vh-a"><button class="btn sm ink" onClick=${() => ui.create('habit', {})}><${Icon} n="plus" s=${15} />Habit</button></div></header>
      <div class="hsum">
        <${Ring} pct=${dueT.length ? (doneT / dueT.length) * 100 : 0} size=${86} sw=${8}><b>${doneT}/${dueT.length}</b><//>
        <div><b>${doneT === dueT.length && dueT.length ? 'Every ritual done today' : `${dueT.length - doneT} left today`}</b><span class="muted">${plural(perfect, 'perfect day')} in the last 30. Best streak now: ${Math.max(0, ...active.map(M.streak))} days.</span></div>
      </div>
      ${groups.map(([w, label, ic]) => {
        const list = active.filter((h) => (h.when || 'anytime') === w);
        if (!list.length) return null;
        return html`<${Card} title=${label} icon=${ic} color="var(--habit)">
          <div class="hgrid">
            <div class="hg-head"><span></span>${last7.map((d) => html`<span class=${d === T ? 'is-today' : ''}>${M.WDS[M.dow(d)].slice(0, 2)}</span>`)}<span class="hide-s">Streak</span><span class="hide-m">Last 14 weeks</span></div>
            ${list.map((h) => html`<div class="hg-row" style=${{ '--c': h.color }}>
              <button class="hg-name" onClick=${() => ui.open(h.id)}><span class="hp-i"><${Icon} n=${h.icon} s=${16} /></span><span><b>${h.name}</b>${h.target && html`<small>${h.target}</small>`}</span></button>
              ${last7.map((d) => { const on = !!h.log[d]; const due = M.habitDue(h, d); return html`<button class=${`hg-c ${on ? 'on' : ''} ${due ? '' : 'rest'}`} aria-pressed=${on} aria-label=${`${h.name} ${fmt(d)}`} onClick=${() => S.toggleHabit(h.id, d)}>${on ? html`<${Icon} n="check" s=${14} w=${3} />` : ''}</button>`; })}
              <span class="hg-s hide-s"><${Icon} n="flame" s=${15} />${M.streak(h)}</span>
              <span class="hide-m"><${Heat} h=${h} weeks=${14} /></span>
            </div>`)}
          </div>
        <//>`;
      })}
      ${!active.length && html`<${Empty} icon="leaf" title="No habits yet" text="Meditation, exercise, reading, water: start with one." action=${html`<button class="btn sm ink" onClick=${() => ui.create('habit', {})}>Add a habit</button>`} />`}
      ${hs.length > active.length && html`<details class="done-list"><summary>${plural(hs.length - active.length, 'paused habit')}</summary>${hs.filter((h) => h.archived).map((h) => html`<button class="mini" onClick=${() => ui.open(h.id)}><b>${h.name}</b></button>`)}</details>`}
    </div>`;
  }
  M.Habits = Habits;

  /* ---------- journal ---------- */
  const PROMPTS = ['What gave you energy today?', 'What drained you?', 'One small win:', 'Who made today better?', 'What are you looking forward to?', 'What would you do differently?', 'What did you learn?', 'What is on your mind right now?'];
  function Journal() {
    const T = today();
    const d = ui.journalDate > T ? T : ui.journalDate;
    const j = S.get(`j-${d}`);
    const st = S.st();
    const ensure = (ch) => { if (j) S.patch(j.id, ch); else S.add('journal', { id: `j-${d}`, date: d, feelings: [], body: '', ...ch }); };
    const entries = S.all('journal').sort((a, b) => b.date.localeCompare(a.date));
    const go = (n) => { const x = addDays(d, n); if (x <= T) ui.set({ journalDate: x }); };
    const weeks = 15;
    const end = addDays(M.startOfWeek(T, 1), 6);
    const done = S.all('task').filter((t) => (t.done && t.doneAt === d) || (t.repeat && (t.log || []).includes(d)));
    const habitsDone = S.all('habit').filter((h) => h.log[d]);
    const evs = S.all('event').filter((e) => e.date <= d && d <= (e.endDate || e.date));
    const prompt = PROMPTS[(+d.slice(8) + +d.slice(5, 7)) % PROMPTS.length];
    const moodAvg = (() => { const r = entries.filter((e) => e.mood && diffDays(T, e.date) < 30); return r.length ? r.reduce((a, e) => a + e.mood, 0) / r.length : 0; })();
    const feelCount = {};
    for (const e of entries.filter((e) => diffDays(T, e.date) < 30)) for (const f of e.feelings || []) feelCount[f] = (feelCount[f] || 0) + 1;
    const topFeel = Object.entries(feelCount).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
    return html`<div class="view journal">
      <header class="vh"><div><h1>Journal</h1><p class="muted">How you felt, what happened, date by date.</p></div></header>
      <div class="jgrid">
        <div class="jside">
          <${Card} title="Your weather, last ${weeks} weeks" icon="sun" color="var(--journal)">
            <div class="pix">${Array.from({ length: weeks }, (_, w) => html`<span>${Array.from({ length: 7 }, (_, k) => { const day = addDays(end, -(weeks - 1 - w) * 7 - (6 - k)); const e = S.get(`j-${day}`); const m = e && e.mood && M.MOODS[e.mood - 1]; return html`<button class=${`${day > T ? 'fut' : ''} ${day === d ? 'sel' : ''}`} style=${m ? { background: m.color } : null} disabled=${day > T} title=${`${fmt(day)}${m ? ` · ${m.label}` : ''}`} aria-label=${fmt(day)} onClick=${() => ui.set({ journalDate: day })}></button>`; })}</span>`)}</div>
            <div class="mlegend">${M.MOODS.map((m) => html`<span><i style=${{ background: m.color }}></i>${m.label}</span>`)}</div>
            ${moodAvg > 0 && html`<p class="muted sm">30-day average: <b>${M.MOODS[Math.round(moodAvg) - 1].label.toLowerCase()}</b>${topFeel.length ? `. Felt most: ${topFeel.join(', ').toLowerCase()}.` : '.'}</p>`}
          <//>
          <div class="card jlist">${entries.slice(0, 40).map((e) => html`<button class=${e.date === d ? 'on' : ''} onClick=${() => ui.set({ journalDate: e.date })}><i style=${{ background: e.mood ? M.MOODS[e.mood - 1].color : 'var(--line)' }}></i><span><b>${relDay(e.date)}</b><span>${e.body ? e.body.slice(0, 70) : (e.feelings || []).join(', ') || (e.mood ? M.MOODS[e.mood - 1].label : '')}</span></span></button>`)}</div>
        </div>
        <article class="card jed">
          <div class="jd-h"><button class="icon-btn" aria-label="Previous day" onClick=${() => go(-1)}><${Icon} n="left" /></button><div><h2>${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><span class="muted sm">${relDay(d)}</span></div><button class="icon-btn" aria-label="Next day" disabled=${d >= T} onClick=${() => go(1)}><${Icon} n="right" /></button>${d !== T && html`<button class="btn sm ghost" onClick=${() => ui.set({ journalDate: T })}>Today</button>`}</div>
          <h4>Mood</h4><${MoodPick} date=${d} />
          <h4>Energy</h4><${Seg} small value=${j ? j.energy || 0 : 0} onChange=${(v) => ensure({ energy: v })} options=${[1, 2, 3, 4, 5].map((v) => ({ v, label: ['Drained', 'Low', 'Steady', 'Good', 'Buzzing'][v - 1] }))} />
          <h4>Feelings</h4><div class="feels">${(st.feelings || []).map((f) => { const on = j && (j.feelings || []).includes(f); return html`<button class=${on ? 'on' : ''} aria-pressed=${!!on} onClick=${() => ensure({ feelings: on ? j.feelings.filter((x) => x !== f) : [...((j && j.feelings) || []), f] })}>${f}</button>`; })}</div>
          <h4>The day</h4><p class="prompt"><${Icon} n="sparkles" s=${14} />${prompt}</p>
          <${Txt} multi rows=${8} cls="in jta" value=${j ? j.body : ''} onSave=${(v) => ensure({ body: v, links: S.textLinks(v) })} ph="Write anything. Mention people with @Name, link with [[Title]]." id="j-body" />
          <h4>Grateful for</h4><${Txt} value=${j ? j.grateful : ''} onSave=${(v) => ensure({ grateful: v })} ph="One thing, however small" id="j-grateful" />
          ${j && (j.links || []).length > 0 && html`<div class="chips">${j.links.map((id) => html`<${M.Chip} id=${id} />`)}</div>`}
          ${(done.length > 0 || habitsDone.length > 0 || evs.length > 0) && html`<div class="jday"><h4>Also on this day</h4>
            ${evs.map((e) => html`<button class="meta lnk" onClick=${() => ui.open(e.id)}><${Icon} n="calendar" s=${13} />${e.title}</button>`)}
            ${done.map((t) => html`<button class="meta lnk" onClick=${() => ui.open(t.id)}><${Icon} n="check" s=${13} />${t.title}</button>`)}
            ${habitsDone.map((h) => html`<span class="meta" style=${{ color: h.color }}><${Icon} n=${h.icon} s=${13} />${h.name}</span>`)}
          </div>`}
          <p class="muted sm">Your journal is private to you and is never sent to Claude.</p>
        </article>
      </div>
    </div>`;
  }
  M.Journal = Journal;

  /* ---------- custom spaces ---------- */
  function Space({ id }) {
    const sp = (S.st().spaces || []).find((x) => x.id === id);
    if (!sp) return html`<div class="view"><${Empty} icon="folder" title="This space no longer exists" /></div>`;
    const projs = S.all('project').filter((p) => p.area === id);
    const notes = S.all('note').filter((n) => n.area === id);
    return html`<div class="view"><header class="vh"><div><h1 style=${{ color: sp.color }}>${sp.name}</h1><p class="muted">Your own space. Tasks, projects and notes tagged #${sp.name.toLowerCase().replace(/\s+/g, '')} land here.</p></div>
      <div class="vh-a"><button class="btn sm ghost" onClick=${() => ui.create('project', { area: id, category: 'other' })}><${Icon} n="folder" s=${15} />Project</button><button class="btn sm ghost" onClick=${() => ui.create('note', { area: id })}><${Icon} n="note" s=${15} />Note</button></div></header>
      <${Tasks} space=${id} />
      ${projs.length > 0 && html`<${Card} title="Projects" icon="folder" color=${sp.color}>${projs.map((p) => html`<${M.ProjRow} p=${p} />`)}<//>`}
      ${notes.length > 0 && html`<${Card} title="Notes" icon="note" color=${sp.color}><div class="chips">${notes.map((n) => html`<${M.Chip} id=${n.id} />`)}</div><//>`}
    </div>`;
  }
  M.Space = Space;

  /* ---------- settings ---------- */
  function Prefs() {
    const st = S.st();
    const set = (ch) => S.setSettings(ch);
    const [newSpace, setNewSpace] = useState('');
    const [newCat, setNewCat] = useState('');
    const [newFeel, setNewFeel] = useState('');
    const [newSrc, setNewSrc] = useState('');
    const [imp, setImp] = useState('');
    const [confirmWipe, setConfirmWipe] = useState(false);
    const [notif, setNotif] = useState(M.platform.notifyState());
    const [inst, setInst] = useState(null);
    useEffect(() => { M.platform.installState().then(setInst); }, []);
    const copy = async () => { try { await navigator.clipboard.writeText(S.exportJSON()); ui.toast('Backup copied. Paste it into a note or file.'); } catch (e) { ui.toast("Couldn't copy here. Use download instead."); } };
    const SYNC = { local: 'Saved on this device only', connecting: 'Connecting to your Claude account…', cloud: 'Synced to your Claude account, private to you', offline: 'Offline: changes are kept here and sync later', error: 'Sync hit a problem; changes are kept on this device' };
    return html`<div class="view prefs"><header class="vh"><div><h1>Settings</h1><p class="muted">Make Meridian fit the way you live.</p></div></header>
      <div class="pcols">
        <${Card} title="You and your day" icon="sun" color="var(--life)"><div class="form">
          <${M.Fld} label="Your first name"><${Txt} id="s-name" value=${st.name} onSave=${(v) => set({ name: v })} ph="For the greeting" /><//>
          <${M.Fld} label="Week starts on"><${M.Sel} value=${String(st.weekStart ?? 1)} onChange=${(v) => set({ weekStart: +v })} options=${[{ v: '1', label: 'Monday' }, { v: '0', label: 'Sunday' }, { v: '6', label: 'Saturday' }]} /><//>
          <${M.Fld} label="Workday starts"><${M.TimeIn} value=${st.dayStart} onChange=${(v) => set({ dayStart: v || '09:00' })} /><//>
          <${M.Fld} label="Workday ends"><${M.TimeIn} value=${st.dayEnd} onChange=${(v) => set({ dayEnd: v || '18:00' })} /><//>
          <${M.Fld} label="End-of-day wrap-up at"><${M.TimeIn} value=${st.wrapTime} onChange=${(v) => set({ wrapTime: v || '18:00' })} /><//>
          <div class="fld"><span class="lbl">Work days</span><${M.Days} value=${st.workdays || []} onChange=${(v) => set({ workdays: v })} /></div>
          <div class="fld wide"><span class="lbl">Appearance</span><${Seg} small value=${M.getMode()} onChange=${(v) => M.setMode(v)} options=${[{ v: 'auto', label: 'Match my device' }, { v: 'light', label: 'Light', icon: 'sun' }, { v: 'dark', label: 'Dark', icon: 'moon' }]} /></div>
          <div class="fld wide"><span class="lbl">Ambient sky</span><${Seg} small value=${st.sky || 'auto'} onChange=${(v) => { set({ sky: v }); M.applySky(); }} options=${[{ v: 'auto', label: 'Follow the time' }, { v: 'dawn', label: 'Dawn' }, { v: 'day', label: 'Day' }, { v: 'dusk', label: 'Dusk' }, { v: 'night', label: 'Night' }]} /></div>
        </div><//>

        <${Card} title="Reminders" icon="bell" color="var(--people)">
          <p class="muted sm">Meridian reminds you at a task's time, 30 minutes before events, and at your wrap-up time with anything you might be forgetting. Reminders appear while Meridian is open; as an installed app they show as system notifications.</p>
          <p><b>${{ granted: 'Notifications are on.', denied: 'Notifications are blocked for this app.', default: 'Notifications are off.', unavailable: 'System notifications aren’t available in this view; in-app reminders still work.' }[notif] || ''}</b></p>
          ${notif === 'default' && html`<button class="btn ink sm" onClick=${async () => setNotif(await M.platform.askNotify())}><${Icon} n="bell" s=${15} />Turn on notifications</button>`}
          ${notif === 'denied' && M.platform.desktop && html`<button class="btn ghost sm" onClick=${() => M.platform.desktop.permissions.manage().catch(() => {})}>Open permissions</button>`}
          <button class="btn ghost sm" onClick=${() => M.platform.notify('Meridian test', 'This is how reminders will look.')}>Send a test</button>
          ${M.platform.canDownload() && html`<h4 class="sub">Reminders when Meridian is closed</h4><p class="muted sm">Download your next 60 days of timed tasks, events, birthdays and the daily wrap-up as a calendar file. Open it with Apple, Google or Outlook Calendar and your phone will alert you even when Meridian isn't open. Export again when plans change.</p>
          <button class="btn ghost sm" onClick=${() => M.platform.download('meridian-reminders.ics', M.buildICS())}><${Icon} n="calendar" s=${15} />Add to my calendar (.ics)</button>`}
        <//>

        <${Card} title="Life areas" icon="folder" color="var(--life)">
          <p class="muted sm">Work and Personal are built in. Add your own spaces, like Home renovation, Health or Side business. Each gets its own page, and #name in quick add files things there.</p>
          <div class="chips">${(st.spaces || []).map((s) => html`<span class="chip"><span class="chip-b"><i class="dot" style=${{ background: s.color }}></i>${s.name}</span><button class="chip-x" aria-label=${`Remove ${s.name}`} onClick=${() => set({ spaces: st.spaces.filter((x) => x.id !== s.id) })}><${Icon} n="x" s=${12} /></button></span>`)}</div>
          <form class="qa" onSubmit=${(e) => { e.preventDefault(); if (!newSpace.trim()) return; set({ spaces: [...(st.spaces || []), { id: M.uid('sp'), name: newSpace.trim(), color: M.PALETTE[((st.spaces || []).length + 3) % M.PALETTE.length] }] }); setNewSpace(''); }}><${Icon} n="plus" s=${16} /><input class="in" placeholder="New space name" value=${newSpace} onInput=${(e) => setNewSpace(e.target.value)} /></form>
          <h4 class="sub">Kinds of personal project</h4>
          <div class="chips">${(st.categories || []).map((c) => html`<span class="chip"><span class="chip-b"><span style=${{ color: c.color }}><${Icon} n=${c.icon} s=${14} /></span>${c.label}</span>${!['other'].includes(c.id) && html`<button class="chip-x" aria-label=${`Remove ${c.label}`} onClick=${() => set({ categories: st.categories.filter((x) => x.id !== c.id) })}><${Icon} n="x" s=${12} /></button>`}</span>`)}</div>
          <form class="qa" onSubmit=${(e) => { e.preventDefault(); if (!newCat.trim()) return; set({ categories: [...(st.categories || []), { id: M.uid('cat'), label: newCat.trim(), icon: 'sparkles', color: M.PALETTE[(st.categories || []).length % M.PALETTE.length] }] }); setNewCat(''); }}><${Icon} n="plus" s=${16} /><input class="in" placeholder="e.g. Music, Volunteering, Side hustle" value=${newCat} onInput=${(e) => setNewCat(e.target.value)} /></form>
        <//>

        <${Card} title="Work and new business" icon="target" color="var(--lead)"><div class="form">
          <${M.Fld} label="Weekly outreach goal"><input class="in num" type="number" min="0" max="100" value=${st.outreachGoal} onChange=${(e) => set({ outreachGoal: Math.max(0, +e.target.value || 0) })} /><//>
          <${M.Fld} label="Currency"><input class="in" maxlength="3" value=${st.currency} onChange=${(e) => { const v = e.target.value.toUpperCase().trim(); if (/^[A-Z]{3}$/.test(v)) set({ currency: v }); }} /><//>
        </div>
          <span class="lbl">Where leads come from</span>
          <div class="chips">${(st.sources || []).map((s) => html`<span class="chip"><span class="chip-b">${s}</span><button class="chip-x" aria-label=${`Remove ${s}`} onClick=${() => set({ sources: st.sources.filter((x) => x !== s) })}><${Icon} n="x" s=${12} /></button></span>`)}</div>
          <form class="qa" onSubmit=${(e) => { e.preventDefault(); if (!newSrc.trim()) return; set({ sources: [...(st.sources || []), newSrc.trim()] }); setNewSrc(''); }}><${Icon} n="plus" s=${16} /><input class="in" placeholder="Add a source" value=${newSrc} onInput=${(e) => setNewSrc(e.target.value)} /></form>
        <//>

        <${Card} title="Journal feelings" icon="heart" color="var(--journal)">
          <div class="chips">${(st.feelings || []).map((f) => html`<span class="chip"><span class="chip-b">${f}</span><button class="chip-x" aria-label=${`Remove ${f}`} onClick=${() => set({ feelings: st.feelings.filter((x) => x !== f) })}><${Icon} n="x" s=${12} /></button></span>`)}</div>
          <form class="qa" onSubmit=${(e) => { e.preventDefault(); if (!newFeel.trim()) return; set({ feelings: [...(st.feelings || []), M.cap(newFeel.trim())] }); setNewFeel(''); }}><${Icon} n="plus" s=${16} /><input class="in" placeholder="Add a feeling" value=${newFeel} onInput=${(e) => setNewFeel(e.target.value)} /></form>
        <//>

        <${Card} title="Menu" icon="menu" color="var(--note)">
          <p class="muted sm">Hide sections you don't use. Nothing is deleted.</p>
          ${[['work', 'Work: clients, projects, pipeline'], ['life', 'Life: tasks, people, projects, notes'], ['habits', 'Habits'], ['journal', 'Journal']].map(([k, l]) => html`<div><${M.Toggle} on=${(st.nav || {})[k] !== false} onChange=${(v) => set({ nav: { ...(st.nav || {}), [k]: v } })} label=${l} /></div>`)}
        <//>

        <${Card} title="Learned routines" icon="repeat" color="var(--habit)">
          <p class="muted sm">Meridian watches what you repeat and offers to schedule it. Routines it added are marked Auto. You can edit or delete any of them.</p>
          ${S.all('task').filter((t) => t.auto && !t.done).map((t) => html`<${TaskRow} t=${t} showDate />`)}
          ${Object.keys(st.dismissed || {}).length > 0 && html`<button class="btn ghost sm" onClick=${() => set({ dismissed: {} })}>Show dismissed suggestions again (${Object.keys(st.dismissed).length})</button>`}
        <//>

        <${Card} title="Your data" icon="cloud" color="var(--work)">
          <p><b>${S.mode === 'demo' ? 'Sample data: nothing is saved yet.' : SYNC[S.sync] || SYNC.local}</b></p>
          <div class="row2 wrapr">
            <button class="btn ghost sm" onClick=${copy}><${Icon} n="copy" s=${15} />Copy backup</button>
            ${M.platform.canDownload() && html`<button class="btn ghost sm" onClick=${() => M.platform.download(`meridian-backup-${today()}.json`, S.exportJSON())}><${Icon} n="download" s=${15} />Download backup</button>`}
          </div>
          <details><summary>Restore from a backup</summary>
            <textarea class="in" rows="4" placeholder="Paste a Meridian backup here" value=${imp} onInput=${(e) => setImp(e.target.value)}></textarea>
            <div class="row2"><input type="file" accept=".json,application/json" aria-label="Backup file" onChange=${async (e) => { const f = e.target.files[0]; if (f) setImp(await f.text()); }} /><button class="btn ink sm" disabled=${!imp.trim()} onClick=${() => { try { const n = S.importJSON(imp); setImp(''); ui.toast(`Restored ${plural(n, 'item')}`); } catch (er) { ui.toast(`That doesn't look like a backup: ${er.message}`); } }}>Restore</button></div>
          </details>
          <div class="row2 wrapr">
            ${S.mode === 'demo' ? html`<button class="btn ink sm" onClick=${() => S.start(false)}>Start fresh</button>` : html`<button class="btn ghost sm" onClick=${() => { S.loadSamples(); ui.toast('Sample data added'); }}>Add sample data</button>`}
            ${S.mode === 'live' && (confirmWipe ? html`<span class="muted sm">Delete everything?</span><button class="btn danger sm" onClick=${() => { S.wipe(); setConfirmWipe(false); ui.toast('Everything cleared'); }}>Yes, delete all</button><button class="btn ghost sm" onClick=${() => setConfirmWipe(false)}>Cancel</button>` : html`<button class="btn ghost sm" onClick=${() => setConfirmWipe(true)}><${Icon} n="trash" s=${15} />Clear all data</button>`)}
          </div>
        <//>

        <${Card} title="Install Meridian" icon="download" color="var(--event)">
          ${inst === 'available' && html`<p><button class="btn ink sm" onClick=${() => M.platform.desktop.install.request().then((r) => setInst(r === 'installed' ? 'installed' : inst)).catch(() => {})}><${Icon} n="download" s=${15} />Install as a desktop app</button></p>`}
          ${inst === 'installed' && M.platform.desktop && M.platform.desktop.install.open && !M.platform.desktop.window && html`<p><button class="btn ghost sm" onClick=${() => M.platform.desktop.install.open().catch(() => {})}>Open the desktop app</button></p>`}
          ${M.platform.pwaPrompt && html`<p><button class="btn ink sm" onClick=${() => M.platform.pwaInstall()}><${Icon} n="download" s=${15} />Install app</button></p>`}
          <ul class="tips">
            <li><b>Phone:</b> open Meridian in the Claude app any time, or in Safari or Chrome choose Share or the menu, then Add to Home Screen.</li>
            <li><b>Desktop:</b> in the Claude desktop app use Install as app for its own window, dock icon and notifications.</li>
            <li><b>Shortcuts:</b> N to add anything, Ctrl or Cmd + K to search, Esc to close.</li>
          </ul>
        <//>
      </div>
    </div>`;
  }
  M.Prefs = Prefs;
})();
