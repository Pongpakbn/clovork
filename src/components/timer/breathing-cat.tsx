"use client"

/**
 * A person sitting cross-legged and taking a slow breath, drawn in the niyam-notionaly style (one
 * ink, tapered filled-path linework, its own white card so it reads on the dark dialog). `breath`
 * is 0 (exhaled, relaxed, eyes open) to 1 (full breath in: chest open, shoulders up, eyes closed);
 * `phase` shows air lines drifting into the nose on the inhale and out of the lips on the exhale.
 * All movement is CSS driven by --breath and data-phase (rules in globals.css under
 * .clovork-breathing-cat). Source art: icon-drafts/gpt-cat/loading-breathe/breathing-person-v9.svg.
 */
export function BreathingCat({ breath, phase = "idle", className }: { breath: number; phase?: "inhale" | "hold" | "exhale" | "idle"; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      fill="#231F20"
      role="img"
      aria-label="Person sitting cross-legged and breathing"
      data-phase={phase}
      className={`clovork-breathing-cat ${className ?? ""}`}
      style={{ "--breath": Math.min(1, Math.max(0, breath)) } as React.CSSProperties}
    >
<rect width="120" height="120" rx="14" fill="#FFFFFF"/>
  
  <defs>
    <g id="person8-legs">
      <path d="M60.8 83.6 C55.8 83.8 50.7 84.1 45 82.7 C37.2 80 30.8 79.6 26 82.5 C21.4 85 20.6 89.5 24.8 93.1 C28.4 96.2 34.2 97.3 41 97.7 C48.3 98.2 55.1 97.9 60.8 97.1 Z"/>
      <path d="M38.5 94.8 C36.3 95.9 37 97.7 39.8 98.2 C44 99 49 97.7 52.8 96.4 C53.6 96.1 53.8 95.5 52.3 95.1 C47.2 93.7 41.3 93.6 38.5 94.8 Z"/>
      <path fill="#FFFFFF" d="M38.6 95.8 C39.4 94.8 41.3 95.2 43.4 95.7 C46 96.4 48.8 96.2 50.6 95.9 C48.4 96.9 43.1 98 40.2 97.4 C39.1 97.2 38.4 96.7 38.6 95.8 Z"/>
      <path fill="#FFFFFF" d="M36.5 84.3 C42.1 85.5 46 88.9 51.6 91.2 C54.8 92.5 57.5 93.3 60 93.6 C55.3 93.7 51.2 92.3 47.6 90.4 C42.3 87.7 39.7 85.6 36.5 84.3 Z"/>
    </g>
    <g id="person8-neck">
      <path fill="#FFFFFF" d="M60.8 44.8 H54.9 C55 47.3 54.5 50.9 53 52.4 C55.2 55.6 57.5 56.7 60.8 56.7 Z"/>
      <path d="M55.0 45.5 Q54.4 47.8 54.1 49.0 Q53.8 50.2 53.4 51.2 L52.9 52.3 53.1 52.5 Q55.0 50.6 55.3 49.3 Q55.6 48.0 55.5 46.8 L55.4 45.5 Z"/>
    </g>
    <g id="person8-shoulders">
      <path fill="#FFFFFF" d="M60.8 56.8 C57.8 56.8 55.4 55.1 53 52.4 C49.5 53.3 46 53.9 44.8 56.2 C43.7 58.2 43.7 61.3 43 64.2 C42.1 68.3 40.8 73.4 38.4 76.8 C36.7 79.4 33.8 82.3 30.4 84.7 L34.5 85.4 C38.7 82.7 42.5 78.8 44 75.9 C45.6 72.8 46.1 67.6 46.7 64 C50.9 63 56.2 65.1 60.8 65.1 Z"/>
      <path d="M53.0 52.2 Q48.3 53.1 47.0 53.7 Q45.6 54.4 44.9 55.1 Q44.1 55.8 43.7 57.1 Q43.2 58.4 42.7 61.2 Q42.2 64.0 41.2 67.6 Q40.2 71.1 39.0 73.8 Q37.8 76.4 36.0 78.5 Q34.3 80.5 32.2 82.5 L30.2 84.5 30.6 84.9 Q35.1 81.5 37.1 79.3 Q39.0 77.2 40.4 74.4 Q41.8 71.7 42.8 68.0 Q43.8 64.4 44.3 61.6 Q44.8 58.8 45.1 57.7 Q45.5 56.6 45.9 56.0 Q46.4 55.4 47.5 54.8 Q48.7 54.1 50.9 53.3 L53.0 52.6 Z"/>
      <path d="M46.7 64.0 Q45.7 67.5 45.2 69.7 Q44.8 71.9 44.1 73.7 Q43.4 75.6 41.5 78.0 Q39.7 80.4 37.0 82.8 L34.3 85.1 34.7 85.7 Q40.5 81.2 42.6 78.7 Q44.6 76.2 45.3 74.2 Q46.0 72.1 46.3 69.9 Q46.5 67.7 46.6 65.8 L46.7 64.0 Z"/>
      <path d="M39.1 75.6 Q40.4 75.5 40.9 75.6 Q41.4 75.6 42.1 75.7 L42.8 75.8 42.8 75.8 Q41.6 75.0 41.0 75.0 Q40.4 75.0 39.7 75.3 L39.1 75.6 Z"/>
    </g>
    <g id="person8-chest">
      <path d="M48 82.35 C51.7 84.3 56.9 85.5 60.8 85.5 V88.5 C55 88.5 50 88.6 47 88.1 L42 86 C44.8 85.5 47.1 84.1 48 82.35 Z"/>
      <path fill="#FFFFFF" d="M60.8 60.5 C55 60.4 48.4 60.7 47.3 64 C46.6 67.5 47 71.1 47.6 74.4 C48.2 77.6 48.4 79.8 48 82.5 C51.8 84.8 56.4 85.8 60 85.8 H60.8 Z"/>
      <path d="M47.3 64.0 Q46.5 67.3 46.5 69.1 Q46.5 70.9 46.8 73.1 Q47.1 75.3 47.3 77.3 Q47.5 79.3 47.5 80.9 L47.6 82.5 48.4 82.5 Q48.9 79.3 48.7 77.2 Q48.5 75.1 48.1 72.9 Q47.7 70.7 47.6 69.0 Q47.5 67.3 47.4 65.7 L47.3 64.0 Z"/>
      <path d="M47.8 82.9 Q50.6 84.7 52.2 85.2 Q53.8 85.7 55.7 86.1 Q57.7 86.5 58.6 86.5 Q59.5 86.5 60.1 86.3 L60.8 86.2 60.8 85.4 Q59.5 85.1 58.7 85.0 Q57.9 84.9 56.1 84.5 Q54.2 84.1 52.7 83.7 Q51.2 83.3 49.7 82.7 L48.2 82.1 Z"/>
    </g>
    <g id="person8-collar">
      <path d="M52.9 52.5 Q54.4 54.8 55.5 55.7 Q56.7 56.6 57.8 57.0 Q58.8 57.4 59.8 57.3 L60.8 57.2 60.8 56.4 Q59.2 55.8 58.3 55.5 Q57.5 55.2 56.4 54.5 Q55.2 53.8 54.2 53.0 L53.1 52.3 Z"/>
    </g>
    <g id="person8-hands">
      <path d="M29 83.6 C26.9 84.3 25.8 85.9 26.1 87.7 C26.5 89.4 28.7 89.5 30.2 88.8 C31.5 89 32.3 88.2 33.3 87.3 C34.2 86.5 35.1 86.5 35.9 86.2 C37.1 85.8 36.4 84.65 35.4 84.1 C33.5 83 31 82.9 29 83.6 Z"/>
      <path fill="#FFFFFF" d="M29.2 84.65 C27.6 85.2 26.9 86.4 27.2 87.45 C27.55 88.5 28.85 88.55 30 87.9 C31.3 88.2 32 87.15 32.9 86.55 C33.75 85.9 34.4 85.8 35.25 85.55 C35.75 85.35 35.2 85 34.7 84.75 C33 84 30.8 84.05 29.2 84.65 Z"/>
      <path d="M28.4 88.5 Q28.8 87.7 29.0 87.4 Q29.3 87.1 29.5 86.8 L29.8 86.5 29.8 86.5 Q28.9 86.8 28.6 87.1 Q28.3 87.5 28.3 88.0 L28.4 88.5 Z"/>
    </g>
    <g id="person8-hair">
      <path d="M60.7 22.1 C57.3 20.5 52.4 21.8 48.7 24.4 C44.5 27.4 42.35 33.7 42.6 39.35 C42.75 43.2 42.2 45.8 41.2 47.35 C41 47.65 41.25 47.85 41.85 48.1 C45 49.45 49.2 49.1 51.3 47.9 C52.7 47.1 53.15 46.32 53.45 45.7 C56.2 46.95 58.65 47.4 60.7 47.2 Z"/>
      <path fill="#FFFFFF" d="M46.6 32.2 Q48.2 29.6 49.4 28.5 Q50.5 27.3 52.2 26.4 L53.9 25.5 53.9 25.5 Q50.1 26.7 48.8 27.9 Q47.6 29.2 47.1 30.7 L46.6 32.2 Z"/>
    </g>
    <g id="person8-head">
      <path fill="#FFFFFF" d="M60.7 26.3 H59.95 C58.5 26.3 56.5 30.1 53.9 32 C52.4 33.2 50.7 33.8 48.3 34.5 C48.1 35.2 48.1 36.3 48 37.3 C46.6 36.3 45.2 37.1 45.3 39 C45.4 41.2 47.3 42.4 49 42.4 C50.8 46.4 55.3 49.4 60.7 49.4 Z"/>
    </g>
    <g id="person8-jaw">
      <path d="M48.8 42.0 Q50.0 45.5 51.6 47.0 Q53.3 48.5 55.2 49.3 Q57.0 50.1 58.8 50.0 L60.6 50.0 60.6 49.1 Q57.4 48.5 55.7 47.8 Q54.1 47.1 52.5 45.9 Q50.8 44.7 49.8 43.4 L48.8 42.0 Z"/>
    </g>
    <g id="person8-eyes-open">
      <path d="M53.4 37.3 C53.5 36.5 54.1 36.1 54.7 36.3 C55.3 36.5 55.5 37.3 55.3 38 C55.1 38.6 54.5 39 54 38.7 C53.4 38.5 53.2 37.9 53.4 37.3 Z"/>
    </g>
    <g id="person8-eyes-shut">
      <path d="M52.2 36.9 Q53.1 38.2 54.0 38.3 Q54.9 38.4 55.5 37.7 L56.1 37.0 56.1 37.0 Q54.7 37.4 54.1 37.3 Q53.5 37.2 52.8 37.1 L52.2 36.9 Z"/>
    </g>
    <g id="person8-nose">
      <path d="M58.7 41.3 Q59.3 42.0 59.6 42.1 Q59.9 42.2 60.2 42.1 L60.6 42.0 60.5 41.4 Q60.0 41.3 59.7 41.3 Q59.5 41.3 59.1 41.3 L58.7 41.3 Z"/>
    </g>
    <g id="person8-mouth-closed">
      <path d="M57.5 43.8 Q58.5 44.6 59.0 44.8 Q59.5 44.9 60.0 44.9 L60.5 44.8 60.6 44.2 Q59.5 44.0 59.1 44.0 Q58.7 44.0 58.1 43.9 L57.5 43.8 Z"/>
    </g>
    <path id="person8-air-in" d="M30.9 40.0 Q33.1 41.3 34.5 41.5 Q36.0 41.7 37.6 41.4 L39.2 41.1 39.2 41.1 Q36.0 40.7 34.7 40.5 Q33.3 40.3 32.1 40.1 L30.9 40.0 Z"/>
    <path id="person8-air-out" d="M39.5 44.3 Q36.4 44.1 35.0 44.6 Q33.7 45.0 32.7 45.9 L31.8 46.7 31.8 46.7 Q34.1 46.0 35.4 45.6 Q36.6 45.2 38.1 44.7 L39.5 44.3 Z"/>
  </defs>
  <g className="breath-legs yawn-motion">
    <use href="#person8-legs"/>
    <g transform="translate(120 0) scale(-1 1)">
      <use href="#person8-legs"/>
    </g>
  </g>
  <g className="breath-neck yawn-motion">
    <use href="#person8-neck"/>
    <g transform="translate(120 0) scale(-1 1)">
      <use href="#person8-neck"/>
    </g>
  </g>
  <g className="breath-chest yawn-motion">
    <use href="#person8-chest"/>
    <g transform="translate(120 0) scale(-1 1)">
      <use href="#person8-chest"/>
    </g>
  </g>
  <g className="breath-shoulders yawn-motion">
    <use href="#person8-shoulders"/>
    <g transform="translate(120 0) scale(-1 1)">
      <use href="#person8-shoulders"/>
    </g>
    <g className="breath-collar yawn-motion">
      <use href="#person8-collar"/>
      <g transform="translate(120 0) scale(-1 1)">
        <use href="#person8-collar"/>
      </g>
    </g>
  </g>
  <g className="breath-hands yawn-motion">
    <use href="#person8-hands"/>
    <g transform="translate(120 0) scale(-1 1)">
      <use href="#person8-hands"/>
    </g>
  </g>
  <g className="breath-head yawn-motion">
    <g transform="translate(60 49) scale(1.04 .955) translate(-60 -49)">
      <use href="#person8-hair"/>
      <g transform="translate(120 0) scale(-1 1)">
        <use href="#person8-hair"/>
      </g>
      <use href="#person8-head"/>
      <g transform="translate(120 0) scale(-1 1)">
        <use href="#person8-head"/>
      </g>
      <use href="#person8-jaw"/>
      <g transform="translate(120 0) scale(-1 1)">
        <use href="#person8-jaw"/>
      </g>
    </g>
    <g className="breath-face yawn-motion">
      <g className="breath-eyes-open yawn-motion">
        <use href="#person8-eyes-open"/>
        <g transform="translate(120 0) scale(-1 1)">
          <use href="#person8-eyes-open"/>
        </g>
      </g>
      <g className="breath-eyes-shut yawn-motion">
        <use href="#person8-eyes-shut"/>
        <g transform="translate(120 0) scale(-1 1)">
          <use href="#person8-eyes-shut"/>
        </g>
      </g>
      <use href="#person8-nose"/>
      <g transform="translate(120 0) scale(-1 1)">
        <use href="#person8-nose"/>
      </g>
      <g className="breath-mouth-closed yawn-motion">
        <use href="#person8-mouth-closed"/>
        <g transform="translate(120 0) scale(-1 1)">
          <use href="#person8-mouth-closed"/>
        </g>
      </g>
      <g className="breath-mouth-soft yawn-motion">
        <ellipse cx="60" cy="44.25" rx="1.58" ry=".92"/>
      </g>
    </g>
    <g className="breath-air-in yawn-motion">
      <use href="#person8-air-in" style={{ "--d": "-5px", "--delay": "0s" } as React.CSSProperties}/>
      <g transform="translate(120 0) scale(-1 1)">
        <use href="#person8-air-in" style={{ "--d": "-5px", "--delay": "0s" } as React.CSSProperties}/>
      </g>
    </g>
    <g className="breath-air-out yawn-motion">
      <use href="#person8-air-out" style={{ "--d": "-6px", "--delay": "0s" } as React.CSSProperties}/>
      <g transform="translate(120 0) scale(-1 1)">
        <use href="#person8-air-out" style={{ "--d": "-6px", "--delay": "0s" } as React.CSSProperties}/>
      </g>
    </g>
  </g>
  <g className="breath-accents"/>
    </svg>
  )
}
