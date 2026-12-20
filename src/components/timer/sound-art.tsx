import type { SoundKey } from "@/hooks/use-settings"

// Round tile pictures for the sound tray (rain, cafe, fireplace, lofi, YouTube): small flat illustrations
// drawn with plain SVG shapes so they cost no network request. Gradient ids carry a prefix so several
// copies on one page never clash.
const ART: Record<SoundKey, React.ReactNode> = {
  rain: (
    <>
      <rect width="80" height="80" fill="#525482" />
      <path d="M0 55 23 30 49 52 69 28 90 52V80H0" fill="#82799b" />
      <path d="M0 55 38 45 80 59V80H0" fill="#332c50" />
      <path d="M0 60H80M26 0V80" stroke="#312341" strokeWidth="5" />
      <path
        d="m14 21-5 9m34-20-6 13m24 0-7 16M16 47l-3 7m30-16-5 11m36-5-5 12M50 61l-4 9m-19-6-4 8"
        stroke="#c4dfff"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </>
  ),
  cafe: (
    <>
      <rect width="80" height="80" fill="#986052" />
      <path d="M0 43H80V80H0" fill="#60374b" />
      <ellipse cx="40" cy="62" rx="29" ry="7" fill="#d59879" />
      <path d="M54 36C77 29 68 56 54 52" fill="none" stroke="#ffe1b4" strokeWidth="5" />
      <path d="M18 33H58Q57 63 39 62T18 33" fill="url(#snd-cream)" />
      <ellipse cx="38" cy="33" rx="20" ry="6" fill="#69393d" stroke="#ffdfa9" strokeWidth="3" />
      <path d="M32 23q4-5 0-12m12 12q5-5 0-12" fill="none" stroke="#ffdfad" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  fire: (
    <>
      <rect width="80" height="80" fill="#74424c" />
      <path d="M5 30H75V73H5Z" fill="#301d36" />
      <path d="M0 21H80M0 70H80" stroke="#b9745c" strokeWidth="7" />
      <circle cx="40" cy="48" r="38" fill="url(#snd-aura)" />
      <path d="M40 66Q16 63 26 39L32 46Q41 36 39 24Q53 36 51 47L57 42Q66 63 40 66" fill="#ff8b54" />
      <path d="M40 65Q26 63 41 43Q56 62 40 65" fill="#ffdf82" />
      <path d="m19 66 39-6m-37 0 36 6" stroke="#af614e" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  lofi: (
    <>
      <rect width="80" height="80" fill="#8e6581" />
      <circle cx="37" cy="40" r="32" fill="#2c2039" />
      <circle cx="37" cy="40" r="23" fill="none" stroke="#473650" strokeWidth="6" />
      <path d="M37 40 16 18 28 10ZM37 40 60 61 48 69Z" fill="#59445e" />
      <circle cx="37" cy="40" r="11" fill="#e39580" />
      <circle cx="37" cy="40" r="3" fill="#522f47" />
      <path d="M69 11V44L54 58" stroke="#ffe3b3" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  youtube: (
    <>
      <rect width="80" height="80" fill="url(#snd-sky)" />
      <circle cx="52" cy="30" r="13" fill="#ffe8b3" />
      <path d="M0 42 23 24 38 42 47 36 80 59V80H0" fill="#865674" />
      <path d="M0 60 26 47 46 52 80 34V80H0" fill="#523752" />
      <path d="M0 60 35 55 80 64V80H0" fill="#2c233e" />
      <rect x="18" y="25" width="44" height="31" rx="9" fill="#592939" opacity=".9" />
      <path d="M35 32 49 40 35 48Z" fill="#fff1d7" />
    </>
  ),
}

export function SoundArt({ sound, className }: { sound: SoundKey; className?: string }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="snd-cream" x2=".25" y2="1">
          <stop stopColor="#ffe7bc" />
          <stop offset="1" stopColor="#efb48b" />
        </linearGradient>
        <radialGradient id="snd-aura">
          <stop stopColor="#ffcd82" stopOpacity=".8" />
          <stop offset=".35" stopColor="#ff9962" stopOpacity=".32" />
          <stop offset="1" stopColor="#ff854a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="snd-sky" x2="0" y2="1">
          <stop stopColor="#242041" />
          <stop offset=".35" stopColor="#765685" />
          <stop offset=".71" stopColor="#e69091" />
          <stop offset="1" stopColor="#ffbc90" />
        </linearGradient>
      </defs>
      {ART[sound]}
    </svg>
  )
}
