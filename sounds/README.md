# sounds/

Drop mp3 files here with these exact names. The game loads them lazily on
first use; missing files produce one console warning each, and SFX fall back
to synthesized beeps so the game stays audible either way.

## Music (one looping track per world)

| File | World | Suggested vibe |
| --- | --- | --- |
| `music_genesis.mp3` | GENESIS | sparse ambient pulses, slow build |
| `music_arcadia.mp3` | ARCADIA | driving synthwave, arcade energy |
| `music_voidspace.mp3` | VOIDSPACE | drifting pads, distant and lonely |
| `music_prismatica.mp3` | PRISMATICA | bright, saturated, melodic |
| `music_terminus.mp3` | TERMINUS | degraded, glitchy, urgent |

Format: mp3, ~192 kbps. Author them to loop cleanly (no silence at head or
tail) — playback uses Web Audio's seamless `loop = true`, so any gap in the
file becomes an audible hiccup. Tracks crossfade over 1.5 s when changing
worlds; switching levels within a world does not restart the music.

## Sound effects (one-shots)

| File | Plays when |
| --- | --- |
| `sfx_ball_hit.mp3` | ball strikes a paddle digit |
| `sfx_score.mp3` | a point lands |
| `sfx_level_up.mp3` | level cleared |
| `sfx_game_over.mp3` | final life lost |
| `sfx_menu_select.mp3` | menu confirm / volume tick |

Keep SFX short (< 1 s) and normalized to a consistent loudness — volumes are
mixed in-game via the SFX slider, not per-file.
