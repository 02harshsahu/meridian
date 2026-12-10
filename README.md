# Meridian — a calm life manager

One app for work and life: today's plan drawn as the sun's path, a calendar of everything,
clients / projects / a new-business pipeline, personal tasks, people to call, notes,
personal projects, habits and routines, and a mood journal. It nudges you about what you
might be forgetting and closes each workday with a wrap-up review.

## What's inside

| Area | What it does |
| --- | --- |
| **Today** | Ambient sky that follows the time of day, the day arc (your timed plans as beads on the sun's path), carried-over tasks, scheduled items, calls to make, rituals, a mood check-in and "you might be forgetting" nudges. |
| **Calendar** | Month and week views of tasks, recurring routines, events, project deadlines, lead follow-ups and birthdays. Each day shows your journal mood and a habit ribbon. Layers can be toggled. |
| **Work** | Overview (desk, deadlines, follow-ups, outreach goal, where work comes from), Clients, Projects with progress, and a drag-and-drop Pipeline (Ideas → Reached out → In talks → Proposal → Won/Lost). Won deals convert into a client + project in one click. |
| **Life** | Tasks (Today / Upcoming / Inbox / Done, filter by call, errand, booking, chore, fix, visit, bill, reminder), People (keep-in-touch cadence, call log, birthdays), Personal projects (learning, writing, home, health, creative + your own kinds, with time logging) and Notes (`[[links]]`, `@people`, checklists). |
| **Habits** | Morning / afternoon / evening routines, 7-day check-off grid, streaks, 30-day rate and a 14-week heat map. |
| **Journal** | Date-wise entries: mood (as weather), energy, feelings, the day, gratitude, plus everything you did that day. 15-week mood map. |
| **Wrap-up** | Opens at your wrap-up time on workdays: what's still open (one tap to tomorrow), what you might be forgetting, rituals left, tomorrow's plan, one journal line. In the claude.ai version you can also ask Claude to look for anything else (it never sees your journal). |
| **Smart bits** | Plain-language capture ("Call Mom Sunday 6pm", "Get the AC serviced on 20 Dec", "Water plants every 3 days #home"), learned routines from things you repeat, keep-in-touch nudges, missing trip bookings, gifts for parties and birthdays, overdue follow-ups, deadlines at risk, long-waiting repairs, weekly outreach pace. Every suggestion can be accepted, edited or dismissed. |
| **Everything links** | Any item can link to any other; notes and journal entries link automatically through `[[Title]]` and `@Name`. Each item shows what it's connected to. |
| **Customise** | Your own spaces (e.g. Home renovation), project kinds, feelings, lead sources, outreach goal, currency, work hours and days, wrap-up time, sky mode, and which sections appear. |

Keyboard: **N** add anything · **Ctrl/⌘ K** or **/** search and commands · **Esc** close.

## Where it runs

* **claude.ai artifact** (phone via the Claude app, web, and the Claude desktop app's *Install as app*):
  data syncs privately to your Claude account; desktop install adds its own window, dock badge
  and system notifications.
* **Installable web app (PWA)** — this folder is a complete static site. Host it anywhere
  (GitHub Pages, Netlify, Vercel, Cloudflare Pages) and use *Add to Home Screen* on iOS/Android
  or *Install app* in Chrome/Edge on desktop. Works offline; data is stored in the browser.

Run locally:

```bash
python3 -m http.server 8080
```

then open http://localhost:8080.

### Reminders when the app is closed

Browsers can't wake a closed web app without a push server, so Meridian reminds you while it
is open (and as system notifications when installed). For alerts even when it's closed, use
**Settings → Reminders → Add to my calendar (.ics)**: it exports the next 60 days of timed
tasks, events, birthdays and the daily wrap-up with alarms into Apple, Google or Outlook
Calendar.

## Files

```
index.html               app shell
css/app.css              all styles (light + dark, four sky palettes)
js/vendor/htm-preact.umd.js  Preact + htm (13 KB, no build step)
js/core.js               dates, recurrence, natural-language capture parser
js/store.js              data model, local cache, claude.ai cloud sync, sample data
js/brain.js              calendar entries, pattern detection, nudges, reminders, .ics, Ask Claude
js/ui.js                 icons, primitives, item drawer, capture, command palette
js/views-*.js            Today, Calendar, Wrap-up · Work · Life, Habits, Journal, Settings
js/app.js                navigation, routing, platform integration, boot
manifest.webmanifest, sw.js, icons/   PWA install + offline
```

Backups: Settings → Your data → Copy / Download backup, and Restore from a backup.
