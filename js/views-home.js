/* Meridian views: Today (with the day arc), Calendar, Wrap-up. */
(function () {
  const M = window.M;
  const S = M.store;
  const ui = M.ui;
  const { html, useState, useEffect, useRef, useLayoutEffect } = window.htmPreact;
  const { Icon, Card, Check, Avatar, Ring, Empty, TaskRow, QuickAdd, Seg } = M;
  const { today, addDays, fmt, fmtTime, relDay, plural, mins, nowHM, clamp, diffDays } = M;

  const useWidth = () => {
    const ref = useRef();
    const [w, setW] = useState(0);
    useLayoutEffect(() => {
      const el = ref.current;
      if (!el) return;
      setW(el.clientWidth);
      const ro = new ResizeObserver(() => setW(el.clientWidth));
      ro.observe(el);
      return () => ro.disconnect();
    }, []);
    return [ref, w];
  };

  /* ---------- the day arc: the sun's path with your day on it ---------- */
  function DayArc({ beads }) {
    const [ref, w] = useWidth();
    const st = S.st();
    const narrow = w < 560;
    const H = narrow ? 118 : 156;
    const A = 6 * 60, B = 23 * 60;
    const base = H - 30, cx = w / 2, rx = Math.max(10, w / 2 - (narrow ? 16 : 28)), ry = base - 16;
    const P = (m) => { const f = clamp((m - A) / (B - A), 0, 1); return [cx - rx * Math.cos(f * Math.PI), base - ry * Math.sin(f * Math.PI)]; };
    const now = mins(nowHM());
    const [nx, ny] = P(now);
    const up = now >= A && now <= B;
    const ticks = (narrow ? [6, 12, 18, 23] : [6, 9, 12, 15, 18, 21]).map((h) => h * 60);
    const ws = P(mins(st.dayStart || '09:00')), we = P(mins(st.dayEnd || '18:00'));
    const wrap = P(mins(st.wrapTime || '18:00'));
    const arc = (m) => { const [x, y] = P(m); return `M${cx - rx},${base} A${rx},${ry} 0 0 1 ${x.toFixed(1)},${y.toFixed(1)}`; };
    return html`<div class="arc" ref=${ref} style=${{ height: H }}>${w > 0 && html`<svg width=${w} height=${H} role="img" aria-label="Today's timeline along the sun's path">
      <defs><radialGradient id="glow"><stop offset="0" stop-color="var(--sun)" stop-opacity=".9"/><stop offset="1" stop-color="var(--sun)" stop-opacity="0"/></radialGradient></defs>
      <line x1="0" x2=${w} y1=${base} y2=${base} stroke="currentColor" stroke-opacity=".28"/>
      <line x1=${ws[0]} x2=${we[0]} y1=${base} y2=${base} stroke="currentColor" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>
      <text x=${(ws[0] + we[0]) / 2} y=${base - 8} text-anchor="middle" class="arc-l">${narrow ? 'work' : 'workday'}</text>
      <path d=${`M${cx - rx},${base} A${rx},${ry} 0 0 1 ${cx + rx},${base}`} fill="none" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="2 6" stroke-linecap="round" stroke-width="2"/>
      ${now > A && html`<path d=${arc(Math.min(now, B))} fill="none" stroke="currentColor" stroke-opacity=".75" stroke-width="2.5" stroke-linecap="round"/>`}
      ${ticks.map((m) => { const [x] = P(m); return html`<g><line x1=${x} x2=${x} y1=${base} y2=${base + 5} stroke="currentColor" stroke-opacity=".5"/><text x=${clamp(x, 18, w - 18)} y=${base + 20} text-anchor="middle" class="arc-t">${fmtTime(M.hm(m)).replace(':00', '')}</text></g>`; })}
      <g class="arc-wrap" transform=${`translate(${wrap[0]},${wrap[1]})`}><circle r="9" fill="none" stroke="currentColor" stroke-opacity=".8" stroke-dasharray="3 3"/><title>Wrap-up at ${fmtTime(st.wrapTime || '18:00')}</title></g>
      ${up && html`<g class="sun"><circle cx=${nx} cy=${ny} r="30" fill="url(#glow)"/><circle cx=${nx} cy=${ny} r="11" fill="var(--sun)"/></g>`}
      ${!up && html`<g transform=${`translate(${w - 42},${26})`}><circle r="12" fill="var(--sun)"/><circle cx="6" cy="-4" r="10" fill="var(--sky1)"/></g>`}
      ${beads.map((b) => { const [x, y] = P(mins(b.time)); return html`<g class="bead" onClick=${() => ui.open(b.id)} role="button" tabindex="0" aria-label=${`${fmtTime(b.time)} ${b.title}`}><circle cx=${x} cy=${y} r="13" fill="transparent"/><circle cx=${x} cy=${y} r=${b.done ? 5 : 7} fill=${b.done ? 'currentColor' : b.color} fill-opacity=${b.done ? 0.35 : 1} stroke="var(--sky-bead)" stroke-width="2.5"/><title>${fmtTime(b.time)} · ${b.title}</title></g>`; })}
    </svg>`}</div>`;
  }

  /* ---------- suggestion row ---------- */
  const Sugg = ({ s }) => html`<div class="sugg">
    <span class="sg-i" style=${{ color: s.color, background: `color-mix(in oklab, ${s.color} 14%, transparent)` }}><${Icon} n=${s.icon} s=${17} /></span>
    <div class="sg-m"><b onClick=${() => s.open && ui.open(s.open)} class=${s.open ? 'lnk' : ''}>${s.title}</b><span>${s.detail}</span>
      <div class="sg-a"><button class="btn sm ink" onClick=${() => { s.action.run(); if (s.forever) M.dismiss(s.id, 9999); if (!/^(due|outreach):/.test(s.id)) ui.toast('Done. It\u2019s on your list.'); }}>${s.action.label}</button>
      <button class="btn sm ghost" onClick=${() => M.dismiss(s.id, s.forever ? 9999 : 3)}>${s.forever ? 'No thanks' : 'Not now'}</button></div></div>
  </div>`;
  M.Sugg = Sugg;

  const MoodPick = ({ date, small }) => {
    const j = S.get(`j-${date}`);
    const set = (v) => { if (j) S.patch(j.id, { mood: v }); else S.add('journal', { id: `j-${date}`, date, mood: v, feelings: [], body: '' }); };
    return html`<div class=${`moods ${small ? 'sm' : ''}`}>${M.MOODS.map((m) => html`<button class=${j && j.mood === m.v ? 'on' : ''} style=${{ '--m': m.color }} onClick=${() => set(m.v)} aria-pressed=${!!(j && j.mood === m.v)}><i></i><span>${m.label}</span></button>`)}</div>`;
  };
  M.MoodPick = MoodPick;

  const HabitPill = ({ h, date }) => {
    const on = !!(h.log || {})[date];
    return html`<button class=${`hpill ${on ? 'on' : ''}`} style=${{ '--c': h.color }} onClick=${() => S.toggleHabit(h.id, date)} aria-pressed=${on}>
      <span class="hp-i"><${Icon} n=${on ? 'check' : h.icon} s=${16} w=${on ? 2.6 : 1.8} /></span><span class="hp-t">${h.name}${h.target ? html`<small>${h.target}</small>` : ''}</span></button>`;
  };
  M.HabitPill = HabitPill;

  /* ---------- Today ---------- */
  function Today() {
    const T = today();
    const st = S.st();
    const [showDone, setShowDone] = useState(false);
    const [allSugg, setAllSugg] = useState(false);
    const tasks = S.all('task');
    const open = tasks.filter((t) => !t.done);
    const overdue = open.filter((t) => t.date && t.date < T).sort(M.sortTasks);
    const todays = open.filter((t) => t.date === T).sort(M.sortTasks);
    const doneToday = tasks.filter((t) => (t.done && t.doneAt === T) || (t.repeat && (t.log || []).includes(T)));
    const events = S.all('event').filter((e) => e.date <= T && T <= (e.endDate || e.date));
    const timedEvents = events.filter((e) => e.time && e.date === T);
    const habits = S.all('habit').filter((h) => M.habitDue(h, T));
    const habitsDone = habits.filter((h) => h.log[T]).length;
    const sugg = M.suggestions();
    const touch = sugg.filter((s) => s.id.startsWith('touch:'));
    const rest = sugg.filter((s) => !s.id.startsWith('touch:'));
    const calls = open.filter((t) => t.kind === 'call' && t.date && t.date <= T).sort(M.sortTasks);
    const beads = [...todays.filter((t) => t.time).map((t) => ({ id: t.id, time: t.time, title: t.title, color: M.areaColor(t.area) })),
      ...doneToday.filter((t) => t.time).map((t) => ({ id: t.id, time: t.time, title: t.title, done: true })),
      ...timedEvents.map((e) => ({ id: e.id, time: e.time, title: e.title, color: 'var(--event)' }))];
    const nowT = nowHM();
    const next = [...todays.filter((t) => t.time && t.time >= nowT), ...timedEvents.filter((e) => e.time >= nowT)].sort((a, b) => a.time.localeCompare(b.time))[0];
    const h = new Date().getHours();
    const hello = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night';
    const totalToday = todays.length + overdue.length + doneToday.length;
    const j = S.get(`j-${T}`);
    const scheduled = [...todays.filter((t) => t.time), ...timedEvents.map((e) => ({ ...e, _ev: true }))].sort((a, b) => a.time.localeCompare(b.time));
    const anytime = todays.filter((t) => !t.time);
    const allDay = events.filter((e) => !e.time || e.date !== T);
    const week = [];
    for (let i = 1; i <= 7; i++) { const d = addDays(T, i); const es = M.entriesOn(d).filter((e) => !e.done); if (es.length) week.push([d, es]); }

    const EvRow = ({ e }) => html`<div class="row ev" onClick=${() => ui.open(e.id)} role="button" tabindex="0"><span class="ev-i"><${Icon} n="calendar" s=${16} /></span><div class="row-m"><div class="row-t">${e.title}</div><div class="row-s">${e.location && html`<span class="meta"><${Icon} n="pin" s=${13} />${e.location}</span>`}${e.endDate && html`<span class="meta">until ${relDay(e.endDate)}</span>`}</div></div><div class="row-r"><span class="tm">${e.time && e.date === T ? fmtTime(e.time) : 'All day'}</span></div></div>`;

    return html`<div class="view today">
      <section class="hero sky">
        <div class="hero-top">
          <div class="hero-t">
            <p class="hello">${hello}${st.name ? `, ${st.name}` : ''}</p>
            <h1>${fmt(T, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
            <p class="sum">${open.filter((t) => t.date && t.date <= T).length ? `${plural(todays.length + overdue.length, 'thing')} on today` : 'Nothing left for today'}${overdue.length ? ` (${overdue.length} carried over)` : ''} · wrap-up at ${fmtTime(st.wrapTime || '18:00')}</p>
          </div>
          <div class="hero-s">
            <div class="stat"><${Ring} pct=${totalToday ? (doneToday.length / totalToday) * 100 : 0} size=${50} color="var(--sky-ink)"><b>${doneToday.length}</b><//><span>of ${totalToday} done</span></div>
            <div class="stat"><${Ring} pct=${habits.length ? (habitsDone / habits.length) * 100 : 0} size=${50} color="var(--sky-ink)"><b>${habitsDone}</b><//><span>of ${habits.length} rituals</span></div>
            <button class="stat next" onClick=${() => next && ui.open(next.id)} disabled=${!next}><span class="nx-l">Next up</span><b>${next ? next.title : 'Nothing timed'}</b><span>${next ? fmtTime(next.time) : 'Rest of the day is open'}</span></button>
          </div>
        </div>
        <${DayArc} beads=${beads} />
      </section>

      ${S.mode === 'demo' && html`<div class="demo"><div><b>This is a sample life, so you can see Meridian working.</b><span>Nothing is saved until you choose how to start.</span></div><div class="demo-a"><button class="btn ghost" onClick=${() => { S.start(true); ui.set({ welcome: true }); }}>Keep the samples</button><button class="btn ink" onClick=${() => { S.start(false); ui.set({ welcome: true }); }}>Start fresh</button></div></div>`}

      <div class="tgrid">
        <div class="col">
          <${Card} title="Today" icon="sun" color="var(--life)" action=${html`<button class="btn sm ghost" onClick=${() => ui.go('calendar')}>Calendar<${Icon} n="right" s=${14} /></button>`}>
            ${overdue.length > 0 && html`<div class="grp"><div class="grp-h late"><span>Carried over</span><button class="lnk sm" onClick=${() => { overdue.forEach((t) => S.patch(t.id, { date: T })); ui.toast(`Moved ${plural(overdue.length, 'task')} to today`); }}>Move all to today</button></div>${overdue.map((t) => html`<${TaskRow} t=${t} showDate />`)}</div>`}
            ${(scheduled.length > 0 || allDay.length > 0) && html`<div class="grp"><div class="grp-h"><span>Scheduled</span></div>${allDay.map((e) => html`<${EvRow} e=${e} />`)}${scheduled.map((x) => (x._ev ? html`<${EvRow} e=${x} />` : html`<${TaskRow} t=${x} />`))}</div>`}
            <div class="grp"><div class="grp-h"><span>Any time today</span></div>${anytime.map((t) => html`<${TaskRow} t=${t} />`)}${!anytime.length && !scheduled.length && !overdue.length ? html`<${Empty} icon="sun" title="A clear day" text="Add something below, or enjoy it." />` : ''}</div>
            <${QuickAdd} ph="Add to today: “pick up parcel 6pm”" fields=${{ date: T, area: 'personal' }} />
            ${doneToday.length > 0 && html`<button class="lnk sm donebtn" onClick=${() => setShowDone(!showDone)}>${showDone ? 'Hide' : 'Show'} ${plural(doneToday.length, 'thing')} done today</button>${showDone && doneToday.map((t) => html`<${TaskRow} t=${{ ...t, done: true }} />`)}`}
          <//>
          <${Card} title="Coming up" icon="calendar" color="var(--event)">
            ${week.length ? html`<div class="week">${week.map(([d, es]) => html`<div class="wk-d"><button class="wk-h" onClick=${() => { ui.set({ calSel: d, calMonth: d.slice(0, 7) }); ui.go('calendar'); }}><b>${relDay(d)}</b><span>${fmt(d, { day: 'numeric', month: 'short' })}</span></button><ul>${es.slice(0, 5).map((e) => html`<li onClick=${() => ui.open(e.id)}><i style=${{ background: e.color }}></i><span class="tm">${e.time ? fmtTime(e.time) : ''}</span>${e.title}${e.ghost ? html`<${Icon} n="repeat" s=${12} />` : ''}</li>`)}${es.length > 5 && html`<li class="muted">+${es.length - 5} more</li>`}</ul></div>`)}</div>` : html`<${Empty} icon="calendar" title="A quiet week ahead" />`}
          <//>
        </div>
        <div class="col">
          ${rest.length > 0 && html`<${Card} title="You might be forgetting" icon="sparkles" color="var(--lead)" cls="sg-card">
            ${(allSugg ? rest : rest.slice(0, 4)).map((s) => html`<${Sugg} s=${s} key=${s.id} />`)}
            ${rest.length > 4 && html`<button class="lnk sm" onClick=${() => setAllSugg(!allSugg)}>${allSugg ? 'Show fewer' : `Show all ${rest.length}`}</button>`}
          <//>`}
          <${Card} title="Calls to make" icon="phone" color="var(--people)" action=${html`<button class="btn sm ghost" onClick=${() => ui.go('people')}>People<${Icon} n="right" s=${14} /></button>`}>
            ${calls.map((t) => html`<${TaskRow} t=${t} />`)}
            ${touch.map((s) => { const p = S.get(s.open); return html`<div class="prow"><${Avatar} name=${p.name} size=${34} /><div class="row-m" onClick=${() => ui.open(p.id)}><div class="row-t">${p.name}</div><div class="row-s"><span class="meta">Last spoke ${M.ago(p.lastContact)}</span></div></div><button class="btn sm ghost" onClick=${() => { S.logCall(p.id); ui.toast(`Logged a call with ${p.name.split(' ')[0]}`); }}>Called</button><button class="btn sm ink" onClick=${() => { s.action.run(); ui.toast('Added to today'); }}>Plan</button></div>`; })}
            ${!calls.length && !touch.length && html`<${Empty} icon="phone" title="Everyone's caught up" />`}
          <//>
          <${Card} title="Rituals" icon="leaf" color="var(--habit)" action=${html`<button class="btn sm ghost" onClick=${() => ui.go('habits')}>Habits<${Icon} n="right" s=${14} /></button>`}>
            <div class="hpills">${habits.map((h) => html`<${HabitPill} h=${h} date=${T} />`)}</div>
            ${!habits.length && html`<${Empty} icon="leaf" title="No rituals today" action=${html`<button class="btn sm ink" onClick=${() => ui.create('habit', {})}>Add a habit</button>`} />`}
          <//>
          <${Card} title="Journal" icon="book" color="var(--journal)">
            <p class="muted sm">${j && j.body ? `“${j.body.slice(0, 120)}${j.body.length > 120 ? '…' : ''}”` : "How is today feeling?"}</p>
            <${MoodPick} date=${T} small />
            <button class="btn sm ghost" onClick=${() => { ui.set({ journalDate: T }); ui.go('journal'); }}><${Icon} n="pen" s=${15} />${j && j.body ? 'Keep writing' : 'Write a few lines'}</button>
          <//>
          <${Card} cls="wrapcard">
            <div class="wc"><span class="wc-i"><${Icon} n="sunset" s=${22} /></span><div><b>End-of-day wrap-up</b><span>${st.lastWrap === T ? 'Done for today. Nice.' : `Opens at ${fmtTime(st.wrapTime || '18:00')}: loose ends, calls, bookings, tomorrow.`}</span></div><button class="btn sm ink" onClick=${() => ui.set({ wrap: true })}>Wrap up</button></div>
          <//>
        </div>
      </div>
    </div>`;
  }
  M.Today = Today;

  /* ---------- Calendar ---------- */
  const LAYERS = [['tasks', 'Tasks'], ['events', 'Events'], ['work', 'Work'], ['personal', 'Personal'], ['deadlines', 'Deadlines'], ['leads', 'Follow-ups'], ['birthdays', 'Birthdays']];
  function Calendar() {
    const T = today();
    const st = S.st();
    const ws = st.weekStart ?? 1;
    const L = ui.layers;
    const sel = ui.calSel;
    const view = ui.calView;
    const [y, m] = ui.calMonth.split('-').map(Number);
    const first = `${ui.calMonth}-01`;
    const gStart = M.startOfWeek(first, ws);
    const rows = Math.ceil((diffDays(first, gStart) + M.daysInMonth(y, m - 1)) / 7);
    const days = Array.from({ length: rows * 7 }, (_, i) => addDays(gStart, i));
    const shift = (n) => {
      if (view === 'month') { const d = M.addMonths(first, n); ui.set({ calMonth: d.slice(0, 7) }); }
      else { const d = addDays(sel, n * 7); ui.set({ calSel: d, calMonth: d.slice(0, 7) }); }
    };
    const title = view === 'month' ? M.parseYmd(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : `Week of ${fmt(M.startOfWeek(sel, ws), { day: 'numeric', month: 'long' })}`;
    const habits = S.all('habit');
    const ribbon = (d) => { const due = habits.filter((h) => M.habitDue(h, d)); return due.length && d <= T ? due.filter((h) => h.log[d]).length / due.length : 0; };
    const wk = Array.from({ length: 7 }, (_, i) => addDays(M.startOfWeek(sel, ws), i));
    const pick = (d) => ui.set({ calSel: d, calMonth: d.slice(0, 7) });
    return html`<div class="view cal">
      <header class="vh"><h1>${title}</h1>
        <div class="vh-a"><div class="nav3"><button class="icon-btn" aria-label="Previous" onClick=${() => shift(-1)}><${Icon} n="left" /></button><button class="btn sm ghost" onClick=${() => ui.set({ calSel: T, calMonth: T.slice(0, 7) })}>Today</button><button class="icon-btn" aria-label="Next" onClick=${() => shift(1)}><${Icon} n="right" /></button></div>
        <${Seg} small value=${view} onChange=${(v) => ui.set({ calView: v })} options=${[{ v: 'month', label: 'Month' }, { v: 'week', label: 'Week' }]} />
        <button class="btn sm ink" onClick=${() => ui.set({ capture: { k: Date.now(), type: 'event', typeLocked: true, text: sel !== T ? `on ${fmt(sel, { day: 'numeric', month: 'short' })} ` : '' } })}><${Icon} n="plus" s=${15} />Event</button></div>
      </header>
      <div class="layers">${LAYERS.map(([k, l]) => html`<button class=${`lay ${L[k] ? 'on' : ''}`} aria-pressed=${!!L[k]} onClick=${() => ui.set({ layers: { ...L, [k]: L[k] ? 0 : 1 } })}>${l}</button>`)}</div>
      <div class="cal-wrap">
        ${view === 'month' ? html`<div class="month">
          <div class="mhead">${Array.from({ length: 7 }, (_, i) => html`<span>${M.WDS[(ws + i) % 7]}</span>`)}</div>
          <div class="mgrid" style=${{ gridTemplateRows: `repeat(${rows}, minmax(0,1fr))` }}>${days.map((d) => {
            const es = M.entriesOn(d, L);
            const j = S.get(`j-${d}`);
            const mood = j && j.mood && M.MOODS[j.mood - 1];
            const rb = ribbon(d);
            return html`<button class=${`mc ${d.slice(0, 7) !== ui.calMonth ? 'out' : ''} ${d === T ? 'is-today' : ''} ${d === sel ? 'sel' : ''} ${d < T ? 'past' : ''}`} onClick=${() => pick(d)} aria-label=${`${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${plural(es.length, 'item')}`}>
              <span class="mc-h"><b>${+d.slice(8)}</b>${mood && html`<i class="mood" style=${{ background: mood.color }} title=${`Mood: ${mood.label}`}></i>`}</span>
              <span class="mc-e">${es.slice(0, 3).map((e) => html`<span class=${`ent ${e.done ? 'dn' : ''} ${e.span ? `sp-${e.span}` : ''}`} style=${{ '--c': e.color }}>${e.time && html`<em>${fmtTime(e.time).replace(' ', '')}</em>`}${e.title}</span>`)}${es.length > 3 && html`<span class="more">+${es.length - 3}</span>`}</span>
              <span class="dots">${es.slice(0, 5).map((e) => html`<i style=${{ background: e.color }}></i>`)}</span>
              ${rb > 0 && html`<span class="rib" style=${{ width: `${rb * 100}%` }}></span>`}
            </button>`;
          })}</div>
        </div>` : html`<div class="weekv">${wk.map((d) => { const es = M.entriesOn(d, L); return html`<div class=${`wd ${d === T ? 'is-today' : ''} ${d === sel ? 'sel' : ''}`}><button class="wd-h" onClick=${() => pick(d)}><span>${M.WDS[M.dow(d)]}</span><b>${+d.slice(8)}</b></button>
          <div class="wd-l">${es.map((e) => html`<button class=${`we ${e.done ? 'dn' : ''}`} style=${{ '--c': e.color }} onClick=${() => ui.open(e.id)}><span class="tm">${e.time ? fmtTime(e.time) : ''}</span>${e.title}</button>`)}${!es.length && html`<span class="muted sm">Free</span>`}</div></div>`; })}</div>`}
        <${DayPanel} d=${sel} L=${L} />
      </div>
    </div>`;
  }
  M.Calendar = Calendar;

  function DayPanel({ d, L }) {
    const T = today();
    const es = M.entriesOn(d, L);
    const j = S.get(`j-${d}`);
    const habits = S.all('habit').filter((h) => M.habitDue(h, d));
    return html`<aside class="daypanel">
      <h2>${relDay(d)}<small>${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</small></h2>
      <div class="dp-l">${es.map((e) => {
        const it = S.get(e.id);
        if (e.type === 'task' && it && !e.ghost) return html`<${TaskRow} t=${it} hideArea />`;
        return html`<div class="row" onClick=${() => ui.open(e.id)} role="button" tabindex="0"><span class="ev-i" style=${{ color: e.color }}><${Icon} n=${e.icon} s=${16} /></span><div class="row-m"><div class="row-t">${e.title}</div>${e.ghost && html`<div class="row-s"><span class="meta"><${Icon} n="repeat" s=${13} />Repeats</span></div>`}</div><div class="row-r"><span class="tm">${e.time ? fmtTime(e.time) : ''}</span></div></div>`;
      })}${!es.length && html`<p class="muted">Nothing planned.</p>`}</div>
      <${QuickAdd} ph=${`Add to ${relDay(d).toLowerCase() === 'today' ? 'today' : fmt(d, { day: 'numeric', month: 'short' })}`} fields=${{ date: d, area: 'personal' }} />
      ${d <= T && habits.length > 0 && html`<div class="dp-sec"><h4>Rituals</h4><div class="hpills sm">${habits.map((h) => html`<${HabitPill} h=${h} date=${d} />`)}</div></div>`}
      <div class="dp-sec"><h4>Journal</h4>${j ? html`<button class="jmini" onClick=${() => { ui.set({ journalDate: d }); ui.go('journal'); }}><i style=${{ background: j.mood ? M.MOODS[j.mood - 1].color : 'var(--line)' }}></i><span>${j.body ? j.body.slice(0, 110) : j.mood ? M.MOODS[j.mood - 1].label : 'Entry'}</span></button>` : d <= T ? html`<button class="btn sm ghost" onClick=${() => { ui.set({ journalDate: d }); ui.go('journal'); }}><${Icon} n="pen" s=${15} />Write about this day</button>` : html`<span class="muted sm">Not yet written.</span>`}</div>
    </aside>`;
  }

  /* ---------- Wrap-up ---------- */
  function Wrap() {
    const [ai, setAi] = useState({ state: 'idle', items: [] });
    const [line, setLine] = useState('');
    useEffect(() => { if (!ui.wrap) { setAi({ state: 'idle', items: [] }); setLine(''); } }, [ui.wrap]);
    if (!ui.wrap) return null;
    const T = today(), tom = addDays(T, 1);
    const w = M.wrapData();
    const close = () => ui.set({ wrap: false });
    const finish = () => {
      if (line.trim()) { const j = S.get(`j-${T}`); if (j) S.patch(j.id, { body: j.body ? `${j.body}\n${line.trim()}` : line.trim() }); else S.add('journal', { id: `j-${T}`, date: T, body: line.trim(), feelings: [] }); }
      S.setSettings({ lastWrap: T });
      ui.set({ wrap: false });
      ui.toast('Day closed. Enjoy your evening.');
    };
    const ask = async () => {
      const sample = M.platform && M.platform.sample;
      if (!sample) return;
      setAi({ state: 'loading', items: [] });
      try { setAi({ state: 'done', items: await M.askClaude(sample) }); }
      catch (e) { setAi({ state: e && e.code === 'not_granted' ? 'denied' : 'error', items: [], msg: (e && e.message) || '' }); }
    };
    return html`<div class="scrim wr-s" onClick=${close}></div>
    <div class="wrap" role="dialog" aria-label="Wrap up the day">
      <header class="wrap-h" data-sky="dusk"><div><p class="hello">${fmt(T, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>Close the day</h1><p class="sum">${plural(w.done.length, 'thing')} done. Here's what's open and what you might be forgetting.</p></div><button class="icon-btn" aria-label="Close" onClick=${close}><${Icon} n="x" /></button></header>
      <div class="wrap-b">
        <section><h3>Still open <span class="muted">${w.open.length}</span></h3>
          ${w.open.map((t) => html`<div class="wrow"><${TaskRow} t=${t} showDate /><button class="btn sm ghost" onClick=${() => S.patch(t.id, { date: tom })}>Tomorrow</button></div>`)}
          ${w.open.length > 1 && html`<button class="lnk sm" onClick=${() => { w.open.forEach((t) => S.patch(t.id, { date: tom })); ui.toast(`Moved ${plural(w.open.length, 'task')} to tomorrow`); }}>Move all to tomorrow</button>`}
          ${!w.open.length && html`<p class="muted">Everything for today is done.</p>`}
        </section>
        <section><h3>You might be forgetting</h3>
          ${w.nudges.map((s) => html`<${M.Sugg} s=${s} key=${s.id} />`)}
          ${!w.nudges.length && html`<p class="muted">Nothing slipping through right now.</p>`}
          ${M.platform && M.platform.sample && html`<div class="ai">
            ${ai.state === 'idle' && html`<button class="btn ghost" onClick=${ask}><${Icon} n="sparkles" s=${16} />Ask Claude to look for anything else</button>`}
            ${ai.state === 'loading' && html`<p class="muted">Claude is reading your tasks, events and people…</p>`}
            ${ai.state === 'denied' && html`<p class="muted">Claude wasn't allowed to help here. You can allow it next time.</p>`}
            ${ai.state === 'error' && html`<p class="muted">Couldn't reach Claude just now. ${ai.msg}</p>`}
            ${ai.state === 'done' && (ai.items.length ? ai.items.map((x, i) => html`<div class="sugg" key=${i}><span class="sg-i" style=${{ color: 'var(--lead)' }}><${Icon} n=${M.KINDS[x.kind].icon} s=${17} /></span><div class="sg-m"><b>${x.title}</b><span>${x.why}</span><div class="sg-a">${x.added ? html`<span class="muted sm">Added</span>` : html`<button class="btn sm ink" onClick=${() => { S.add('task', { title: x.title, kind: x.kind, date: x.date || tom, auto: true }); setAi({ ...ai, items: ai.items.map((y, k) => (k === i ? { ...y, added: true } : y)) }); }}>Add${x.date ? ` for ${relDay(x.date)}` : ' for tomorrow'}</button>`}</div></div></div>`) : html`<p class="muted">Claude didn't spot anything else.</p>`)}
            <p class="muted sm">Claude sees task titles, events, people's names and dates, never your journal.</p>
          </div>`}
        </section>
        ${w.habits.length > 0 && html`<section><h3>Rituals left today</h3><div class="hpills">${w.habits.map((h) => html`<${HabitPill} h=${h} date=${T} />`)}</div></section>`}
        <section><h3>Tomorrow</h3>${w.tomorrow.length ? html`<ul class="tlist">${w.tomorrow.map((e) => html`<li onClick=${() => ui.open(e.id)}><i style=${{ background: e.color }}></i><span class="tm">${e.time ? fmtTime(e.time) : ''}</span>${e.title}</li>`)}</ul>` : html`<p class="muted">Nothing planned yet.</p>`}</section>
        <section><h3>One line for your journal</h3><${MoodPick} date=${T} small /><input class="in" placeholder="What stood out today?" value=${line} onInput=${(e) => setLine(e.target.value)} /></section>
      </div>
      <footer class="wrap-f"><button class="btn ghost" onClick=${close}>Later</button><button class="btn ink" onClick=${finish}><${Icon} n="moon" s=${16} />Done for today</button></footer>
    </div>`;
  }
  M.Wrap = Wrap;
})();
