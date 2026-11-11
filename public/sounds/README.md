# Ambient sound loops

Recorded loops behind the Rain, Cafe and Fireplace tiles. Rain comes from
OpenGameArt; cafe and fireplace come from Wikimedia Commons (its MP3
transcodes). Cuts were made at MP3 frame boundaries, with no re-encoding. At playback the app crossfades the end into the start for
a seamless loop and applies a per-file level trim (`src/lib/audio/samples.ts`).

| File | Source | Author | License | Changes |
|---|---|---|---|---|
| `rain.mp3` | [Rain (loopable)](https://opengameart.org/content/rain-loopable), file `4.mp3` of the MP3 pack | Ylmir | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | None (full 37.5 s loop). Chosen as the softest of the four: least energy above 4 kHz, steadiest level |
| `cafe.mp3` | [Cafe ambiance.ogg](https://commons.wikimedia.org/wiki/File:Cafe_ambiance.ogg) | Marble Toast | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 60 s excerpt (2:00–3:00) of a 20 min recording |
| `fire.mp3` | [Campfire sound ambience.ogg](https://commons.wikimedia.org/wiki/File:Campfire_sound_ambience.ogg) (originally [Freesound #29727](https://freesound.org/people/Glaneur%20de%20sons/sounds/29727/)) | Glaneur de sons | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | First 56 s (fade-out removed); level adjusted and peaks soft-clipped at playback |

`fire.mp3` is the only file that requires attribution. The credit is also shown
in the app under **Settings → Timer → Data**. Keep it there as long as the file
is used.

If a file is missing or fails to decode, the app falls back to the synthesized
version of that sound (`src/lib/audio/generators.ts`).
