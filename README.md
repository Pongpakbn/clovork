# Poromodo

A gamified Pomodoro timer app with task management, virtual garden, and productivity statistics.

## Features

- **Pomodoro Timer** - Work/short break/long break cycles with customizable durations, countdown and stopwatch modes, multiple visual themes (Midnight, Sakura, Forest, Ocean, Sunset, Seasonal)
- **Kanban Board** - Drag-and-drop task management with custom columns and tags
- **Virtual Garden** - Plant seeds and grow a garden as you complete pomodoro sessions
- **Statistics** - Weekly, monthly, and yearly productivity tracking with streak counter, calendar heatmap, and CSV export
- **Achievements** - Unlock badges for milestones (streaks, total pomodoros, garden growth, and more)
- **Ambient Sounds** - Built-in rain, cafe, fire, and lofi soundscapes using Web Audio API
- **Focus Mode** - Distraction-free fullscreen overlay
- **Breathing Exercise** - Guided breathing before sessions
- **Dark/Light/System Theme** - Full theme support with auto-switching
- **Keyboard Shortcuts** - Quick timer controls
- **Browser Notifications** - Session completion alerts

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **API**: tRPC + Zod validation
- **Database**: SQLite via Drizzle ORM (libsql)
- **Styling**: Tailwind CSS v4 + shadcn/ui (Radix UI)
- **State**: TanStack React Query
- **Auth**: JWT + bcrypt
- **Animations**: Framer Motion

## Getting Started

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env.local
# Edit .env.local with your JWT_SECRET

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (app)/             # Authenticated pages (timer, board, stats, garden, settings)
│   ├── login/             # Login page
│   ├── register/          # Registration page
│   └── api/               # API routes (tRPC, auth cookie)
├── components/
│   ├── achievements/      # Badge grid
│   ├── garden/            # Plant renderer
│   ├── kanban/            # Board, columns, task cards
│   ├── layout/            # Sidebar, app shell
│   ├── stats/             # Calendar view, weekly review
│   ├── timer/             # Timer display, controls, sound mixer, focus mode
│   └── ui/                # Reusable UI components (shadcn)
├── hooks/                 # useTimer, useKeyboardShortcuts
├── lib/                   # TRPC client, audio engine, themes, validators
└── server/
    ├── auth/              # JWT + password utilities
    ├── db/                # Drizzle schema + database client
    └── trpc/              # Routers (auth, tasks, sessions, stats, settings, etc.)
```

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
