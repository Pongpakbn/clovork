// Public audio API. Split by concern:
//   ambient.ts        — mixer entry points (rain/cafe/fire, lofi stream, dispatch)
//   generators.ts     — procedural Web Audio noise graphs
//   youtube-player.ts — the YouTube IFrame player and radio navigation
//   alarm.ts          — end-of-session alarm and breathing cues
//   context.ts        — shared AudioContext helpers
export { playSound, stopSound, setVolume, stopAll } from "./ambient"
export {
  YT_PLAYER_HOST_ID,
  setYouTubeUrl,
  getYouTubePlayerInfo,
  youTubeLoadedRefKey,
  toggleYouTubePlayback,
  seekYouTubeTo,
  restartYouTubeTrack,
  nextYouTubeTrack,
  previousYouTubeTrack,
  playYouTubeUrl,
  cueYouTubeUrl,
  startYouTubeRadio,
  setYouTubeRepeat,
  setYouTubeShuffle,
  suspendYouTube,
  playSavedYouTube,
  type YouTubePlayerInfo,
} from "./youtube-player"
export { ALARM_SOUNDS, playAlarm, playBreathCue, type AlarmType } from "./alarm"
