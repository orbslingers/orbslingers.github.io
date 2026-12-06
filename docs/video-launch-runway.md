# OrbSlingers™ v1.0.0 — AI Video Production Package (Runway)

Complete shot-by-shot production document for generating the official
website launch video with an AI video model (Runway). 90 seconds, 16:9
horizontal cinema.

**How to use:** prepend the GLOBAL STYLE BLOCK to every generation prompt.
Shots marked `TYPE: AI` are fully generated. Shots marked `TYPE: LIVE+`
use your real screen recordings of orbslingers.github.io — the AI is used
for transitions, overlays, particles, and motion graphics, NOT to fake the
UI (fake UI looks cheap and wrong).

---

## GLOBAL STYLE BLOCK (paste at the top of EVERY prompt)

```
Act as an elite commercial director and trailer cinematographer. Always
compose shots for widescreen 16:9 horizontal cinema format using Rule of
Thirds framing. Focus on high-impact visual storytelling, dramatic studio
and rim lighting, and dynamic yet ultra-smooth camera movements
(slow-motion push-ins, sweeping crane shots, and precision tracking).
Keep the main subject in crisp focus with shallow depth of field. Ensure
photorealistic textures, high contrast, rich color grading (deep obsidian
blacks, royal violet, emerald #10b981 accents), and seamless motion
physics without artifacts. No text artifacts, no warped geometry, no
flickering.
```

**Global negative prompt:**
```
text, watermark, logo distortion, extra fingers, flicker, jitter,
oversaturated, cartoon, low resolution, cropped subject
```

**Consistency rules:**
- Brand orb = glowing sphere, deep violet core `#7c3aed`, emerald rim
  light `#10b981`, subtle particle trail. Describe it identically every
  time so the model keeps it consistent.
- The actual logo is an SVG — AI video will mangle it. **Never ask the AI
  to render the logo.** Generate logo shots as abstract orb/light, then
  overlay the real `logo-orbslingers.svg` in post (CapCut/Premiere).
- UI footage: real screen recordings only. AI adds atmosphere around them.

---

## SHOT LIST — 1:30 CINEMATIC CUT

### ACT 1 — HOOK (0:00–0:12)

| # | Time | Type | Duration | Content |
|---|------|------|----------|---------|
| 1 | 0:00–0:05 | AI | 5s | **THE HOOK** — see dedicated prompts below |
| 2 | 0:05–0:09 | AI | 4s | Orb resolves into light burst → particles collapse inward |
| 3 | 0:09–0:12 | LIVE+ | 3s | Real logo SVG centered on `#080d14`, slow zoom-in; AI adds floating ember particles + vignette |

#### Shot 1 — HOOK prompt (choose the strongest, generate 4 variants):

**Variant A — "The Orb" (recommended):**
```
Extreme macro close-up of a luminous orb — deep violet core with emerald
rim lighting — ricocheting through pure darkness like a marble in slow
motion. Neon trajectory light trails fade behind it. The orb bounces off
an invisible wall with a shockwave of violet particles. Shallow depth of
field, photorealistic glass-like surface, dramatic chiaroscuro lighting,
16:9 cinema. The orb fills the right third of frame per Rule of Thirds.
```

**Variant B — "Portal" :**
```
A glowing violet orb rises from bottom of frame in slow motion, trailing
emerald light particles, as the camera cranes upward revealing it is
hovering before a vast dark digital interface space. Rim lighting on the
orb, volumetric fog, ultra-smooth camera move, cinematic 16:9.
```

**Variant C — "Impact" :**
```
Two luminous orbs — one violet, one emerald — collide in mid-air in
ultra slow motion, exploding into a symmetric ring of light particles and
glass-like debris. Camera locked off, shockwave lighting the dark scene,
high contrast, photorealistic, 16:9 cinema.
```

**Variant D — "Data Rain" :**
```
Slow dolly through a dark digital void where glowing violet data streams
and emerald particles flow horizontally like a river. One bright orb
travels through the streams toward camera, shallow depth of field, rim
lighting, cinematic 16:9.
```

**Hook text overlay (post):** none on 0:00–0:05 — let the visual hook.
At 0:05–0:09 overlay: `something is coming` (small, fades).
At 0:09–0:12: **OrbSlingers™** fades in under logo.

**Audio:** 0:00–0:04 silence → sub-bass drone; orb hit = deep impact;
0:09 logo = whoosh + shimmer.

---

### ACT 2 — THE WEBSITE REVEAL (0:12–0:30)

| # | Time | Type | Duration | Content |
|---|------|------|----------|---------|
| 4 | 0:12–0:17 | LIVE+ | 5s | Screen recording: homepage hero, slow scroll. **AI/grade:** teal-shadow grade, vignette, ember particles drifting up from bottom edge, subtle chromatic glow on showcase card edges |
| 5 | 0:17–0:22 | LIVE+ | 5s | Screen recording: hover showcase card → purple border ignites. **Overlay text:** `Mods & Originals` kinetic type. **SFX:** whoosh |
| 6 | 0:22–0:26 | LIVE+ | 4s | Punch-cut to game badge `Mod` + `Requires Zuma Deluxe` disclaimer. **Overlay:** `Fan-made. Clearly labeled.` |
| 7 | 0:26–0:30 | AI | 4s | **TRANSITION SHOT** — camera flies THROUGH a wall of floating translucent glass panels (like flying through a browser window), violet light streaks. Bridges to Workshop |

