# Clovork

A focused Pomodoro timer with ambient sounds, themes, and a distraction-free focus mode.

## Features

- **Pomodoro Timer** - Work/short break/long break cycles with customizable durations, countdown display, multiple visual themes (Midnight, Sakura, Forest, Ocean, Sunset, Seasonal)
- **Ambient Sounds** - Built-in rain, cafe and fireplace (recorded loops, seamlessly looped via the Web Audio API — sources and licenses in `public/sounds/README.md`) and a lofi stream, plus any YouTube link as a custom sound (played through YouTube's official embed player) with a desktop now-playing card (draggable anywhere, cover thumbnail, seekable progress bar, and play/pause). Search YouTube or paste a link from the Music button; search needs a YouTube Data API v3 key in the `YOUTUBE_API_KEY` environment variable, pasted links work without it. The next-track button — and a track finishing naturally — walks a saved playlist or radio mix inside YouTube's ordering, and for a single video it continues with YouTube's radio mix
- **Media Keys** - The YouTube sound is published through the Media Session API: keyboard/headset media keys and the OS now-playing surface show the track and drive play/pause, next, previous and seek, exactly like the card's buttons
- **Focus Mode** - Distraction-free fullscreen overlay that keeps your selected Circle or Flip clock face
- **Backgrounds** - Built-in photos, a pasted link, or your own images and MP4/WebM videos (up to 100 MB each, kept in this browser's IndexedDB). Shuffle draws a new one each time the timer changes mode
- **Today's Focus** - Completed focus sessions shown below the timer and in Focus Mode; skipped sessions and breaks do not count, and the total resets each day
- **Breathing Exercise** - Guided breathing before sessions
- **Dark/Light Theme** - Follows your operating system's theme automatically
- **Keyboard Shortcuts** - Space start/pause, R reset, S skip, F fullscreen, M mute (also inside Focus Mode)
- **Browser Notifications** - Session completion alerts
- **Fullscreen** - Take the timer fullscreen for a distraction-free view; the screen stays awake while a session runs in fullscreen or Focus Mode
- **Installable (PWA)** - Service worker with offline support for the timer page

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Storage**: Browser localStorage — no server, no database, no Docker
- **Data layer**: `src/lib/store/` — a typed localStorage store for settings + React Query hooks
- **Styling**: Tailwind CSS v4 + shadcn/ui (Radix UI)
- **State**: TanStack React Query
- **Animations**: Framer Motion
- **Testing**: Vitest + Testing Library (unit), Playwright (end-to-end)

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:1000](http://localhost:1000) in your browser.

> Clovork is browser-only: your settings live in your browser's `localStorage`. Use **Timer → Data → Clear all data** to wipe them. Alert sounds and alarm volume are also in **Timer**; clock faces, themes, companions, and backgrounds are in **Appearance**. Clearing your browser storage (or switching devices/browsers) will reset the timer to defaults.

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (app)/timer/       # Timer page (the app's single route)
│   ├── api/health/        # Health check endpoint
│   ├── api/yt-search/     # YouTube search proxy (needs YOUTUBE_API_KEY)
│   ├── api/lyrics/        # Song lyrics lookup (LRCLIB)
│   ├── error.tsx          # Route-level error boundary
│   ├── global-error.tsx   # Root layout error boundary
│   └── not-found.tsx      # 404 page
├── components/
│   ├── layout/            # App shell
│   ├── settings/          # Settings sheet sections (in-app drawer, no page)
│   ├── timer/             # Timer display, controls, sound mixer, focus mode
│   └── ui/                # Reusable UI components (shadcn)
├── hooks/                 # useTimer, useSettings, useKeyboardShortcuts, etc.
└── lib/                   # localStorage store, audio/ (ambient, YouTube player, alarm), themes, persistence
e2e/                       # Playwright end-to-end tests
```

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm test` - Run the test suite once
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Run tests with coverage
- `npm run test:e2e` - Build, then run the Playwright end-to-end tests against a production server (uses your installed Chrome locally)
