// Lyrics helpers: turn a YouTube video title into a search query, parse the
// synced ("LRC") format and find the line being sung. Pure functions; the
// network lives in /api/lyrics.

export interface LyricLine {
  t: number // seconds from the start of the track
  text: string
}

// Words YouTube uploaders append that never belong to a song title.
const NOISE = /\s*[(\[【][^)\]】]*\b(official|lyrics?|lyric video|audio|video|mv|m\/v|hd|hq|4k|remaster(?:ed)?|live|visuali[sz]er|music video)\b[^)\]】]*[)\]】]/gi
const TRAILING = /\s*[-–|]\s*(official|lyrics?|audio|music video|topic)\b.*$/i

/** "Artist - Song (Official Video)" -> "Artist Song". Best effort only. */
export function lyricsQueryFromTitle(title: string): string {
  return title
    .replace(NOISE, "")
    .replace(TRAILING, "")
    .replace(/\s+-\s+Topic$/i, "")
    .replace(/\s*[-–—|]\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
}

const LRC_LINE = /^\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\](.*)$/

/** Parse "[mm:ss.xx] text" lines; unsynced text yields an empty array. */
export function parseLrc(raw: string): LyricLine[] {
  const out: LyricLine[] = []
  for (const row of raw.split(/\r?\n/)) {
    const m = LRC_LINE.exec(row.trim())
    if (!m) continue
    const frac = m[3] ? Number(`0.${m[3]}`) : 0
    out.push({ t: Number(m[1]) * 60 + Number(m[2]) + frac, text: m[4].trim() })
  }
  return out.sort((a, b) => a.t - b.t)
}

/** Index of the line being sung at `time`, or -1 before the first line. */
export function activeLyricIndex(lines: LyricLine[], time: number): number {
  let lo = 0
  let hi = lines.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].t <= time) {
      ans = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return ans
}