#### Shot 7 transition prompt:
```
Camera flies forward through a dark void filled with floating translucent
glass UI panels and holographic light streaks, violet and emerald
accents, shallow depth of field, motion blur at edges, seamless
forward-tracking shot, cinematic 16:9, photorealistic.
```

---

### ACT 3 — WORKSHOP MONTAGE (0:30–0:50)

All LIVE+ footage, rapid cuts on music beats. Each shot 3–4s.
AI additions: HUD frame corners, scanline overlay (very subtle, 5%
opacity), floating particle embers, light-leak transitions between cuts.

| # | Time | Live action | Overlay text | Transition out |
|---|------|-------------|--------------|----------------|
| 8 | 0:30–0:34 | Workshop page → type "zuma" in search, results filter | `Search. Filter. Sort.` | whip-pan left |
| 9 | 0:34–0:38 | Click mod → detail page → scroll to star rating, click a star | `Rate & review` | zoom-through |
| 10 | 0:38–0:42 | Back to workshop → click heart favorite → fills with color | `Favorites` | glitch (2 frames) |
| 11 | 0:42–0:46 | Click **Install** → dialog appears explaining launcher/manual download | `One-click install` | light-leak |
| 12 | 0:46–0:50 | `/download` page → launcher section, "coming soon" state | `Launcher — coming soon` | whip-pan up |

**Audio:** snare on every cut 0:30–0:50; rising build.

---

### ACT 4 — GLOBAL FEATURES (0:50–1:10)

| # | Time | Type | Duration | Content |
|---|------|------|----------|---------|
| 13 | 0:50–0:55 | LIVE+ | 5s | Language switcher → select Bahasa Indonesia, whole UI re-renders. **Overlay:** `7 languages` — small flags cascade in corner (post) |
| 14 | 0:55–1:00 | LIVE+ | 5s | Music player bottom-right → press play → equalizer bars animate. **AI accent:** golden-violet glow pulse synced to bars (post glow) |
| 15 | 1:00–1:05 | LIVE+ | 5s | Google login → Follow Blitz Orb → notification bell badge appears. **Overlay:** `Follow for launch news` |
| 16 | 1:05–1:10 | LIVE+ | 5s | `/news` → scroll Welcome article. **Overlay:** `News & updates` — build peaks |

---

### ACT 5 — CLIMAX & ENDCARD (1:10–1:30)

| # | Time | Type | Duration | Content |
|---|------|------|----------|---------|
| 17 | 1:10–1:17 | AI+POST | 7s | **KLIMAX** — AI generated: explosive ring of violet/emerald particles expanding outward from center, then all feature screenshots (from your recordings) slam into a 4-up grid with speed ramps. Kinetic typography **`v1.0.0`** slams in with screen shake (2 frames). **Music: DROP** |

**Shot 17 particle-burst prompt:**
```
Cinematic explosion of a luminous violet orb bursting outward into a
perfect symmetric ring of emerald and violet light particles and fine
glass debris, expanding toward camera in ultra slow motion then
accelerating, dramatic rim lighting, high contrast, photorealistic,
16:9 cinema frame.
```

| # | Time | Type | Duration | Content |
|---|------|------|----------|---------|
| 18 | 1:17–1:23 | LIVE+POST | 6s | Real logo SVG centered on dark bg, gentle float; URL `orbslingers.github.io` types in below (post). Soft god-ray from top |
| 19 | 1:23–1:27 | POST | 4s | Two CTA buttons materialize: `💬 Discord` `▶ YouTube` — emerald/violet gradient pills with glow pulse (build in post, not AI) |
| 18b | 1:27–1:30 | — | 3s | Fade to black. Silence except reverb tail |

**End card (post, exact):**
```
OrbSlingers™ v1.0.0
orbslingers.github.io

💬 Discord: discord.com/invite/je556JzkSc
▶ YouTube: @MrUpdateZuma
```

---

## EDITING & FINISHING (post-production)

1. **Color grade:** shadows → deep teal `#0a0f14`, highlights → warm amber;
   keep UI footage readable (don't crush contrast on screenshots).
2. **Overlays:** all text in Oxanium/Plus Jakarta Sans; kinetic type with
   80ms ease-out; `v1.0.0` gets a 2-frame impact shake.
3. **Logo integrity:** always overlay the real SVG — AI will not reproduce
   it faithfully. Same for any URL text.
4. **Audio mix:** music -14 LUFS, SFX peaks -6 dB, voice-over (if used)
   -18 LUFS. End with 1.5s reverb tail.
5. **Safe areas:** keep text inside central 80% for YouTube UI overlays.
6. **Export:** 1080p30 or 4K30 H.264, bitrate 12–20 Mbps.

## RECORDING CHECKLIST (before the AI edit)

- [ ] accentColor = `#10b981` in Admin (not magenta)
- [ ] OBS 1080p60, browser zoom 110–125%, notifications off
- [ ] Record each live segment 2× — pick smoothest
- [ ] Hover states: pause 1s on purple card border so the glow is visible
- [ ] Login segment: use demo account or blur email/name in post
- [ ] Music player: let equalizer run 3s before cutting

## SHOT COUNT SUMMARY

- AI-generated shots: 4 (hook variants + transition + climax burst)
- Live+enhanced shots: 12
- Post-only shots: end card + CTA + kinetic type
- Total runtime target: **90.0s** — trim montage shots first if over
