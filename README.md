# Clovork

A focused Pomodoro timer with ambient sounds, themes, and a distraction-free focus mode.

## Features

- **Pomodoro Timer** - Work/short break/long break cycles with customizable durations, countdown and stopwatch modes, multiple visual themes (Midnight, Sakura, Forest, Ocean, Sunset, Seasonal)
- **Ambient Sounds** - Built-in rain, cafe, fire, and lofi soundscapes using Web Audio API
- **Focus Mode** - Distraction-free fullscreen overlay
- **Breathing Exercise** - Guided breathing before sessions
- **Dark/Light/System Theme** - Full theme support with auto-switching
- **Keyboard Shortcuts** - Quick timer controls
- **Browser Notifications** - Session completion alerts
- **Picture-in-Picture & Fullscreen** - Keep the timer visible while working in other tabs

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Storage**: Browser localStorage — no server, no database, no Docker
- **Data layer**: `src/lib/store/` — a typed localStorage store for settings + React Query hooks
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

> Clovork is browser-only: your settings live in your browser's `localStorage`. Use **Settings → Data → Export** to back them up and **Import** to restore them. Clearing your browser storage (or switching devices/browsers) will reset the timer to defaults.

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (app)/             # App pages (timer, settings)
│   └── api/               # API routes (health check)
├── components/
│   ├── layout/            # App shell, page sheet
│   ├── settings/          # Settings sections
│   ├── timer/             # Timer display, controls, sound mixer, focus mode
│   └── ui/                # Reusable UI components (shadcn)
├── hooks/                 # useTimer, useKeyboardShortcuts, etc.
└── lib/                   # localStorage store, audio engine, themes, validators
```

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
