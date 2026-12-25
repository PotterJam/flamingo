# Arena grenade blast

`blast.mp3` layers three [CC0](https://creativecommons.org/publicdomain/zero/1.0/) recordings from Freesound over a short synthesized thump. It is a sharp, dry crack with little sub-bass, so it reads as a frag grenade instead of a demolition charge. The highs fade after 0.13 seconds so the tail does not crackle.

| Layer | Recording | Start (seconds) |
| --- | --- | --- |
| frag | [qubodup, M67 fragmentation grenade](https://freesound.org/people/qubodup/sounds/67472/) | 0.0024 |
| crack | [misosound, booming punchy explosion](https://freesound.org/people/misosound/sounds/251759/) | 0.0965 |
| body | [SamsterBirdies, explosion large](https://freesound.org/people/SamsterBirdies/sounds/587886/) | 0 |
| thump | sine falling from 185 to 75 Hz | 0 |

The clip peaks at about -1 dBFS and plays at a gain of 1.2 in `acoustics.ts`. The `ceiling` in `sound.ts` keeps overlapping blasts from clipping, and `trim` cancels the makeup gain it adds, so other sounds keep their level.
