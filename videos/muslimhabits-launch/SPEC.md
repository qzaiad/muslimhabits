# Your week has a shape

GOAL:    a viewer sees that MuslimHabits follows a Muslim's week (Friday, Monday, Thursday) and creates an account
OUTPUT:  HyperFrames, 1080 x 1920, 30 fps
TIME:    30 s x 30 fps = 900 frames; no music (sound effects only, at the person's request)
LOOK:    flat ground #f7f4ec, ink #1d2a24, emerald #1f6f55, gold #f6e9c8 / #6b4706 for Friday and streaks only;
         Geist 700 headlines 76-136 px at -2.5% tracking, Noto Sans Arabic; app UI at 2x, radius 32 px,
         card shadow 0 8px 28px rgba(29,42,36,.05); no gradients, glow or grain
OBJECTS: seven day tiles, the habit grid, the real Today and Stats screens, a fingertip
MOTION:  enter power3.out 12 frames, move power2.inOut 15 frames, tap press 4 frames; day tiles stagger 3 frames
SHOTS:   see STORYBOARD.md
BANNED:  dark ground, glow, particles, mosque or crescent imagery, confetti, badges, everything fading up
QA:      snapshot each poster time; streak, progress count and date agree across frames 4-7

Screens are rebuilt from components/ and messages/ with sample data. Dates are sample values: Friday 18 December 2026.
