/* Meridian UI kit: icons, primitives, item drawer, capture, command palette, toasts. */
(function () {
  const M = window.M;
  const S = M.store;
  const { html, useState, useEffect, useRef, useMemo, useLayoutEffect } = window.htmPreact;
  const { today, addDays, fmtTime, relDay, fmt, initials, hashHue, plural } = M;

  /* ---------- ui state (shares the store's render tick) ---------- */
  const ui = (M.ui = {
    route: 'today', drawer: null, capture: null, palette: false, wrap: false, toasts: [], welcome: false,
    calMonth: today().slice(0, 7), calSel: today(), calView: 'month', journalDate: today(), taskList: 'today', taskKind: 'all',
    layers: { tasks: 1, events: 1, work: 1, personal: 1, deadlines: 1, leads: 1, birthdays: 1 },
  });
  ui.set = (ch) => { Object.assign(ui, ch); S.emit(); };
  ui.go = (r) => { if (location.hash.slice(1) === r) ui.set({ route: r }); else location.hash = r; };
  ui.open = (id) => ui.set({ drawer: id, palette: false });
  ui.create = (type, fields) => { const it = S.add(type, fields); ui.set({ drawer: it.id, fresh: it.id }); return it; };
  let tid = 0;
  ui.toast = (msg, action) => {
    const id = ++tid;
    ui.set({ toasts: [...ui.toasts, { id, msg, action }].slice(-3) });
    setTimeout(() => ui.set({ toasts: ui.toasts.filter((t) => t.id !== id) }), 5200);
  };
  ui.complete = (t, on = true) => {
    const next = S.toggleTask(t.id, on);
    if (on) ui.toast(next ? `Done. Next: ${relDay(next)}` : 'Done', next ? null : { label: 'Undo', run: () => S.toggleTask(t.id, false) });
  };
  ui.del = (id) => {
    const it = S.get(id);
    S.remove(id);
    ui.set({ drawer: ui.drawer === id ? null : ui.drawer });
    ui.toast(`Deleted “${S.titleOf(it)}”`, { label: 'Undo', run: () => S.restore() });
  };

  /* ---------- icons (24px grid, stroke) ---------- */
  const I = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
    briefcase: '<rect x="2.5" y="7" width="19" height="13.5" rx="2.5"/><path d="M8.5 7V5.5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2V7M2.5 13h19"/>',
    home: '<path d="M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z"/>',
    check: '<path d="M20 6.5 9.5 17 4 11.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    phone: '<path d="M21.5 16.4v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.6 4.7 2 2 0 0 1 4.6 2.5h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.6 10.3a16 16 0 0 0 5.1 5.1l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20.5v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1M16 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20.5v-1a5 5 0 0 0-3.5-4.8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    note: '<path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h5"/>',
    book: '<path d="M4 19.5V5a2.5 2.5 0 0 1 2.5-2.5H20v15H6.5A2.5 2.5 0 0 0 4 20a2.5 2.5 0 0 0 2.5 2.5H20"/>',
    flame: '<path d="M12 22a7 7 0 0 0 7-7c0-3.5-2.5-6-4-8-.4 2-1.5 3-2.5 3.5C12.8 7 11 4 8.5 2 8.5 6 5 8.5 5 15a7 7 0 0 0 7 7z"/>',
    target: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/>',
    folder: '<path d="M3 7.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-7l-2-2.5H5a2 2 0 0 0-2 2z"/>',
    bell: '<path d="M6 8.5a6 6 0 0 1 12 0c0 6.5 3 8.5 3 8.5H3s3-2 3-8.5M10.3 21a2 2 0 0 0 3.4 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1.5 14h5M9.5 8h5M17.5 16h5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    sparkles: '<path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.9L12 18.5l-1.8-5.8-5.7-1.9L10.2 9zM19 2.5v4M21 4.5h-4M5 17v3.5M6.8 18.8H3.2"/>',
    link: '<path d="M10 13.5a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10.5a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    trash: '<path d="M3.5 6h17M18.5 6v14a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V6M8.5 6V4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2"/>',
    repeat: '<path d="m17 2.5 3.5 3.5-3.5 3.5"/><path d="M3.5 11.5V10a4 4 0 0 1 4-4h13M7 21.5 3.5 18 7 14.5"/><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    ticket: '<path d="M2.5 9a3 3 0 0 1 0 6v2.5a2 2 0 0 0 2 2h15a2 2 0 0 0 2-2V15a3 3 0 0 1 0-6V6.5a2 2 0 0 0-2-2h-15a2 2 0 0 0-2 2zM14 4.5v2M14 17.5v2M14 11v2"/>',
    bag: '<path d="M5.5 7.5h13l-1 13a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5zM9 10V6a3 3 0 0 1 6 0v4"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    chores: '<path d="m3.5 6.5 2 2 3.5-3.5M3.5 15.5l2 2 3.5-3.5M12.5 7h8M12.5 16h8"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2.5 21.5c0-3 1.9-5.4 5.1-6 2.4-.5 4.9-2 5.9-3"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
    droplet: '<path d="M12 21.5a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5 12 2.5c-.5 2.5-2 4.9-4 6.5S5 12.5 5 14.5a7 7 0 0 0 7 7z"/>',
    pen: '<path d="M16.5 3.5a2.4 2.4 0 0 1 3.4 3.4L7.5 19.3 3 20.5l1.2-4.5z"/>',
    mic: '<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M18.5 10.5v1a6.5 6.5 0 0 1-13 0v-1M12 18v3.5"/>',
    inbox: '<path d="M21.5 12.5h-6l-2 3h-3l-2-3h-6"/><path d="M5.5 5.5 2.5 12.5v5a2 2 0 0 0 2 2h15a2 2 0 0 0 2-2v-5l-3-7a2 2 0 0 0-1.8-1H7.3a2 2 0 0 0-1.8 1z"/>',
    grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/>',
    trend: '<path d="M22 7 13.5 15.5l-5-5L2 17"/><path d="M16 7h6v6"/>',
    flag: '<path d="M4.5 21.5V4M4.5 15S6 13.5 10 13.5s5.5 2 9.5 2V4c-4 0-5.5-2-9.5-2S4.5 4 4.5 4"/>',
    arrow: '<path d="M5 12h14M12.5 5.5 19 12l-6.5 6.5"/>',
    sunset: '<path d="M12 9.5V3M8.5 6.5 12 3l3.5 3.5M4.9 11.9l1.4 1.4M2 18.5h2M20 18.5h2M19.1 11.9l-1.4 1.4M22 22H2M16 18.5a4 4 0 0 0-8 0"/>',
    copy: '<rect x="8.5" y="8.5" width="13" height="13" rx="2"/><path d="M15.5 8.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8.5a2 2 0 0 0 2 2h3.5"/>',
    grad: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12v5c3 2.5 9 2.5 12 0v-5M22 10v5"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    cloud: '<path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 1 0 6 16.5"/><path d="M6 16.5A2.5 2.5 0 0 0 6.5 19h11"/>',
    download: '<path d="M12 3v12.5M6.5 10l5.5 5.5 5.5-5.5M4 20.5h16"/>',
    life: '<circle cx="12" cy="12" r="9.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/><circle cx="12" cy="12" r="3"/>',
  };
  const Icon = ({ n, s = 18, w = 1.8, cls = '' }) => html`<svg class=${`ic ${cls}`} width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: I[n] || I.check }}></svg>`;
  M.Icon = Icon;

  /* ---------- primitives ---------- */
  const Check = ({ on, color, onClick, label }) => html`<button class=${`chk ${on ? 'on' : ''}`} style=${{ '--c': color || 'var(--ink)' }} aria-pressed=${!!on} aria-label=${label || (on ? 'Mark not done' : 'Mark done')} onClick=${(e) => { e.stopPropagation(); onClick && onClick(); }}><${Icon} n="check" s=${14} w=${3} /></button>`;
  const Avatar = ({ name, color, size = 32 }) => html`<span class="av" style=${{ width: size, height: size, fontSize: size * 0.38, background: color || `hsl(${hashHue(name)} 55% 62%)` }}>${initials(name)}</span>`;
  const Ring = ({ pct, size = 44, sw = 5, color = 'var(--habit)', children }) => {
    const r = (size - sw) / 2, c = 2 * Math.PI * r;
    return html`<span class="ring" style=${{ width: size, height: size }}><svg width=${size} height=${size}><circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke="var(--line)" stroke-width=${sw}/><circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${color} stroke-width=${sw} stroke-linecap="round" stroke-dasharray=${`${(c * Math.min(100, pct)) / 100} ${c}`} transform=${`rotate(-90 ${size / 2} ${size / 2})`}/></svg><span>${children}</span></span>`;
  };
  const Empty = ({ icon = 'sparkles', title, text, action }) => html`<div class="empty"><${Icon} n=${icon} s=${22} /><b>${title}</b>${text && html`<span>${text}</span>`}${action}</div>`;
  const Seg = ({ value, options, onChange, small }) => html`<div class=${`seg ${small ? 'sm' : ''}`} role="tablist">${options.map((o) => html`<button role="tab" aria-selected=${value === o.v} class=${value === o.v ? 'on' : ''} onClick=${() => onChange(o.v)}>${o.icon && html`<${Icon} n=${o.icon} s=${15} />`}${o.label}</button>`)}</div>`;
  const Card = ({ title, icon, color, action, children, cls = '' }) => html`<section class=${`card ${cls}`}>${title && html`<header class="card-h"><h3>${icon && html`<span class="hi" style=${{ color }}><${Icon} n=${icon} s=${17} /></span>`}${title}</h3>${action}</header>`}${children}</section>`;
  const Bar = ({ pct, color }) => html`<span class="bar"><i style=${{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color || 'var(--ink)' }}></i></span>`;
  Object.assign(M, { Check, Avatar, Ring, Empty, Seg, Card, Bar });

  const TYPE_META = {
    task: { label: 'Task', icon: 'check', color: 'var(--life)' }, event: { label: 'Event', icon: 'calendar', color: 'var(--event)' },
    client: { label: 'Client', icon: 'briefcase', color: 'var(--work)' }, project: { label: 'Project', icon: 'folder', color: 'var(--work)' },
    lead: { label: 'Opportunity', icon: 'trend', color: 'var(--lead)' }, person: { label: 'Person', icon: 'user', color: 'var(--people)' },
    note: { label: 'Note', icon: 'note', color: 'var(--note)' }, habit: { label: 'Habit', icon: 'leaf', color: 'var(--habit)' },
    journal: { label: 'Journal', icon: 'book', color: 'var(--journal)' },
  };
  M.TYPE_META = TYPE_META;
  const metaOf = (it) => {
    const m = TYPE_META[it.type] || TYPE_META.task;
    if (it.type === 'task') return { ...m, icon: M.KINDS[it.kind || 'todo'].icon, color: M.areaColor(it.area) };
    if (it.type === 'project') return { ...m, color: it.area === 'work' ? 'var(--work)' : (catOf(it.category) || {}).color || 'var(--life)', icon: it.area === 'work' ? 'folder' : (catOf(it.category) || {}).icon || 'folder' };
    if (it.type === 'client') return { ...m, color: it.color || m.color };
    if (it.type === 'habit') return { ...m, color: it.color || m.color, icon: it.icon || 'leaf' };
    return m;
  };
  M.metaOf = metaOf;
  const catOf = (id) => (S.st().categories || []).find((c) => c.id === id);
  M.catOf = catOf;

  const Chip = ({ id, onRemove }) => {
    const it = S.get(id);
    if (!it) return null;
    const m = metaOf(it);
    return html`<span class="chip"><button class="chip-b" onClick=${(e) => { e.stopPropagation(); ui.open(id); }}><span style=${{ color: m.color }}><${Icon} n=${m.icon} s=${14} /></span>${S.titleOf(it)}</button>${onRemove && html`<button class="chip-x" aria-label="Remove link" onClick=${(e) => { e.stopPropagation(); onRemove(); }}><${Icon} n="x" s=${12} /></button>`}</span>`;
  };
  M.Chip = Chip;

  /* ---------- task row ---------- */
  const TaskRow = ({ t, showDate, hideArea }) => {
    const k = M.KINDS[t.kind || 'todo'];
    const T = today();
    const refs = [t.personId, t.projectId, t.clientId, t.leadId, t.eventId, ...(t.links || [])].filter((x, i, a) => x && a.indexOf(x) === i && S.get(x)).slice(0, 2);
    const late = t.date && t.date < T && !t.done;
    return html`<div class=${`row ${t.done ? 'done' : ''}`} onClick=${() => ui.open(t.id)} role="button" tabindex="0" onKeyDown=${(e) => e.key === 'Enter' && ui.open(t.id)}>
      <${Check} on=${t.done} color=${M.areaColor(t.area)} onClick=${() => ui.complete(t, !t.done)} />
      <div class="row-m">
        <div class="row-t">${t.priority ? html`<span class="prio" title="Priority">${'!'.repeat(t.priority)}</span>` : ''}${t.title || 'Untitled'}</div>
        <div class="row-s">
          ${t.kind && t.kind !== 'todo' && html`<span class="meta"><${Icon} n=${k.icon} s=${13} />${k.label}</span>`}
          ${!hideArea && html`<span class="meta"><i class="dot" style=${{ background: M.areaColor(t.area) }}></i>${M.areaLabel(t.area)}</span>`}
          ${refs.map((r) => html`<span class="meta">${S.get(r).type === 'person' ? html`<${Avatar} name=${S.get(r).name} size=${16} />` : html`<${Icon} n=${metaOf(S.get(r)).icon} s=${13} />`}${S.titleOf(S.get(r))}</span>`)}
          ${t.repeat && html`<span class="meta"><${Icon} n="repeat" s=${13} />${M.repeatLabel(t.repeat)}</span>`}
          ${t.remind && html`<span class="meta"><${Icon} n="bell" s=${13} /></span>`}
          ${t.auto && html`<span class="meta auto">Auto</span>`}
        </div>
      </div>
      <div class=${`row-r ${late ? 'late' : ''}`}>${showDate && t.date ? html`<span>${relDay(t.date)}</span>` : ''}${t.time ? html`<span class="tm">${fmtTime(t.time)}</span>` : ''}</div>
    </div>`;
  };
  M.TaskRow = TaskRow;

  /* ---------- text input that commits without re-rendering every key ---------- */
  const Txt = ({ value, onSave, multi, cls, ph, id, rows, type = 'text', autoFocus }) => {
    const [v, setV] = useState(value ?? '');
    const foc = useRef(false), t = useRef(0), el = useRef();
    useEffect(() => { if (!foc.current) setV(value ?? ''); }, [value]);
    useEffect(() => { if (autoFocus && el.current) setTimeout(() => el.current && el.current.focus(), 60); }, []);
    const commit = (x) => { clearTimeout(t.current); if (x !== (value ?? '')) onSave(x); };
    const p = {
      id, ref: el, class: cls || 'in', placeholder: ph, value: v,
      onFocus: () => { foc.current = true; }, onBlur: (e) => { foc.current = false; commit(e.target.value); },
      onInput: (e) => { const x = e.target.value; setV(x); clearTimeout(t.current); t.current = setTimeout(() => commit(x), 500); },
    };
    return multi ? html`<textarea ...${p} rows=${rows || 4}></textarea>` : html`<input ...${p} type=${type} />`;
  };
  M.Txt = Txt;

  const Fld = ({ label, children, wide, div }) => (div ? html`<div class=${`fld ${wide ? 'wide' : ''}`}><span class="lbl">${label}</span>${children}</div>` : html`<label class=${`fld ${wide ? 'wide' : ''}`}><span class="lbl">${label}</span>${children}</label>`);
  const Sel = ({ value, options, onChange, id }) => html`<select class="in" id=${id} value=${value ?? ''} onChange=${(e) => onChange(e.target.value)}>${options.map((o) => html`<option value=${o.v}>${o.label}</option>`)}</select>`;
  const DateIn = ({ value, onChange, id }) => html`<input class="in" type="date" id=${id} value=${value || ''} onChange=${(e) => onChange(e.target.value || null)} />`;
  const TimeIn = ({ value, onChange, id }) => html`<input class="in" type="time" id=${id} value=${value || ''} onChange=${(e) => onChange(e.target.value || null)} />`;
  const Toggle = ({ on, onChange, label }) => html`<button class=${`tog ${on ? 'on' : ''}`} role="switch" aria-checked=${!!on} onClick=${(e) => { e.preventDefault(); onChange(!on); }}><i></i>${label}</button>`;
  const areaOptions = () => [{ v: 'personal', label: 'Personal' }, { v: 'work', label: 'Work' }, ...(S.st().spaces || []).map((s) => ({ v: s.id, label: s.name }))];
  const refOptions = (type, filter) => [{ v: '', label: 'None' }, ...S.all(type).filter(filter || (() => true)).sort((a, b) => S.titleOf(a).localeCompare(S.titleOf(b))).map((x) => ({ v: x.id, label: S.titleOf(x) }))];
  const Days = ({ value = [], onChange }) => html`<div class="days">${[1, 2, 3, 4, 5, 6, 0].map((d) => html`<button class=${value.includes(d) ? 'on' : ''} aria-pressed=${value.includes(d)} onClick=${(e) => { e.preventDefault(); onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]); }}>${M.WDS[d].slice(0, 2)}</button>`)}</div>`;
  const Colors = ({ value, onChange }) => html`<div class="swatches">${M.PALETTE.map((c) => html`<button class=${value === c ? 'on' : ''} style=${{ background: c }} aria-label=${`Colour ${c}`} onClick=${(e) => { e.preventDefault(); onChange(c); }}></button>`)}</div>`;
  const RepeatF = ({ value, onChange, date }) => {
    const f = value ? value.freq : '';
    return html`<div class="rep">
      <${Sel} value=${f} onChange=${(v) => onChange(v ? { freq: v, days: v === 'weekly' ? [M.dow(date || today())] : undefined, n: v === 'every' ? 3 : undefined } : null)} options=${[{ v: '', label: 'Does not repeat' }, { v: 'daily', label: 'Every day' }, { v: 'weekdays', label: 'Weekdays' }, { v: 'weekly', label: 'Weekly' }, { v: 'every', label: 'Every few days' }, { v: 'monthly', label: 'Monthly' }, { v: 'yearly', label: 'Yearly' }]} />
      ${f === 'weekly' && html`<${Days} value=${value.days || []} onChange=${(days) => onChange({ ...value, days })} />`}
      ${f === 'every' && html`<label class="inline">Every <input class="in num" type="number" min="1" max="365" value=${value.n || 2} onChange=${(e) => onChange({ ...value, n: Math.max(1, +e.target.value || 1) })} /> days</label>`}
    </div>`;
  };
  Object.assign(M, { Fld, Sel, DateIn, TimeIn, Toggle, Days, Colors, areaOptions });

  /* ---------- link picker ---------- */
  const LinkPicker = ({ self, onPick }) => {
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);
    const res = useMemo(() => {
      if (!q.trim()) return [];
      const ql = q.toLowerCase();
      return Object.values(S.items).filter((x) => x.type !== 'settings' && x.id !== self && S.titleOf(x).toLowerCase().includes(ql)).slice(0, 8);
    }, [q, S.ver]);
    return html`<div class="lp">${open
      ? html`<input class="in" autoFocus placeholder="Search people, projects, notes, events…" value=${q} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => e.key === 'Escape' && setOpen(false)} />
        ${res.length > 0 && html`<div class="lp-list">${res.map((x) => html`<button onClick=${() => { onPick(x.id); setQ(''); setOpen(false); }}><span style=${{ color: metaOf(x).color }}><${Icon} n=${metaOf(x).icon} s=${15} /></span>${S.titleOf(x)}<small>${TYPE_META[x.type].label}</small></button>`)}</div>`}`
      : html`<button class="btn ghost sm" onClick=${() => setOpen(true)}><${Icon} n="link" s=${15} />Link to…</button>`}</div>`;
  };

  /* ---------- note body renderer: [[links]], @people, checklists ---------- */
  const NoteBody = ({ note }) => {
    const lines = (note.body || '').split('\n');
    const inline = (s, key) => {
      const parts = [];
      let last = 0;
      const re = /\[\[([^\]]+)\]\]|@([\p{L}][\p{L}\d_.-]*)/gu;
      let m;
      while ((m = re.exec(s))) {
        parts.push(s.slice(last, m.index));
        const label = m[1] || m[2];
        const ids = S.textLinks(m[0]);
        parts.push(ids[0] ? html`<button class="wl" onClick=${() => ui.open(ids[0])}>${m[1] ? label : `@${label}`}</button>` : m[0]);
        last = m.index + m[0].length;
      }
      parts.push(s.slice(last));
      return parts;
    };
    const toggle = (i) => {
      const ls = lines.slice();
      ls[i] = ls[i].replace(/^(\s*(?:- )?)\[( |x)\]/i, (a, p, x) => `${p}[${x.trim() ? ' ' : 'x'}]`);
      S.patch(note.id, { body: ls.join('\n') });
    };
    return html`<div class="nb">${lines.map((l, i) => {
      const cb = l.match(/^\s*(?:- )?\[( |x)\]\s?(.*)$/i);
      if (cb) return html`<div class=${`nb-cb ${cb[1].trim() ? 'on' : ''}`}><${Check} on=${!!cb[1].trim()} color="var(--note)" onClick=${() => toggle(i)} /><span>${inline(cb[2])}</span></div>`;
      const li = l.match(/^\s*[-*]\s+(.*)$/);
      if (li) return html`<div class="nb-li">${inline(li[1])}</div>`;
      if (!l.trim()) return html`<div class="nb-sp"></div>`;
      return html`<p>${inline(l)}</p>`;
    })}</div>`;
  };
  M.NoteBody = NoteBody;

  /* ---------- habit heat strip ---------- */
  const Heat = ({ h, weeks = 18 }) => {
    const T = today();
    const end = addDays(M.startOfWeek(T, 1), 6);
    const cols = [];
    for (let w = weeks - 1; w >= 0; w--) {
      const cells = [];
      for (let d = 0; d < 7; d++) {
        const day = addDays(end, -w * 7 - (6 - d));
        const st = day > T ? 'fut' : h.log[day] ? 'on' : M.habitDue(h, day) ? 'off' : 'rest';
        cells.push(html`<i class=${st} title=${`${fmt(day)}${h.log[day] ? ' · done' : ''}`}></i>`);
      }
      cols.push(html`<span>${cells}</span>`);
    }
    return html`<div class="heat" style=${{ '--c': h.color || 'var(--habit)' }}>${cols}</div>`;
  };
  M.Heat = Heat;

  /* ---------- the drawer: one editor for every kind of thing ---------- */
  function Drawer() {
    const it = ui.drawer && S.get(ui.drawer);
    const close = () => {
      const cur = ui.drawer && S.get(ui.drawer);
      if (cur && ui.fresh === cur.id && !S.titleOf(cur).trim().replace('Untitled', '')) S.remove(cur.id);
      ui.set({ drawer: null, fresh: null });
    };
    useEffect(() => {
      if (!ui.drawer) return;
      const k = (e) => { if (e.key === 'Escape' && !ui.palette && !ui.capture) close(); };
      addEventListener('keydown', k);
      return () => removeEventListener('keydown', k);
    }, [ui.drawer]);
    if (!it) return null;
    const m = metaOf(it);
    const up = (ch) => S.patch(it.id, ch);
    const titleKey = ['task', 'event', 'note'].includes(it.type) ? 'title' : 'name';
    const rel = S.related(it.id);
    const ownRefs = new Set(M.refsOf(it));
    return html`<div class="scrim dr-s" onClick=${close}></div>
    <aside class="drawer" role="dialog" aria-label=${`${m.label}: ${S.titleOf(it)}`}>
      <header class="dr-h">
        <span class="badge" style=${{ '--c': m.color }}><${Icon} n=${m.icon} s=${15} />${it.type === 'task' ? M.KINDS[it.kind || 'todo'].label : m.label}</span>
        <span class="grow"></span>
        ${it.type === 'task' && html`<button class=${`btn sm ${it.done ? 'ghost' : 'ink'}`} onClick=${() => ui.complete(it, !it.done)}><${Icon} n="check" s=${15} />${it.done ? 'Reopen' : it.repeat ? 'Done for now' : 'Complete'}</button>`}
        <button class="icon-btn" aria-label="Delete" onClick=${() => ui.del(it.id)}><${Icon} n="trash" /></button>
        <button class="icon-btn" aria-label="Close" onClick=${close}><${Icon} n="x" /></button>
      </header>
      <div class="dr-b">
        ${it.type !== 'journal' && html`<${Txt} cls="dr-title" value=${it[titleKey]} ph=${it.type === 'person' ? 'Name' : it.type === 'lead' ? 'Opportunity, e.g. Website for Acme' : 'Title'} onSave=${(v) => up({ [titleKey]: v })} autoFocus=${ui.fresh === it.id} id=${`f-${titleKey}`} />`}
        <${TypeForm} it=${it} up=${up} />
        <section class="dr-sec">
          <h4>Connected</h4>
          <div class="chips">${rel.length ? rel.map((r) => html`<${Chip} id=${r.id} onRemove=${() => S.unlink(it.id, r.id)} />`) : html`<span class="muted">Nothing linked yet. Link people, projects, events or notes so they show up together.</span>`}</div>
          <${LinkPicker} self=${it.id} onPick=${(id) => S.link(it.id, id)} />
          ${rel.some((r) => !ownRefs.has(r.id)) && html`<p class="muted sm">Some links come from the other item, e.g. a note that mentions this one.</p>`}
        </section>
      </div>
    </aside>`;
  }
  M.Drawer = Drawer;

  function TypeForm({ it, up }) {
    const T = today();
    const st = S.st();
    switch (it.type) {
      case 'task': return html`<div class="form">
        <${Fld} label="Type"><${Sel} id="f-kind" value=${it.kind || 'todo'} onChange=${(v) => up({ kind: v })} options=${Object.entries(M.KINDS).map(([v, k]) => ({ v, label: k.label }))} /><//>
        <${Fld} label="Area"><${Sel} id="f-area" value=${it.area} onChange=${(v) => up({ area: v })} options=${areaOptions()} /><//>
        <${Fld} label="Date"><${DateIn} id="f-date" value=${it.date} onChange=${(v) => up({ date: v })} /><//>
        <${Fld} label="Time"><${TimeIn} id="f-time" value=${it.time} onChange=${(v) => up({ time: v })} /><//>
        <${Fld} label="Repeat" wide div><${RepeatF} value=${it.repeat} date=${it.date} onChange=${(v) => up({ repeat: v, repeatStart: v ? it.date || T : null, date: v && !it.date ? T : it.date })} /><//>
        <div class="fld wide row2"><${Toggle} on=${it.remind} onChange=${(v) => up({ remind: v, time: v && !it.time ? '09:00' : it.time, date: v && !it.date ? T : it.date })} label="Remind me" /><${M.Seg} small value=${it.priority || 0} onChange=${(v) => up({ priority: v })} options=${[{ v: 0, label: 'Normal' }, { v: 1, label: 'High' }, { v: 2, label: 'Urgent' }]} /></div>
        <${Fld} label="Project"><${Sel} id="f-project" value=${it.projectId || ''} onChange=${(v) => up({ projectId: v || null })} options=${refOptions('project', (p) => p.status !== 'done' || p.id === it.projectId)} /><//>
        <${Fld} label="Person"><${Sel} id="f-person" value=${it.personId || ''} onChange=${(v) => up({ personId: v || null })} options=${refOptions('person')} /><//>
        <${Fld} label="Notes" wide><${Txt} multi value=${it.notes} onSave=${(v) => up({ notes: v, links: [...new Set([...(it.links || []), ...S.textLinks(v)])] })} ph="Details, addresses, numbers…" /><//>
        ${it.repeat && (it.log || []).length > 0 && html`<p class="muted sm wide">Done ${plural(it.log.length, 'time')}, last on ${fmt(it.log[it.log.length - 1])}.</p>`}
        ${it.auto && html`<p class="muted sm wide">Added automatically from your patterns. Edit or delete it any time.</p>`}
      </div>`;
      case 'event': return html`<div class="form">
        <${Fld} label="Starts"><${DateIn} value=${it.date} onChange=${(v) => up({ date: v || T })} /><//>
        <${Fld} label="Ends (optional)"><${DateIn} value=${it.endDate} onChange=${(v) => up({ endDate: v && v > it.date ? v : null })} /><//>
        <${Fld} label="Time"><${TimeIn} value=${it.time} onChange=${(v) => up({ time: v })} /><//>
        <${Fld} label="Area"><${Sel} value=${it.area} onChange=${(v) => up({ area: v })} options=${areaOptions()} /><//>
        <${Fld} label="Where" wide><${Txt} value=${it.location} onSave=${(v) => up({ location: v })} ph="Address or link" /><//>
        <div class="fld wide"><${Toggle} on=${it.remind} onChange=${(v) => up({ remind: v })} label="Remind me 30 minutes before" /></div>
        <${Fld} label="Notes" wide><${Txt} multi value=${it.notes} onSave=${(v) => up({ notes: v })} /><//>
        <div class="fld wide"><${PrepList} it=${it} /></div>
      </div>`;
      case 'client': {
        const projs = S.all('project').filter((p) => p.clientId === it.id);
        const tasks = S.all('task').filter((t) => !t.done && M.clientOf(t) === it).sort(M.sortTasks);
        const people = S.all('person').filter((p) => p.clientId === it.id);
        const earned = projs.reduce((a, p) => a + (+p.value || 0), 0);
        return html`<div class="form">
          <${Fld} label="Main contact"><${Txt} value=${it.contact} onSave=${(v) => up({ contact: v })} /><//>
          <${Fld} label="Status"><${Sel} value=${it.status} onChange=${(v) => up({ status: v })} options=${[{ v: 'active', label: 'Active' }, { v: 'paused', label: 'Paused' }, { v: 'past', label: 'Past' }]} /><//>
          <${Fld} label="Email"><${Txt} type="email" value=${it.email} onSave=${(v) => up({ email: v })} /><//>
          <${Fld} label="Phone"><${Txt} type="tel" value=${it.phone} onSave=${(v) => up({ phone: v })} /><//>
          <${Fld} label="Billing"><${Txt} value=${it.rate} onSave=${(v) => up({ rate: v })} ph="Hourly, retainer, fixed fee…" /><//>
          <${Fld} label="Colour" div><${Colors} value=${it.color} onChange=${(v) => up({ color: v })} /><//>
          <${Fld} label="Notes" wide><${Txt} multi value=${it.notes} onSave=${(v) => up({ notes: v })} /><//>
        </div>
        <section class="dr-sec"><h4>Projects <span class="muted">${earned ? M.money(earned, st.currency) : ''}</span></h4>
          ${projs.map((p) => { const pr = M.projectProgress(p.id); return html`<button class="mini" onClick=${() => ui.open(p.id)}><b>${p.name}</b><span class="muted">${M.PSTATUS.find((s) => s.id === p.status).label}${p.due ? ` · due ${relDay(p.due)}` : ''}</span><${Bar} pct=${pr.pct} color=${it.color} /></button>`; })}
          <button class="btn ghost sm" onClick=${() => ui.create('project', { area: 'work', clientId: it.id })}><${Icon} n="plus" s=${15} />New project</button></section>
        <section class="dr-sec"><h4>Open tasks</h4>${tasks.length ? tasks.map((t) => html`<${TaskRow} t=${t} showDate hideArea />`) : html`<span class="muted">All clear.</span>`}
          <button class="btn ghost sm" onClick=${() => ui.create('task', { area: 'work', clientId: it.id, date: T })}><${Icon} n="plus" s=${15} />Add task</button></section>
        ${people.length > 0 && html`<section class="dr-sec"><h4>People</h4><div class="chips">${people.map((p) => html`<${Chip} id=${p.id} />`)}</div></section>`}`;
      }
      case 'project': {
        const pr = M.projectProgress(it.id);
        const done = S.all('task').filter((t) => (t.projectId === it.id) && t.done).length;
        const sessions = it.sessions || [];
        const monthMin = sessions.filter((s) => s.date.slice(0, 7) === T.slice(0, 7)).reduce((a, s) => a + (+s.min || 0), 0);
        return html`<div class="pbar"><${Bar} pct=${pr.pct} color=${metaOf(it).color} /><span>${pr.pct}% · ${done} of ${pr.total} tasks</span></div>
        <div class="form">
          <${Fld} label="Area"><${Sel} value=${it.area} onChange=${(v) => up({ area: v })} options=${areaOptions()} /><//>
          ${it.area === 'work'
            ? html`<${Fld} label="Client"><${Sel} value=${it.clientId || ''} onChange=${(v) => up({ clientId: v || null })} options=${refOptions('client')} /><//>`
            : html`<${Fld} label="Kind"><${Sel} value=${it.category || 'other'} onChange=${(v) => up({ category: v })} options=${(st.categories || []).map((c) => ({ v: c.id, label: c.label }))} /><//>`}
          <${Fld} label="Status"><${Sel} value=${it.status} onChange=${(v) => up({ status: v })} options=${M.PSTATUS.map((s) => ({ v: s.id, label: s.label }))} /><//>
          <${Fld} label="Due"><${DateIn} value=${it.due} onChange=${(v) => up({ due: v })} /><//>
          ${it.area === 'work' && html`<${Fld} label=${`Value (${st.currency})`}><${Txt} type="number" value=${it.value} onSave=${(v) => up({ value: v === '' ? '' : +v })} /><//>`}
          <${Fld} label="Notes" wide><${Txt} multi value=${it.notes} onSave=${(v) => up({ notes: v })} ph="Goal, scope, links…" /><//>
        </div>
        <section class="dr-sec"><h4>Tasks</h4>
          ${pr.open.map((t) => html`<${TaskRow} t=${t} showDate hideArea />`)}
          <${QuickAdd} ph="Add a task to this project" fields=${{ projectId: it.id, area: it.area }} />
        </section>
        ${it.area !== 'work' && html`<section class="dr-sec"><h4>Time logged <span class="muted">${monthMin ? `${Math.round(monthMin / 6) / 10} h this month` : ''}</span></h4>
          <${SessionLog} it=${it} />
        </section>`}`;
      }
      case 'lead': {
        const stIdx = M.STAGES.findIndex((s) => s.id === it.stage);
        return html`<div class="stages">${M.STAGES.map((s, i) => html`<button class=${`${i <= stIdx && it.stage !== 'lost' ? 'on' : ''} ${s.id === it.stage ? 'cur' : ''}`} onClick=${() => up({ stage: s.id })}>${s.label}</button>`)}</div>
        ${it.stage === 'won' && !it.clientId && html`<div class="callout"><span>Won it. Turn this into a client and a project?</span><button class="btn ink sm" onClick=${() => {
          const c = S.add('client', { name: it.company || it.name, contact: it.personId ? S.titleOf(S.get(it.personId)) : '', personId: it.personId || null, status: 'active' });
          const p = S.add('project', { name: it.name, area: 'work', clientId: c.id, value: it.value, status: 'active' });
          S.patch(it.id, { clientId: c.id, links: [...(it.links || []), p.id] });
          ui.toast(`${c.name} is now a client`, { label: 'Open', run: () => ui.open(c.id) });
        }}>Convert</button></div>`}
        <div class="form">
          <${Fld} label="Company"><${Txt} value=${it.company} onSave=${(v) => up({ company: v })} /><//>
          <${Fld} label="Contact"><${Sel} value=${it.personId || ''} onChange=${(v) => up({ personId: v || null })} options=${refOptions('person')} /><//>
          <${Fld} label=${`Value (${st.currency})`}><${Txt} type="number" value=${it.value} onSave=${(v) => up({ value: v === '' ? '' : +v })} /><//>
          <${Fld} label="Source"><${Sel} value=${it.source || ''} onChange=${(v) => up({ source: v })} options=${[{ v: '', label: 'Unknown' }, ...(st.sources || []).map((s) => ({ v: s, label: s }))]} /><//>
          <${Fld} label="Next follow-up"><${DateIn} value=${it.followUp} onChange=${(v) => up({ followUp: v })} /><//>
          <${Fld} label="Notes" wide><${Txt} multi value=${it.notes} onSave=${(v) => up({ notes: v })} /><//>
        </div>
        <section class="dr-sec"><h4>Touches</h4><${TouchLog} it=${it} /></section>`;
      }
      case 'person': {
        const tasks = S.all('task').filter((t) => !t.done && (t.personId === it.id || (t.links || []).includes(it.id))).sort(M.sortTasks);
        const since = it.lastContact ? M.diffDays(T, it.lastContact) : null;
        return html`<div class="callout soft">
          <span>${it.lastContact ? `Last contact ${M.ago(it.lastContact)}` : 'No contact logged yet'}${it.cadence ? ` · aim: every ${plural(it.cadence, 'day')}` : ''}${it.cadence && since !== null && since >= it.cadence ? html` <b class="due">· due</b>` : ''}</span>
          <button class="btn ink sm" onClick=${() => { S.logCall(it.id); ui.toast(`Logged a call with ${it.name.split(' ')[0]}`); }}><${Icon} n="phone" s=${15} />Log call</button>
        </div>
        <div class="form">
          <${Fld} label="Relation"><${Sel} value=${it.relation} onChange=${(v) => up({ relation: v })} options=${M.RELATIONS.map((r) => ({ v: r.id, label: r.label }))} /><//>
          <${Fld} label="Keep in touch"><${Sel} value=${String(it.cadence || 0)} onChange=${(v) => up({ cadence: +v })} options=${[{ v: '0', label: 'No reminder' }, { v: '3', label: 'Every 3 days' }, { v: '7', label: 'Weekly' }, { v: '14', label: 'Every 2 weeks' }, { v: '30', label: 'Monthly' }, { v: '90', label: 'Quarterly' }]} /><//>
          <${Fld} label="Phone"><${Txt} type="tel" value=${it.phone} onSave=${(v) => up({ phone: v })} /><//>
          <${Fld} label="Email"><${Txt} type="email" value=${it.email} onSave=${(v) => up({ email: v })} /><//>
          <${Fld} label="Birthday"><${DateIn} value=${it.birthday} onChange=${(v) => up({ birthday: v })} /><//>
          <${Fld} label="Works at"><${Sel} value=${it.clientId || ''} onChange=${(v) => up({ clientId: v || null })} options=${refOptions('client')} /><//>
          <${Fld} label="Notes" wide><${Txt} multi value=${it.notes} onSave=${(v) => up({ notes: v })} ph="Kids' names, what they're up to, gift ideas…" /><//>
        </div>
        ${it.phone && html`<p class="muted sm">Phone: <a href=${`tel:${it.phone.replace(/[^\d+]/g, '')}`}>${it.phone}</a></p>`}
        <section class="dr-sec"><h4>To do with ${it.name.split(' ')[0] || 'them'}</h4>${tasks.map((t) => html`<${TaskRow} t=${t} showDate />`)}
          <button class="btn ghost sm" onClick=${() => ui.create('task', { kind: 'call', personId: it.id, title: `Call ${it.name.split(' ')[0]}`, date: T, area: it.relation === 'client' ? 'work' : 'personal' })}><${Icon} n="plus" s=${15} />Plan a call</button></section>
        ${(it.history || []).length > 0 && html`<section class="dr-sec"><h4>History</h4><ul class="hist">${it.history.slice(0, 12).map((h) => html`<li><span>${fmt(h.date)}</span>${h.note}</li>`)}</ul></section>`}`;
      }
      case 'note': return html`<${NoteEditor} it=${it} up=${up} />`;
      case 'habit': return html`<div class="hstats"><span><b>${M.streak(it)}</b> day streak</span><span><b>${M.habitRate(it)}%</b> last 30 days</span><span><b>${Object.keys(it.log || {}).length}</b> times in all</span></div>
        <${Heat} h=${it} weeks=${20} />
        <div class="form">
          <${Fld} label="Goal"><${Txt} value=${it.target} onSave=${(v) => up({ target: v })} ph="10 min, 20 pages…" /><//>
          <${Fld} label="Part of"><${Sel} value=${it.when} onChange=${(v) => up({ when: v })} options=${[{ v: 'morning', label: 'Morning routine' }, { v: 'afternoon', label: 'Afternoon' }, { v: 'evening', label: 'Evening routine' }, { v: 'anytime', label: 'Any time' }]} /><//>
          <${Fld} label="On these days" wide div><${Days} value=${it.days} onChange=${(v) => up({ days: v })} /><//>
          <${Fld} label="Icon" wide div><div class="icons">${M.HABIT_ICONS.map((n) => html`<button class=${it.icon === n ? 'on' : ''} aria-label=${n} onClick=${(e) => { e.preventDefault(); up({ icon: n }); }}><${Icon} n=${n} /></button>`)}</div><//>
          <${Fld} label="Colour" wide div><${Colors} value=${it.color} onChange=${(v) => up({ color: v })} /><//>
          <div class="fld wide"><${Toggle} on=${it.archived} onChange=${(v) => up({ archived: v })} label="Paused (hidden from today)" /></div>
        </div>`;
      case 'journal': return html`<p class="muted">Journal entries open in the Journal.</p><button class="btn ink" onClick=${() => { ui.set({ drawer: null, journalDate: it.date }); ui.go('journal'); }}>Open ${fmt(it.date)}</button>`;
    }
    return null;
  }

  const PrepList = ({ it }) => {
    const ts = S.all('task').filter((t) => t.eventId === it.id || (t.links || []).includes(it.id)).sort(M.sortTasks);
    return html`<span class="lbl">Prep</span>${ts.map((t) => html`<${TaskRow} t=${t} showDate hideArea />`)}<${QuickAdd} ph="Add a prep task (book, buy, pack…)" fields=${{ eventId: it.id, area: it.area, date: it.date > today() ? addDays(it.date, -1) : today() }} />`;
  };
  const QuickAdd = ({ ph, fields }) => {
    const [v, setV] = useState('');
    const submit = (e) => {
      e.preventDefault();
      if (!v.trim()) return;
      const p = M.parseCapture(v, ctx());
      S.add('task', { ...fields, title: p.title || v, kind: p.kind || 'todo', date: p.date || fields.date || null, time: p.time, repeat: p.repeat, repeatStart: p.repeat ? p.date : null, priority: p.priority, remind: p.remind, links: p.links });
      setV('');
    };
    return html`<form class="qa" onSubmit=${submit}><${Icon} n="plus" s=${16} /><input class="in" placeholder=${ph} value=${v} onInput=${(e) => setV(e.target.value)} /></form>`;
  };
  M.QuickAdd = QuickAdd;
  const SessionLog = ({ it }) => {
    const [min, setMin] = useState('30');
    const ss = (it.sessions || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    return html`<form class="qa" onSubmit=${(e) => { e.preventDefault(); const m = Math.max(1, +min || 0); S.patch(it.id, { sessions: [...(it.sessions || []), { date: today(), min: m }] }); ui.toast(`Logged ${m} min on ${it.name}`); }}>
      <${Icon} n="clock" s=${16} /><input class="in num" type="number" min="1" value=${min} onInput=${(e) => setMin(e.target.value)} aria-label="Minutes" /><span class="muted">minutes today</span><button class="btn sm ink">Log</button></form>
      ${ss.length > 0 && html`<ul class="hist">${ss.slice(0, 6).map((s) => html`<li><span>${fmt(s.date)}</span>${s.min} min${s.note ? ` · ${s.note}` : ''}</li>`)}</ul>`}`;
  };
  const TouchLog = ({ it }) => {
    const [n, setN] = useState('');
    return html`<form class="qa" onSubmit=${(e) => { e.preventDefault(); S.patch(it.id, { touches: [{ date: today(), note: n || 'Followed up' }, ...(it.touches || [])], followUp: addDays(today(), 4) }); setN(''); ui.toast('Touch logged. Next follow-up in 4 days'); }}>
      <${Icon} n="target" s=${16} /><input class="in" placeholder="Log a touch: emailed, called, sent proposal…" value=${n} onInput=${(e) => setN(e.target.value)} /><button class="btn sm ink">Log</button></form>
      <ul class="hist">${(it.touches || []).slice(0, 8).map((t) => html`<li><span>${fmt(t.date)}</span>${t.note}</li>`)}</ul>`;
  };
  const NoteEditor = ({ it, up }) => {
    const [edit, setEdit] = useState(!it.body);
    return html`<div class="form">
      <${Fld} label="Area"><${Sel} value=${it.area} onChange=${(v) => up({ area: v })} options=${areaOptions()} /><//>
      <div class="fld"><span class="lbl"> </span><${Toggle} on=${it.pinned} onChange=${(v) => up({ pinned: v })} label="Pinned" /></div>
    </div>
    <div class="note-ed">
      <div class="row2"><${M.Seg} small value=${edit ? 'e' : 'v'} onChange=${(v) => setEdit(v === 'e')} options=${[{ v: 'v', label: 'Read' }, { v: 'e', label: 'Edit' }]} /><span class="muted sm">Use [[Title]] to link anything, @Name for people, [ ] for checklists</span></div>
      ${edit ? html`<${Txt} multi rows=${14} cls="in note-ta" value=${it.body} onSave=${(v) => up({ body: v, links: [...new Set([...(it.links || []), ...S.textLinks(v)])] })} ph="Write freely…" autoFocus=${!it.body} />` : html`<${NoteBody} note=${it} />`}
    </div>`;
  };

  /* ---------- capture ---------- */
  const ctx = () => ({ people: S.all('person'), projects: S.all('project').filter((p) => p.status !== 'done'), clients: S.all('client'), spaces: S.st().spaces, get: S.get, area: ui.route === 'work' || ui.route === 'clients' || ui.route === 'work-projects' || ui.route === 'pipeline' ? 'work' : 'personal' });
  M.captureCtx = ctx;
  const EXAMPLES = ['Call Mom Sunday 6pm', 'Book a stay in Jaipur tomorrow !', 'Get the AC serviced next week', 'Send invoice to Northwind Friday #work', 'Water plants every 3 days', 'Dinner with Lena on 20 Dec at 8pm'];

  function Capture() {
    const c = ui.capture;
    const [text, setText] = useState('');
    const [type, setType] = useState('task');
    const [listening, setListening] = useState(false);
    const inp = useRef();
    useEffect(() => { if (c) { setText(c.text || ''); setType(c.type || 'task'); setTimeout(() => inp.current && inp.current.focus(), 40); } }, [c && c.k]);
    if (!c) return null;
    const p = type === 'task' || type === 'event' ? M.parseCapture(text, ctx()) : null;
    const effType = p && type === 'task' && p.type === 'event' && !c.typeLocked ? 'event' : type;
    const close = () => ui.set({ capture: null });
    const make = (open) => {
      const t = text.trim();
      if (!t) return;
      let it;
      if (effType === 'task') {
        const people = p.links.filter((id) => S.get(id).type === 'person');
        const proj = p.links.find((id) => S.get(id).type === 'project');
        const client = p.links.find((id) => S.get(id).type === 'client');
        it = S.add('task', { title: p.title || t, kind: p.kind || 'todo', area: proj ? S.get(proj).area : p.area, date: p.date, time: p.time, priority: p.priority, repeat: p.repeat, repeatStart: p.repeat ? p.date : null, remind: p.remind || (!!p.time && ['call', 'reminder', 'visit'].includes(p.kind)), personId: people[0] || null, projectId: proj || null, clientId: !proj && client ? client : null, links: p.links.filter((id) => id !== people[0] && id !== proj && id !== client) });
      } else if (effType === 'event') it = S.add('event', { title: p.title || t, date: p.date || today(), time: p.time, area: p.area, links: p.links, remind: !!p.time });
      else if (effType === 'note') { const [first, ...rest] = t.split('\n'); it = S.add('note', { title: first.slice(0, 120), body: rest.join('\n'), area: ui.route.includes('work') ? 'work' : 'personal' }); }
      else if (effType === 'lead') it = S.add('lead', { name: t, stage: 'idea', followUp: addDays(today(), 2) });
      else if (effType === 'person') it = S.add('person', { name: t, relation: 'friend' });
      setText('');
      if (open) ui.set({ capture: null, drawer: it.id });
      else {
        const where = it.date ? relDay(it.date) : effType === 'task' ? 'Inbox' : M.TYPE_META[effType].label + 's';
        ui.set({ capture: c.keep ? c : null });
        ui.toast(`Added to ${where}`, { label: 'Open', run: () => ui.open(it.id) });
      }
    };
    const dictate = async () => {
      const d = M.platform && M.platform.dictation;
      if (!d) return;
      if (listening) { try { await d.stop(); } catch (e) {} return; }
      const base = text ? `${text} ` : '';
      let acc = base;
      d.onPartial && d.onPartial(({ text: x }) => setText(acc + x));
      d.onFinal && d.onFinal(({ text: x }) => { acc += `${x} `; setText(acc.trim()); });
      d.onState && d.onState(({ state }) => setListening(state === 'listening'));
      d.start().catch(() => setListening(false));
    };
    const chips = [];
    if (p) {
      if (p.date) chips.push(['calendar', `${relDay(p.date)}${p.time ? ` · ${fmtTime(p.time)}` : ''}`]);
      else if (p.time) chips.push(['clock', fmtTime(p.time)]);
      if (effType === 'task') chips.push([M.KINDS[p.kind || 'todo'].icon, M.KINDS[p.kind || 'todo'].label]);
      chips.push(['dot', M.areaLabel(p.area)]);
      if (p.repeat) chips.push(['repeat', M.repeatLabel(p.repeat)]);
      if (p.remind || (p.time && ['call', 'reminder', 'visit'].includes(p.kind))) chips.push(['bell', 'Reminder']);
      if (p.priority) chips.push(['flag', p.priority > 1 ? 'Urgent' : 'High']);
      for (const id of p.links) chips.push([metaOf(S.get(id)).icon, S.titleOf(S.get(id))]);
    }
    const PH = { task: 'Call Mom Sunday 6pm, book train tickets tomorrow…', event: 'Dentist on 14 Dec at 11am', note: 'Title on the first line, then anything', lead: 'Website for a new café', person: 'Full name' };
    return html`<div class="scrim cap-scrim" onClick=${close}></div>
    <div class="capture" role="dialog" aria-label="Add">
      <div class="cap-top"><${M.Seg} small value=${effType} onChange=${(v) => { setType(v); c.typeLocked = true; }} options=${[{ v: 'task', label: 'Task' }, { v: 'event', label: 'Event' }, { v: 'note', label: 'Note' }, { v: 'lead', label: 'Lead' }, { v: 'person', label: 'Person' }]} /><button class="icon-btn" aria-label="Close" onClick=${close}><${Icon} n="x" /></button></div>
      <form onSubmit=${(e) => { e.preventDefault(); make(false); }}>
        ${effType === 'note'
          ? html`<textarea ref=${inp} class="cap-in" rows="4" placeholder=${PH.note} value=${text} onInput=${(e) => setText(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) make(false); if (e.key === 'Escape') close(); }}></textarea>`
          : html`<input ref=${inp} class="cap-in" placeholder=${PH[effType]} value=${text} onInput=${(e) => setText(e.target.value)} onKeyDown=${(e) => e.key === 'Escape' && close()} />`}
        <div class="cap-chips">${text.trim() ? chips.map(([i, l]) => html`<span class="pchip">${i === 'dot' ? html`<i class="dot" style=${{ background: M.areaColor(p.area) }}></i>` : html`<${Icon} n=${i} s=${13} />`}${l}</span>`) : html`<span class="muted sm">Try: ${EXAMPLES.map((x, i) => html`<button type="button" class="ex" onClick=${() => setText(x)}>${x}</button>${i < EXAMPLES.length - 1 ? ', ' : ''}`)}</span>`}</div>
        <div class="cap-act">
          ${M.platform && M.platform.dictation && html`<button type="button" class=${`icon-btn ${listening ? 'live' : ''}`} aria-label=${listening ? 'Stop dictation' : 'Dictate'} onClick=${dictate}><${Icon} n="mic" /></button>`}
          <span class="grow"></span>
          <button type="button" class="btn ghost" onClick=${() => make(true)} disabled=${!text.trim()}>Add with details</button>
          <button class="btn ink" disabled=${!text.trim()}>Add<kbd>↵</kbd></button>
        </div>
      </form>
    </div>`;
  }
  M.Capture = Capture;

  /* ---------- command palette ---------- */
  function Palette() {
    const [q, setQ] = useState('');
    const [sel, setSel] = useState(0);
    useEffect(() => { setQ(''); setSel(0); }, [ui.palette]);
    if (!ui.palette) return null;
    const close = () => ui.set({ palette: false });
    const ql = q.trim().toLowerCase();
    const cmds = [
      ['New task', 'plus', () => ui.set({ palette: false, capture: { k: Date.now(), type: 'task' } })],
      ['New event', 'calendar', () => ui.set({ palette: false, capture: { k: Date.now(), type: 'event', typeLocked: true } })],
      ['New note', 'note', () => ui.set({ palette: false, capture: { k: Date.now(), type: 'note' } })],
      ['New client', 'briefcase', () => { close(); ui.create('client', {}); }],
      ['New opportunity', 'trend', () => { close(); ui.create('lead', { followUp: addDays(today(), 2) }); }],
      ['New habit', 'leaf', () => { close(); ui.create('habit', {}); }],
      ["Write today's journal", 'book', () => { ui.set({ palette: false, journalDate: today() }); ui.go('journal'); }],
      ['Wrap up the day', 'sunset', () => ui.set({ palette: false, wrap: true })],
      ...M.NAV.filter((n) => n.id).map((n) => [`Go to ${n.pl || n.label}`, n.icon, () => { close(); ui.go(n.id); }]),
    ].filter(([l]) => !ql || l.toLowerCase().includes(ql)).map(([label, icon, run]) => ({ label, icon, run }));
    const found = ql.length < 2 ? [] : Object.values(S.items).filter((x) => x.type !== 'settings' && (S.titleOf(x).toLowerCase().includes(ql) || (x.body || x.notes || '').toLowerCase().includes(ql) || (x.company || '').toLowerCase().includes(ql))).slice(0, 12)
      .map((x) => ({ label: S.titleOf(x), icon: metaOf(x).icon, color: metaOf(x).color, sub: `${TYPE_META[x.type].label}${x.date ? ` · ${relDay(x.date)}` : ''}`, run: () => { if (x.type === 'journal') { ui.set({ palette: false, journalDate: x.date }); ui.go('journal'); } else ui.open(x.id); } }));
    const list = [...found, ...cmds].slice(0, 14);
    const key = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSel((sel + 1) % list.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((sel - 1 + list.length) % list.length); }
      else if (e.key === 'Enter' && list[sel]) { e.preventDefault(); list[sel].run(); }
      else if (e.key === 'Escape') close();
    };
    return html`<div class="scrim pal-scrim" onClick=${close}></div>
    <div class="palette" role="dialog" aria-label="Search">
      <div class="pal-in"><${Icon} n="search" /><input autoFocus placeholder="Search everything or type a command" value=${q} onInput=${(e) => { setQ(e.target.value); setSel(0); }} onKeyDown=${key} /><kbd>esc</kbd></div>
      <div class="pal-list">${list.length ? list.map((r, i) => html`<button class=${i === sel ? 'on' : ''} onMouseEnter=${() => setSel(i)} onClick=${r.run}><span style=${{ color: r.color }}><${Icon} n=${r.icon} s=${16} /></span><span class="grow">${r.label}</span>${r.sub && html`<small>${r.sub}</small>`}</button>`) : html`<p class="muted pad">Nothing matches “${q}”.</p>`}</div>
    </div>`;
  }
  M.Palette = Palette;

  const Toasts = () => html`<div class="toasts" aria-live="polite">${ui.toasts.map((t) => html`<div class="toast">${t.msg}${t.action && html`<button onClick=${() => { t.action.run(); ui.set({ toasts: ui.toasts.filter((x) => x.id !== t.id) }); }}>${t.action.label}</button>`}</div>`)}</div>`;
  M.Toasts = Toasts;
})();
