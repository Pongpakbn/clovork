# Clovork

A focused Pomodoro timer with ambient sounds, themes, and a distraction-free focus mode.

## Features

- **Pomodoro Timer** - Work/short break/long break cycles with customizable durations, countdown display, multiple visual themes (Midnight, Sakura, Forest, Ocean, Sunset, Seasonal)
- **Ambient Sounds** - Built-in rain, cafe, fire, and lofi soundscapes using Web Audio API, plus any YouTube link as a custom sound (played through YouTube's official embed player) with a desktop now-playing card (draggable anywhere, cover thumbnail, seekable progress bar, play/pause, and a collapsible queue panel: paste links, drag to reorder, see thumbnails and titles, play or remove entries). The next-track button — and a track finishing naturally — walks a saved playlist or radio mix inside YouTube's ordering, and for a single video it cycles the queue before falling back to YouTube's radio
- **Focus Mode** - Distraction-free fullscreen overlay
- **Breathing Exercise** - Guided breathing before sessions
- **Dark/Light/System Theme** - Full theme support with auto-switching
- **Keyboard Shortcuts** - Quick timer controls
- **Browser Notifications** - Session completion alerts
- **Picture-in-Picture & Fullscreen** - Keep the timer visible while working in other tabs
- **Installable (PWA)** - Service worker with offline support for the timer page

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Storage**: Browser localStorage — no server, no database, no Docker
- **Data layer**: `src/lib/store/` — a typed localStorage store for settings + React Query hooks
- **Styling**: Tailwind CSS v4 + shadcn/ui (Radix UI)
- **State**: TanStack React Query
- **Animations**: Framer Motion
- **Testing**: Vitest + Testing Library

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
│   ├── (app)/timer/       # Timer page (the app's single route)
│   ├── api/health/        # Health check endpoint
│   ├── api/yt-meta/       # YouTube oEmbed proxy (titles/thumbnails for the queue)
│   ├── error.tsx          # Route-level error boundary
│   ├── global-error.tsx   # Root layout error boundary
│   └── not-found.tsx      # 404 page
├── components/
│   ├── layout/            # App shell, page sheet
│   ├── settings/          # Settings sheet sections (in-app drawer, no page)
│   ├── timer/             # Timer display, controls, sound mixer, focus mode
│   └── ui/                # Reusable UI components (shadcn)
├── hooks/                 # useTimer, useSettings, useKeyboardShortcuts, etc.
└── lib/                   # localStorage store, audio engine, themes, persistence, validators
```

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm test` - Run the test suite once
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Run tests with coverage
