/* Meridian brain: calendar aggregation, pattern detection, nudges, reminders, Ask Claude. */
(function () {
  const M = window.M;
  const S = M.store;
  const { today, addDays, diffDays, dow, occursOn, nextOccurrence, norm, fmtTime, relDay, plural, mins, nowHM } = M;

  const COLORS = { work: 'var(--work)', personal: 'var(--life)', event: 'var(--event)', lead: 'var(--lead)', habit: 'var(--habit)', journal: 'var(--journal)', people: 'var(--people)', note: 'var(--note)' };
  M.COLORS = COLORS;
  M.areaColor = (area) => {
    if (area === 'work') return COLORS.work;
    if (!area || area === 'personal') return COLORS.personal;
    const sp = (S.st().spaces || []).find((x) => x.id === area);
    return sp ? sp.color : COLORS.personal;
  };
  M.areaLabel = (area) => {
    if (area === 'work') return 'Work';
    if (!area || area === 'personal') return 'Personal';
    const sp = (S.st().spaces || []).find((x) => x.id === area);
    return sp ? sp.name : 'Personal';
  };

  /* ---------- tasks ---------- */
  const openTasks = () => S.all('task').filter((t) => !t.done);
  M.tasksDueBy = (d) => openTasks().filter((t) => t.date && t.date <= d);
  M.sortTasks = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time ? 0 : 1) - (b.time ? 0 : 1) || (a.time || '').localeCompare(b.time || '') || (b.priority || 0) - (a.priority || 0) || (a.createdAt || 0) - (b.createdAt || 0);
  M.projectProgress = (pid) => {
    const ts = S.all('task').filter((t) => t.projectId === pid || (t.links || []).includes(pid));
    const done = ts.filter((t) => t.done).length;
    return { total: ts.length, done, pct: ts.length ? Math.round((done / ts.length) * 100) : 0, open: ts.filter((t) => !t.done).sort(M.sortTasks) };
  };
  M.clientOf = (it) => {
    if (!it) return null;
    if (it.clientId) return S.get(it.clientId);
    if (it.projectId) { const p = S.get(it.projectId); if (p && p.clientId) return S.get(p.clientId); }
    return null;
  };
  M.habitDue = (h, d) => !h.archived && (h.days || [0, 1, 2, 3, 4, 5, 6]).includes(dow(d));
  M.streak = (h) => {
    let n = 0, d = today();
    if (!h.log[d]) d = addDays(d, -1);
    for (let i = 0; i < 400; i++) {
      if (h.log[d]) n++;
      else if (M.habitDue(h, d)) break;
      d = addDays(d, -1);
    }
    return n;
  };
  M.habitRate = (h, days = 30) => {
    let due = 0, done = 0;
    for (let i = 0; i < days; i++) { const d = addDays(today(), -i); if (M.habitDue(h, d)) { due++; if (h.log[d]) done++; } }
    return due ? Math.round((done / due) * 100) : 0;
  };
  M.weekOutreach = () => {
    const ws = M.startOfWeek(today(), S.st().weekStart ?? 1);
    let n = 0;
    for (const l of S.all('lead')) {
      for (const t of l.touches || []) if (t.date >= ws) n++;
    }
    return n;
  };

  /* ---------- calendar entries for a day ---------- */
  M.entriesOn = (d, layers) => {
    const L = layers || { tasks: 1, events: 1, work: 1, personal: 1, deadlines: 1, leads: 1, birthdays: 1 };
    const T = today();
    const out = [];
    const areaOk = (a) => (a === 'work' ? L.work : L.personal);
    if (L.tasks) for (const t of S.all('task')) {
      if (!areaOk(t.area)) continue;
      let hit = t.date === d;
      let ghost = false;
      if (!hit && t.repeat && t.date && d > t.date && occursOn(t.repeat, t.repeatStart || t.date, d)) { hit = true; ghost = true; }
      if (!hit && t.repeat && (t.log || []).includes(d)) { out.push({ id: t.id, type: 'task', title: t.title, time: t.time, color: M.areaColor(t.area), icon: M.KINDS[t.kind || 'todo'].icon, done: true }); continue; }
      if (!hit && t.done && t.doneAt === d && t.date !== d) hit = true;
      if (hit) out.push({ id: t.id, type: 'task', title: t.title, time: t.time, color: M.areaColor(t.area), icon: M.KINDS[t.kind || 'todo'].icon, done: !!t.done && !ghost, ghost, overdue: !t.done && t.date < T && d === t.date });
    }
    if (L.events) for (const e of S.all('event')) {
      if (!areaOk(e.area)) continue;
      const end = e.endDate || e.date;
      if (e.date <= d && d <= end) out.push({ id: e.id, type: 'event', title: e.title, time: d === e.date ? e.time : null, color: 'var(--event)', icon: 'calendar', span: e.endDate ? (d === e.date ? 'start' : d === end ? 'end' : 'mid') : null });
    }
    if (L.deadlines) for (const p of S.all('project')) if (p.due === d && p.status !== 'done' && areaOk(p.area)) out.push({ id: p.id, type: 'project', title: `Due: ${p.name}`, color: p.area === 'work' ? 'var(--work)' : 'var(--life)', icon: 'flag' });
    if (L.leads && L.work) for (const l of S.all('lead')) if (l.followUp === d && M.OPEN_STAGES.includes(l.stage)) out.push({ id: l.id, type: 'lead', title: `Follow up: ${l.company || l.name}`, color: 'var(--lead)', icon: 'trend' });
    if (L.birthdays) for (const p of S.all('person')) if (p.birthday && p.birthday.slice(5) === d.slice(5)) out.push({ id: p.id, type: 'person', title: `${p.name.split(' ')[0]}'s birthday`, color: 'var(--people)', icon: 'gift' });
    out.sort((a, b) => (a.time ? 0 : 1) - (b.time ? 0 : 1) || (a.time || '').localeCompare(b.time || ''));
    return out;
  };

  /* ---------- suggestions (patterns + nudges) ---------- */
  const dismissed = (id) => { const u = (S.st().dismissed || {})[id]; return u && u >= today(); };
  M.dismiss = (id, days) => {
    const st = S.st();
    const until = days >= 9999 ? '9999-12-31' : addDays(today(), days || 3);
    S.setSettings({ dismissed: { ...(st.dismissed || {}), [id]: until } });
  };
  const linkedTo = (id) => S.all('task').filter((t) => !t.done && (t.personId === id || t.eventId === id || t.leadId === id || t.projectId === id || (t.links || []).includes(id)));

  function detectPatterns() {
    const groups = {};
    for (const t of S.all('task')) {
      if (!t.done || !t.doneAt || t.repeat) continue;
      const k = norm(t.title);
      if (!k) continue;
      (groups[k] = groups[k] || { title: t.title, task: t, dates: new Set() }).dates.add(t.doneAt);
    }
    const out = [];
    const recurring = new Set(S.all('task').filter((t) => t.repeat).map((t) => norm(t.title)));
    for (const k in groups) {
      const g = groups[k];
      const ds = [...g.dates].sort();
      if (ds.length < 3 || recurring.has(k)) continue;
      if (diffDays(today(), ds[ds.length - 1]) > 45) continue;
      const gaps = ds.slice(1).map((d, i) => diffDays(d, ds[i])).sort((a, b) => a - b);
      const med = gaps[Math.floor(gaps.length / 2)];
      const dows = ds.map(dow);
      const top = [0, 1, 2, 3, 4, 5, 6].map((w) => [w, dows.filter((x) => x === w).length]).sort((a, b) => b[1] - a[1])[0];
      let rep = null;
      if (med <= 1) rep = { freq: 'daily' };
      else if (med >= 6 && med <= 8 && top[1] / ds.length >= 0.6) rep = { freq: 'weekly', days: [top[0]] };
      else if (med >= 2 && med <= 10) rep = { freq: 'every', n: med };
      else if (med >= 13 && med <= 16) rep = { freq: 'every', n: 14 };
      else if (med >= 27 && med <= 33) rep = { freq: 'monthly' };
      if (rep) out.push({ key: k, title: g.title, sample: g.task, count: ds.length, rep });
    }
    return out;
  }
  M.detectPatterns = detectPatterns;

  M.suggestions = () => {
    const T = today();
    const st = S.st();
    const out = [];
    const add = (s) => { if (!dismissed(s.id)) out.push(s); };

    // routines learned from what you keep doing
    for (const p of detectPatterns()) {
      const first = M.firstOccurrence(p.rep, T);
      add({
        id: `pat:${p.key}`, icon: 'repeat', color: 'var(--habit)', forever: true,
        title: `Make “${p.title}” a routine?`,
        detail: `Done ${p.count} times lately, roughly ${M.repeatLabel(p.rep).replace(/^\w/, (c) => c.toLowerCase())}. Meridian can schedule it for you.`,
        action: { label: 'Make it a routine', run: () => S.add('task', { title: p.title, kind: p.sample.kind, area: p.sample.area, repeat: p.rep, repeatStart: first, date: first, auto: true }) },
      });
    }
    // keep in touch
    for (const p of S.all('person')) {
      if (!p.cadence) continue;
      const since = p.lastContact ? diffDays(T, p.lastContact) : 999;
      if (since < p.cadence) continue;
      if (linkedTo(p.id).some((t) => t.kind === 'call' && (!t.date || diffDays(t.date, T) <= 3))) continue;
      add({
        id: `touch:${p.id}`, icon: 'phone', color: 'var(--people)', open: p.id,
        title: `Call ${p.name.split(' ')[0]}`,
        detail: p.lastContact ? `Last spoke ${M.ago(p.lastContact)}. You like to catch up every ${plural(p.cadence, 'day')}.` : 'No calls logged yet.',
        action: { label: 'Add to today', run: () => S.add('task', { title: `Call ${p.name.split(' ')[0]}`, kind: 'call', personId: p.id, date: T, area: p.relation === 'client' ? 'work' : 'personal', auto: true }) },
      });
    }
    // birthdays
    for (const p of S.all('person')) {
      if (!p.birthday) continue;
      let bd = `${T.slice(0, 4)}-${p.birthday.slice(5)}`;
      if (bd < T) bd = `${+T.slice(0, 4) + 1}-${p.birthday.slice(5)}`;
      const n = diffDays(bd, T);
      if (n > 10) continue;
      const has = linkedTo(p.id).some((t) => t.kind === 'errand' || /gift|wish|birthday/i.test(t.title));
      if (has && n > 0) continue;
      add({
        id: `bday:${p.id}:${bd}`, icon: 'gift', color: 'var(--people)', open: p.id,
        title: n === 0 ? `It's ${p.name.split(' ')[0]}'s birthday today` : `${p.name.split(' ')[0]}'s birthday is ${relDay(bd).toLowerCase() === 'tomorrow' ? 'tomorrow' : `in ${n} days`}`,
        detail: n === 0 ? 'Send a message or give them a call.' : 'Nothing planned for it yet.',
        action: n === 0
          ? { label: 'Add call', run: () => S.add('task', { title: `Wish ${p.name.split(' ')[0]} happy birthday`, kind: 'call', personId: p.id, date: T, auto: true }) }
          : { label: 'Plan a gift', run: () => S.add('task', { title: `Get a gift for ${p.name.split(' ')[0]}`, kind: 'errand', personId: p.id, date: addDays(bd, -2) < T ? T : addDays(bd, -2), auto: true }) },
      });
    }
    // events: travel bookings and gifts
    for (const e of S.all('event')) {
      const n = diffDays(e.date, T);
      if (n < 0 || n > 30) continue;
      const linked = linkedTo(e.id).concat(S.all('task').filter((t) => !t.done && (e.links || []).includes(t.id)));
      const notes = S.all('note').filter((x) => (x.links || []).includes(e.id)).map((x) => x.body).join(' ');
      const txt = linked.map((t) => t.title).join(' ').toLowerCase();
      if (/\b(trip|travel|flight|holiday|vacation|getaway|conference|wedding)\b/i.test(e.title)) {
        if (!/ticket|flight|train|bus|cab/.test(txt)) add({ id: `tix:${e.id}`, icon: 'ticket', color: 'var(--event)', open: e.id, title: `Book tickets for ${e.title}`, detail: `${relDay(e.date)}. No travel booking is linked yet.`, action: { label: 'Add booking task', run: () => S.add('task', { title: `Book tickets for ${e.title}`, kind: 'booking', eventId: e.id, date: T, auto: true }) } });
        if (!/stay|hotel|airbnb|room|hostel|accommodation/.test(txt) && (n > 0 || e.endDate)) add({ id: `stay:${e.id}`, icon: 'home', color: 'var(--event)', open: e.id, title: `Book a stay for ${e.title}`, detail: /still need to book/i.test(notes) ? 'Your trip note says the stay still needs booking.' : `${relDay(e.date)}. Nothing about a stay is planned yet.`, action: { label: 'Add booking task', run: () => S.add('task', { title: `Book a stay for ${e.title}`, kind: 'booking', eventId: e.id, date: T, auto: true }) } });
      }
      if (/\b(housewarming|birthday|wedding|anniversary|baby shower|engagement|party)\b/i.test(e.title) && n <= 10 && !/gift|present|flowers|buy/.test(txt)) {
        add({ id: `gift:${e.id}`, icon: 'gift', color: 'var(--event)', open: e.id, title: `Bring something to ${e.title}?`, detail: `${relDay(e.date)}${e.time ? ` at ${fmtTime(e.time)}` : ''}. No gift or plan linked.`, action: { label: 'Add errand', run: () => S.add('task', { title: `Pick up a gift for ${e.title}`, kind: 'errand', eventId: e.id, date: n > 1 ? addDays(e.date, -1) : T, auto: true }) } });
      }
    }
    // lead follow-ups
    for (const l of S.all('lead')) {
      if (!M.OPEN_STAGES.includes(l.stage) || !l.followUp || l.followUp > T) continue;
      if (linkedTo(l.id).some((t) => t.date && t.date <= addDays(T, 1))) continue;
      add({ id: `lead:${l.id}:${l.followUp}`, icon: 'trend', color: 'var(--lead)', open: l.id, title: `Follow up with ${l.company || l.name}`, detail: `${M.STAGES.find((s) => s.id === l.stage).label} · follow-up was due ${relDay(l.followUp).toLowerCase()}.`, action: { label: 'Add to today', run: () => S.add('task', { title: `Follow up with ${l.company || l.name}`, kind: 'todo', area: 'work', leadId: l.id, date: T, auto: true }) } });
    }
    // deadlines with open work
    for (const p of S.all('project')) {
      if (p.status === 'done' || !p.due) continue;
      const n = diffDays(p.due, T);
      if (n < 0 || n > 6) continue;
      const pr = M.projectProgress(p.id);
      if (!pr.open.length) continue;
      const c = M.clientOf(p);
      add({ id: `due:${p.id}:${p.due}`, icon: 'flag', color: p.area === 'work' ? 'var(--work)' : 'var(--life)', open: p.id, title: `${c ? `${c.name}: ` : ''}${p.name} is due ${n === 0 ? 'today' : `in ${plural(n, 'day')}`}`, detail: `${plural(pr.open.length, 'open task')} left, ${pr.pct}% done.`, action: { label: 'Open project', run: () => M.ui.open(p.id) } });
    }
    // things waiting to get fixed
    for (const t of openTasks()) {
      if (t.kind !== 'fix' || t.date) continue;
      const age = Math.floor((Date.now() - (t.createdAt || Date.now())) / 864e5);
      if (age < 7) continue;
      add({ id: `fix:${t.id}`, icon: 'wrench', color: 'var(--life)', open: t.id, title: `Still need: ${t.title.charAt(0).toLowerCase() + t.title.slice(1)}?`, detail: `On your list for ${age} days with no date.`, action: { label: 'Schedule tomorrow', run: () => S.patch(t.id, { date: addDays(T, 1) }) } });
    }
    // outreach pace (from Wednesday onward)
    const goal = st.outreachGoal || 0;
    const wd = (dow(T) - (st.weekStart ?? 1) + 7) % 7;
    if (goal && wd >= 2) {
      const n = M.weekOutreach();
      if (n < goal) add({ id: `outreach:${M.startOfWeek(T, st.weekStart ?? 1)}:${n}`, icon: 'target', color: 'var(--lead)', title: `${n} of ${goal} outreach touches this week`, detail: 'Two short messages today keeps the pipeline warm.', action: { label: 'Open pipeline', run: () => M.ui.go('pipeline') } });
    }
    return out;
  };

  /* ---------- wrap-up ---------- */
  M.wrapData = () => {
    const T = today();
    const tom = addDays(T, 1);
    return {
      open: M.tasksDueBy(T).sort(M.sortTasks),
      done: S.all('task').filter((t) => (t.done && t.doneAt === T) || (t.repeat && (t.log || []).includes(T))),
      habits: S.all('habit').filter((h) => M.habitDue(h, T) && !h.log[T]),
      journal: S.get(`j-${T}`),
      tomorrow: M.entriesOn(tom),
      nudges: M.suggestions(),
    };
  };
  M.wrapDue = () => {
    const st = S.st();
    if (st.lastWrap === today()) return false;
    if (!(st.workdays || [1, 2, 3, 4, 5]).includes(dow(today()))) return false;
    return nowHM() >= (st.wrapTime || '18:00');
  };

  /* ---------- reminders ---------- */
  const FKEY = 'meridian.fired';
  let fired = {};
  try { fired = JSON.parse(localStorage.getItem(FKEY) || '{}'); } catch (e) {}
  const markFired = (k) => {
    fired[k] = today();
    for (const x in fired) if (fired[x] < addDays(today(), -3)) delete fired[x];
    try { localStorage.setItem(FKEY, JSON.stringify(fired)); } catch (e) {}
  };
  M.checkReminders = () => {
    const T = today(), nowM = mins(nowHM());
    const due = [];
    for (const t of S.all('task')) {
      if (t.done || !t.remind || t.date !== T || !t.time) continue;
      const at = mins(t.time) - (t.remindBefore || 0);
      const k = `t:${t.id}:${T}:${t.time}`;
      if (nowM >= at && nowM - at < 120 && !fired[k]) { markFired(k); due.push({ title: t.title, body: `${M.KINDS[t.kind || 'todo'].label} at ${fmtTime(t.time)}`, id: t.id }); }
    }
    for (const e of S.all('event')) {
      if (!e.remind || e.date !== T || !e.time) continue;
      const at = mins(e.time) - 30;
      const k = `e:${e.id}:${T}:${e.time}`;
      if (nowM >= at && nowM - at < 120 && !fired[k]) { markFired(k); due.push({ title: e.title, body: `Starts at ${fmtTime(e.time)}${e.location ? ` · ${e.location}` : ''}`, id: e.id }); }
    }
    const k = `wrap:${T}`;
    if (M.wrapDue() && !fired[k] && S.mode === 'live') {
      markFired(k);
      const w = M.wrapData();
      due.push({ title: 'Time to wrap up the day', body: `${plural(w.open.length, 'thing')} still open, ${plural(w.nudges.length, 'nudge')} you might be forgetting.`, wrap: true });
    }
    return due;
  };

  /* ---------- calendar file so the phone's own calendar can alert ---------- */
  M.buildICS = () => {
    const T = today(), end = addDays(T, 60);
    const st = S.st();
    const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const d8 = (d) => d.replace(/-/g, '');
    const dt = (d, t) => `${d8(d)}T${t.replace(':', '')}00`;
    const p = (n) => String(n).padStart(2, '0');
    const n = new Date();
    const stamp = `${n.getUTCFullYear()}${p(n.getUTCMonth() + 1)}${p(n.getUTCDate())}T${p(n.getUTCHours())}${p(n.getUTCMinutes())}00Z`;
    const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const rrule = (r) => {
      if (!r) return null;
      if (r.freq === 'daily') return 'FREQ=DAILY';
      if (r.freq === 'weekdays') return 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
      if (r.freq === 'weekly') return `FREQ=WEEKLY${r.n > 1 ? `;INTERVAL=${r.n}` : ''}${(r.days || []).length ? `;BYDAY=${r.days.map((x) => BY[x]).join(',')}` : ''}`;
      if (r.freq === 'every') return `FREQ=DAILY;INTERVAL=${r.n || 1}`;
      if (r.freq === 'monthly') return 'FREQ=MONTHLY';
      if (r.freq === 'yearly') return 'FREQ=YEARLY';
      return null;
    };
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Meridian//Life planner//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Meridian'];
    const ev = ({ id, title, date, time, endDate, mins: dur = 30, desc, alarm, rule }) => {
      L.push('BEGIN:VEVENT', `UID:${id}@meridian`, `DTSTAMP:${stamp}`, `SUMMARY:${esc(title)}`);
      if (time) { L.push(`DTSTART:${dt(date, time)}`); const e = M.mins(time) + dur; L.push(`DTEND:${e < 1440 ? dt(date, M.hm(e)) : dt(date, '23:59')}`); }
      else { L.push(`DTSTART;VALUE=DATE:${d8(date)}`, `DTEND;VALUE=DATE:${d8(addDays(endDate || date, 1))}`); }
      if (rule) L.push(`RRULE:${rule}`);
      if (desc) L.push(`DESCRIPTION:${esc(desc)}`);
      if (alarm != null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, `TRIGGER:-PT${alarm}M`, 'END:VALARM');
      L.push('END:VEVENT');
    };
    for (const t of S.all('task')) {
      if (t.done || !t.date || t.date > end) continue;
      if (t.date < T && !t.repeat) continue;
      ev({ id: t.id, title: t.title, date: t.date < T ? T : t.date, time: t.time, desc: t.notes, alarm: t.time && t.remind ? t.remindBefore || 0 : null, rule: rrule(t.repeat) });
    }
    for (const e of S.all('event')) if ((e.endDate || e.date) >= T && e.date <= end) ev({ id: e.id, title: e.title, date: e.date, time: e.time, endDate: e.endDate, mins: 60, desc: [e.location, e.notes].filter(Boolean).join('\n'), alarm: e.time ? 30 : null });
    for (const p2 of S.all('person')) if (p2.birthday) {
      let bd = `${T.slice(0, 4)}-${p2.birthday.slice(5)}`;
      if (bd < T) bd = `${+T.slice(0, 4) + 1}-${p2.birthday.slice(5)}`;
      ev({ id: `bday-${p2.id}`, title: `${p2.name}'s birthday`, date: bd, rule: 'FREQ=YEARLY' });
    }
    const wd = (st.workdays || [1, 2, 3, 4, 5]).map((x) => BY[x]).join(',');
    if (wd) ev({ id: 'wrap-up', title: 'Wrap up the day in Meridian', date: T, time: st.wrapTime || '18:00', mins: 15, alarm: 0, rule: `FREQ=WEEKLY;BYDAY=${wd}`, desc: 'Check loose ends, calls and bookings you might be forgetting.' });
    L.push('END:VCALENDAR');
    return L.map((l) => (l.length > 74 ? l.match(/.{1,73}/g).join('\r\n ') : l)).join('\r\n');
  };

  /* ---------- Ask Claude what might be missing ---------- */
  M.askClaude = async (sample) => {
    const T = today();
    const lines = [];
    const fmtT = (t) => `- ${t.title} [${t.kind || 'todo'}, ${t.area === 'work' ? 'work' : 'personal'}${t.date ? `, ${t.date}` : ', no date'}${t.repeat ? `, repeats ${M.repeatLabel(t.repeat)}` : ''}]`;
    lines.push(`Today is ${M.WDL[dow(T)]} ${T}.`);
    lines.push('Open tasks:'); for (const t of openTasks().sort(M.sortTasks).slice(0, 60)) lines.push(fmtT(t));
    lines.push('Done in the last 14 days:'); for (const t of S.all('task').filter((t) => t.done && t.doneAt && diffDays(T, t.doneAt) <= 14).slice(0, 40)) lines.push(`- ${t.title} (${t.doneAt})`);
    lines.push('Upcoming events (next 30 days):'); for (const e of S.all('event').filter((e) => e.date >= T && diffDays(e.date, T) <= 30)) lines.push(`- ${e.title} on ${e.date}${e.endDate ? ` to ${e.endDate}` : ''}${e.location ? ` at ${e.location}` : ''}`);
    lines.push('People (relation, last contact, birthday):'); for (const p of S.all('person').slice(0, 40)) lines.push(`- ${p.name} (${p.relation}, last contact ${p.lastContact || 'unknown'}${p.birthday ? `, birthday ${p.birthday.slice(5)}` : ''})`);
    lines.push('Active projects:'); for (const p of S.all('project').filter((p) => p.status !== 'done')) lines.push(`- ${p.name} (${p.area}${p.due ? `, due ${p.due}` : ''})`);
    lines.push('Open sales leads:'); for (const l of S.all('lead').filter((l) => M.OPEN_STAGES.includes(l.stage))) lines.push(`- ${l.name} (${l.stage}${l.followUp ? `, follow up ${l.followUp}` : ''})`);
    const prompt = `You are a thoughtful, practical personal assistant helping someone close their workday. From the snapshot below, list up to 6 specific things they may be forgetting or should prepare for that are NOT already on their task list: calls to make, tickets or stays to book, gifts, chores, repairs, follow-ups, prep for upcoming events. Be concrete and use names and dates from the snapshot. Reply with ONLY a JSON array of objects with keys: "title" (short imperative task), "kind" (one of todo, call, errand, booking, chore, fix, visit, pay), "date" (YYYY-MM-DD or null), "why" (one short sentence).\n\n${lines.join('\n')}`;
    let val;
    if (typeof sample.json === 'function') val = await sample.json(prompt, { modelTier: 'default' });
    else { const r = await sample(prompt); const m = (r.text || '').match(/\[[\s\S]*\]/); val = m ? JSON.parse(m[0]) : []; }
    if (val && !Array.isArray(val) && Array.isArray(val.items)) val = val.items;
    return (Array.isArray(val) ? val : []).filter((x) => x && typeof x.title === 'string').slice(0, 6).map((x) => ({
      title: String(x.title).slice(0, 140), kind: M.KINDS[x.kind] ? x.kind : 'todo', date: /^\d{4}-\d{2}-\d{2}$/.test(x.date || '') ? x.date : null, why: String(x.why || '').slice(0, 200),
    }));
  };
})();
