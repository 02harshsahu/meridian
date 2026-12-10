/* Meridian core: dates, recurrence, capture parser, small helpers. */
(function () {
  const M = (window.M = window.M || {});

  /* ---------- dates (always local, never toISOString) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => ymd(new Date());
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const addMonths = (s, n) => { const d = parseYmd(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, daysInMonth(d.getFullYear(), d.getMonth()))); return ymd(d); };
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const diffDays = (a, b) => Math.round((parseYmd(a) - parseYmd(b)) / 864e5);
  const dow = (s) => parseYmd(s).getDay();
  const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const mins = (t) => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
  const hm = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  const startOfWeek = (s, ws = 1) => addDays(s, -((dow(s) - ws + 7) % 7));

  let h12 = true;
  try { h12 = !!new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12; } catch (e) {}
  const fmtTime = (t) => {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    if (!h12) return `${pad(h)}:${pad(m)}`;
    const ap = h >= 12 ? 'pm' : 'am';
    return m ? `${h % 12 || 12}:${pad(m)} ${ap}` : `${h % 12 || 12} ${ap}`;
  };
  const fmt = (s, o) => parseYmd(s).toLocaleDateString(undefined, o || { weekday: 'short', day: 'numeric', month: 'short' });
  const relDay = (s) => {
    if (!s) return '';
    const d = diffDays(s, today());
    if (d === 0) return 'Today';
    if (d === 1) return 'Tomorrow';
    if (d === -1) return 'Yesterday';
    if (d > 1 && d < 7) return fmt(s, { weekday: 'long' });
    if (d < -1 && d > -7) return `${-d} days ago`;
    return fmt(s, parseYmd(s).getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const ago = (s) => {
    if (!s) return 'never';
    const d = diffDays(today(), s);
    if (d <= 0) return 'today';
    if (d === 1) return 'yesterday';
    if (d < 14) return `${d} days ago`;
    if (d < 60) return `${Math.round(d / 7)} weeks ago`;
    return `${Math.round(d / 30)} months ago`;
  };

  // numeric date order for "12/3" style input
  let dayFirst = true;
  try {
    const p = new Intl.DateTimeFormat(undefined).formatToParts(new Date(2020, 11, 25));
    dayFirst = p.find((x) => x.type !== 'literal').type === 'day';
  } catch (e) {}

  /* ---------- ids, misc ---------- */
  const uid = (p = 'i') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const plural = (n, w, p) => `${n} ${n === 1 ? w : p || w + 's'}`;
  const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  const hashHue = (s = '') => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; };
  const norm = (s = '') => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\b\d+\b/g, ' ').replace(/\s+/g, ' ').trim();

  function guessCurrency() {
    const r = ((navigator.language || 'en-US').split('-')[1] || 'US').toUpperCase();
    const map = { IN: 'INR', GB: 'GBP', US: 'USD', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', SG: 'SGD', AE: 'AED', CH: 'CHF', ZA: 'ZAR', BR: 'BRL' };
    if (map[r]) return map[r];
    if (['DE', 'FR', 'ES', 'IT', 'NL', 'IE', 'PT', 'BE', 'AT', 'FI', 'GR'].includes(r)) return 'EUR';
    return 'USD';
  }
  const money = (v, cur) => {
    if (v == null || v === '' || isNaN(+v)) return '';
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur || 'USD', maximumFractionDigits: 0 }).format(+v); }
    catch (e) { return `${cur || ''} ${Math.round(+v)}`; }
  };
  const moneyShort = (v, cur) => {
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur || 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(+v || 0); }
    catch (e) { return money(v, cur); }
  };

  /* ---------- recurrence ---------- */
  // rep: {freq:'daily'|'weekdays'|'weekly'|'monthly'|'yearly'|'every', days:[0-6], n}
  function occursOn(rep, start, s) {
    if (!rep || !start || s < start) return false;
    switch (rep.freq) {
      case 'daily': return true;
      case 'weekdays': { const w = dow(s); return w > 0 && w < 6; }
      case 'weekly': {
        const days = rep.days && rep.days.length ? rep.days : [dow(start)];
        if (!days.includes(dow(s))) return false;
        const n = rep.n || 1;
        return n === 1 || Math.floor(diffDays(startOfWeek(s, 0), startOfWeek(start, 0)) / 7) % n === 0;
      }
      case 'monthly': {
        const d = parseYmd(s), sd = parseYmd(start).getDate();
        return d.getDate() === Math.min(sd, daysInMonth(d.getFullYear(), d.getMonth()));
      }
      case 'yearly': return s.slice(5) === start.slice(5);
      case 'every': return diffDays(s, start) % (rep.n || 1) === 0;
    }
    return false;
  }
  function nextOccurrence(rep, start, after) {
    let s = addDays(after, 1);
    for (let i = 0; i < 800; i++) { if (occursOn(rep, start, s)) return s; s = addDays(s, 1); }
    return null;
  }
  function firstOccurrence(rep, from) {
    let s = from;
    for (let i = 0; i < 400; i++) { if (occursOn(rep, from, s) || (rep.freq === 'weekly' && rep.days && rep.days.includes(dow(s)))) return s; s = addDays(s, 1); }
    return from;
  }
  const WDS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function repeatLabel(rep) {
    if (!rep) return '';
    switch (rep.freq) {
      case 'daily': return 'Every day';
      case 'weekdays': return 'Weekdays';
      case 'weekly': {
        const d = (rep.days || []).slice().sort();
        const pre = rep.n > 1 ? `Every ${rep.n} weeks` : 'Weekly';
        if (!d.length) return pre;
        if (d.length === 7) return 'Every day';
        return `${pre} on ${d.map((x) => WDS[x]).join(', ')}`;
      }
      case 'monthly': return 'Monthly';
      case 'yearly': return 'Yearly';
      case 'every': return rep.n === 1 ? 'Every day' : `Every ${rep.n} days`;
    }
    return '';
  }

  /* ---------- quick capture parser ---------- */
  const MONS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const WDRE = '(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?';
  const wdIndex = (w) => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(w.slice(0, 3).toLowerCase());
  const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 };
  const KIND_RULES = [
    ['call', /^(call|ring|phone|facetime|whatsapp|text|message|video call)\b/i],
    ['booking', /^(book|reserve|schedule)\b/i],
    ['pay', /^(pay|renew|transfer|recharge|file taxes|top up)\b/i],
    ['fix', /^(fix|repair|service|replace|unclog)\b/i],
    ['errand', /^(buy|pick up|pickup|get|order|collect|return|drop off|post|send parcel|grab)\b/i],
    ['visit', /^(visit|go to|drop by|see|meet)\b/i],
    ['chore', /^(clean|laundry|wash|water|vacuum|tidy|dishes|iron|cook|change|take out|declutter|sweep|mop)\b/i],
  ];
  const EVENT_RE = /\b(meeting|appointment|appt|dinner|lunch|brunch|party|wedding|flight|trip|conference|interview|concert|movie|housewarming|ceremony|doctor|dentist|class|workshop|webinar|match|game night)\b/i;
  const WORK_RE = /\b(client|invoice|proposal|pitch|deck|deploy|review|deadline|contract|brief|mockups?|wireframes?|retainer|kickoff|standup|sprint)\b/i;

  function parseCapture(text, ctx = {}) {
    const T = today();
    const o = { date: null, time: null, kind: null, area: null, priority: 0, repeat: null, remind: false, links: [], type: 'task', tags: [] };
    let s = ` ${text || ''} `;
    const take = (re, fn) => { s = s.replace(re, (...m) => { const r = fn(...m); return r === false ? m[0] : ' '; }); };

    take(/\bremind me(?: to| about)?\b/i, () => { o.remind = true; });

    // repeat
    take(/\bevery\s+(other\s+)?(day|weekday|weekend|week|month|year|(\d+)\s*(days?|weeks?)|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s*(?:,|and|&)\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)*)\b/i, (m, other, what, num, unit) => {
      const w = what.toLowerCase();
      if (num) o.repeat = /week/.test(unit) ? { freq: 'weekly', n: +num, days: [] } : { freq: 'every', n: +num };
      else if (w === 'day') o.repeat = other ? { freq: 'every', n: 2 } : { freq: 'daily' };
      else if (w === 'weekday') o.repeat = { freq: 'weekdays' };
      else if (w === 'weekend') o.repeat = { freq: 'weekly', days: [0, 6] };
      else if (w === 'week') o.repeat = { freq: 'weekly', days: [], n: other ? 2 : 1 };
      else if (w === 'month') o.repeat = { freq: 'monthly' };
      else if (w === 'year') o.repeat = { freq: 'yearly' };
      else o.repeat = { freq: 'weekly', days: (w.match(/(mon|tue|wed|thu|fri|sat|sun)/g) || []).map(wdIndex), n: other ? 2 : 1 };
    });
    take(/\b(daily|weekly|monthly|yearly|annually)\b/i, (m, w) => {
      w = w.toLowerCase();
      o.repeat = w === 'daily' ? { freq: 'daily' } : w === 'weekly' ? { freq: 'weekly', days: [] } : w === 'monthly' ? { freq: 'monthly' } : { freq: 'yearly' };
    });

    // dates
    take(/\b(?:the )?day after tomorrow\b/i, () => { o.date = addDays(T, 2); });
    take(/\b(today|tonight)\b/i, (m, w) => { o.date = T; if (/night/i.test(w)) o.time = o.time || '20:00'; });
    take(/\b(tomorrow|tmrw|tmr)\b/i, () => { o.date = addDays(T, 1); });
    take(/\bin\s+(\d+|a|an|one|two|three|four|five|six|seven|ten)\s+(day|week|month)s?\b/i, (m, n, u) => {
      n = NUMW[n.toLowerCase()] || +n;
      o.date = /day/i.test(u) ? addDays(T, n) : /week/i.test(u) ? addDays(T, n * 7) : addMonths(T, n);
    });
    take(/\bnext week\b/i, () => { o.date = addDays(startOfWeek(T, 1), 7); });
    take(/\bnext month\b/i, () => { const d = parseYmd(addMonths(T, 1)); d.setDate(1); o.date = ymd(d); });
    take(/\b(?:this\s+|on the\s+)?weekend\b/i, () => { let s2 = T; while (dow(s2) !== 6) s2 = addDays(s2, 1); o.date = s2; });
    take(new RegExp(`\\b(?:(on|by|this|next)\\s+)?${WDRE}\\b`, 'i'), (m, pre, w) => {
      if (o.date) return false;
      const target = wdIndex(w);
      let d = addDays(T, 1);
      while (dow(d) !== target) d = addDays(d, 1);
      if (pre && pre.toLowerCase() === 'next' && diffDays(d, T) < 3 && dow(T) !== 0) d = addDays(d, 7);
      o.date = d;
    });
    const fixYear = (y, mo, d) => {
      let dt = new Date(y || new Date().getFullYear(), mo, d);
      if (!y && ymd(dt) < T) dt = new Date(dt.getFullYear() + 1, mo, d);
      return ymd(dt);
    };
    take(/\b(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?(?:,?\s+(\d{4}))?\b/i, (m, d, mo, y) => { o.date = fixYear(+y, MONS.indexOf(mo.slice(0, 3).toLowerCase()), +d); });
    take(/\b(?:on\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i, (m, mo, d, y) => { if (o.date) return false; o.date = fixYear(+y, MONS.indexOf(mo.slice(0, 3).toLowerCase()), +d); });
    take(/\b(?:on|by)\s+the\s+(\d{1,2})(?:st|nd|rd|th)\b/i, (m, d) => {
      if (o.date || +d > 31) return false;
      const n = new Date(); let dt = new Date(n.getFullYear(), n.getMonth(), +d);
      if (ymd(dt) < T) dt = new Date(n.getFullYear(), n.getMonth() + 1, +d);
      o.date = ymd(dt);
    });
    take(/\b(?:on\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, (m, a, b, y) => {
      if (o.date) return false;
      const d = dayFirst ? +a : +b, mo = (dayFirst ? +b : +a) - 1;
      if (mo > 11 || d > 31) return false;
      o.date = fixYear(y ? (y.length === 2 ? 2000 + +y : +y) : 0, mo, d);
    });

    // time
    const setT = (h, m, ap) => {
      h = +h; m = +(m || 0);
      if (ap) { ap = ap.toLowerCase()[0]; if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0; }
      if (h > 23 || m > 59) return false;
      o.time = hm(h * 60 + m);
    };
    take(/\b(?:at\s+|@\s*)?(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m\.|p\.m\.)?(?![\d/])/i, (m, h, mi, ap) => setT(h, mi, ap));
    take(/\b(?:at\s+|@\s*)?(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)/i, (m, h, ap) => { if (o.time) return false; return setT(h, 0, ap); });
    take(/\bat\s+(\d{1,2})\b(?!\s*(?:days?|weeks?|%|\/))/i, (m, h) => { if (o.time) return false; h = +h; return setT(h < 8 ? h + 12 : h, 0); });
    take(/\b(?:at\s+)?(noon|midday)\b/i, () => { o.time = '12:00'; });
    take(/\b(?:in the|this)\s+(morning|afternoon|evening)\b/i, (m, w) => { o.time = o.time || { morning: '09:00', afternoon: '14:00', evening: '18:00' }[w.toLowerCase()]; o.date = o.date || T; });

    // priority
    take(/(^|\s)(!{1,3})(?=\s)/, (m, sp, b) => { o.priority = Math.min(2, b.length); });
    take(/\b(urgent|asap)\b/i, () => { o.priority = 2; });

    // tags
    const spaces = ctx.spaces || [];
    s = s.replace(/#([\p{L}\d_-]+)/gu, (m, tag) => {
      const t = tag.toLowerCase();
      if (t === 'work' || t === 'job' || t === 'office') o.area = 'work';
      else if (['personal', 'home', 'life', 'me'].includes(t)) o.area = 'personal';
      else if (['call', 'errand', 'booking', 'chore', 'fix', 'visit', 'pay', 'reminder'].includes(t)) o.kind = t;
      else if (t === 'event') o.type = 'event';
      else {
        const sp = spaces.find((x) => x.name.toLowerCase().replace(/\s+/g, '') === t);
        if (sp) o.area = sp.id; else o.tags.push(tag);
      }
      return ' ';
    });

    // explicit @person and +project
    const people = ctx.people || [], projects = ctx.projects || [], clients = ctx.clients || [];
    s = s.replace(/@([\p{L}][\p{L}\d_.-]*)/gu, (m, n) => {
      const p = people.find((x) => x.name.toLowerCase().replace(/\s+/g, '') === n.toLowerCase() || x.name.toLowerCase().split(' ')[0] === n.toLowerCase());
      if (p) { o.links.push(p.id); return ` ${p.name.split(' ')[0]} `; }
      return ` ${n} `;
    });
    s = s.replace(/\+([\p{L}\d][\p{L}\d_-]*)/gu, (m, n) => {
      const p = projects.find((x) => x.name.toLowerCase().replace(/\s+/g, '').startsWith(n.toLowerCase()));
      if (p) { o.links.push(p.id); return ' '; }
      return m;
    });

    let rest = s.replace(/\s+/g, ' ').trim();

    // kind from leading verb
    if (!o.kind && /\b(fixed|repaired|serviced|fix|repair)\b/i.test(rest) && !/^(call|ring|phone|text|message)\b/i.test(rest)) o.kind = 'fix';
    if (!o.kind) for (const [k, re] of KIND_RULES) if (re.test(rest)) { o.kind = k; break; }
    if (!o.kind && /^(book|buy)\b/i.test(rest)) o.kind = 'booking';
    if (!o.kind && o.remind) o.kind = 'reminder';
    if (o.type === 'task' && !o.kind && EVENT_RE.test(rest) && o.date && !o.repeat) o.type = 'event';

    // implicit people / clients / projects by name
    const low = ` ${rest.toLowerCase()} `;
    for (const p of people) {
      if (o.links.includes(p.id)) continue;
      const full = p.name.toLowerCase();
      const first = full.split(' ')[0];
      if (low.includes(` ${full} `) || low.includes(` ${full}'s `) || (first.length >= 3 && new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '')}('s)?\\b`, 'i').test(rest))) o.links.push(p.id);
    }
    for (const c of clients) {
      const nm = (c.name || '').toLowerCase();
      if (nm.length >= 3 && low.includes(nm.split(' ')[0] + ' ') && !o.links.includes(c.id)) { o.links.push(c.id); o.area = o.area || 'work'; }
    }
    for (const p of projects) {
      const nm = p.name.toLowerCase();
      if (nm.length >= 4 && low.includes(nm) && !o.links.includes(p.id)) o.links.push(p.id);
    }
    if (!o.area) {
      const linkedWork = o.links.some((id) => { const it = ctx.get && ctx.get(id); return it && (it.type === 'client' || it.type === 'lead' || (it.type === 'project' && it.area === 'work') || (it.type === 'person' && (it.relation === 'client' || it.clientId))); });
      o.area = linkedWork || WORK_RE.test(rest) ? 'work' : ctx.area || 'personal';
    }

    if (o.repeat && !o.date) o.date = firstOccurrence(o.repeat, T);
    if (o.time && !o.date) o.date = o.time > nowHM() ? T : addDays(T, 1);
    rest = rest.replace(/\s+(on|at|by|for|in|to|the)$/i, '').replace(/^(to|and)\s+/i, '').replace(/\s+([,.;:])/g, '$1').replace(/[,;:\s]+$/, '').trim();
    o.title = cap(rest);
    return o;
  }

  Object.assign(M, {
    pad, ymd, parseYmd, today, addDays, addMonths, daysInMonth, diffDays, dow, nowHM, mins, hm, startOfWeek,
    fmtTime, fmt, relDay, ago, uid, clamp, cap, plural, initials, hashHue, norm, guessCurrency, money, moneyShort,
    occursOn, nextOccurrence, firstOccurrence, repeatLabel, WDS, WDL, parseCapture,
  });
})();
