# Clovork

A gamified Pomodoro timer app with task management and productivity statistics.

## Features

- **Pomodoro Timer** - Work/short break/long break cycles with customizable durations, countdown and stopwatch modes, multiple visual themes (Midnight, Sakura, Forest, Ocean, Sunset, Seasonal)
- **Task Management** - Organize tasks with custom columns and tags, link tasks to focus sessions
- **Statistics** - Weekly, monthly, and yearly productivity tracking with streak counter, calendar heatmap, and CSV export
- **Achievements** - Unlock badges for milestones (streaks, total pomodoros, and more)
- **Ambient Sounds** - Built-in rain, cafe, fire, and lofi soundscapes using Web Audio API
- **Focus Mode** - Distraction-free fullscreen overlay
- **Breathing Exercise** - Guided breathing before sessions
- **Dark/Light/System Theme** - Full theme support with auto-switching
- **Keyboard Shortcuts** - Quick timer controls
- **Browser Notifications** - Session completion alerts

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Storage**: Browser localStorage — no server, no database, no Docker
- **Data layer**: `src/lib/store/` — a typed localStorage store + React Query hooks
- **Styling**: Tailwind CSS v4 + shadcn/ui (Radix UI)
- **State**: TanStack React Query
- **Animations**: Framer Motion

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:1000](http://localhost:1000) in your browser.

> Clovork is browser-only: all your data (tasks, sessions, settings, achievements) lives in your browser's `localStorage`. Use **Settings → Data → Export** to back it up and **Import** to restore it. Clearing your browser storage (or switching devices/browsers) will lose your data.

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (app)/             # App pages (timer, calendar, stats, settings)
│   └── api/               # API routes (health check)
├── components/
│   ├── achievements/      # Badge grid
│   ├── calendar/          # Month grid, day cell, day detail
│   ├── layout/            # App shell, page sheet, task panel
│   ├── settings/          # Settings sections
│   ├── stats/             # Calendar view, weekly review
│   ├── timer/             # Timer display, controls, sound mixer, focus mode
│   └── ui/                # Reusable UI components (shadcn)
├── hooks/                 # useTimer, useKeyboardShortcuts
└── lib/                   # localStorage store + React Query hooks, audio engine, themes, validators
```

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
