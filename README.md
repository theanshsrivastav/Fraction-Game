# 🥧 Fraction Kitchen — Design Document

> An interactive circular-model fraction game, built as a single dependency-free web page.

**Stack:** HTML5 · CSS3 · Vanilla JS · SVG · Web Audio API &nbsp;|&nbsp; **Bundle size:** ~18 KB &nbsp;|&nbsp; **Dependencies:** none

## 1. Overview

Fraction Kitchen teaches part-to-whole fraction reasoning through a circular "pie" model. Each level shows a target fraction; the player fills or empties pie wedges using **Add Piece** / **Remove Piece** until the shaded portion matches the target, with immediate feedback either way.

**Audience:** Grades 3–5. **Learning objectives:** denominator = number of equal parts, numerator = how many are selected, translate between written and visual fractions, and self-correct from immediate feedback rather than a single end-of-level grade.

## 2. Core Gameplay Mechanics

| Element | Behavior |
|---|---|
| **Pie model** | SVG circle split into *N* equal wedges, *N* = level's denominator (2–10) |
| **Target fraction** | Random numerator (1 to N−1) shown above the pie, e.g. `3 / 5` |
| **Add Piece** | Shades the **first unshaded** wedge in clockwise index order |
| **Remove Piece** | Un-shades the **last shaded** wedge (highest index) |
| **Direct tap** | Bonus affordance — tap/keyboard-select any wedge to toggle it directly |
| **Feedback** | `Correct!` (green + confetti + chime) · `Too many pieces` (red) · neutral `Keep going…` |

### Level progression

| Levels | Range | Why |
|---|---|---|
| 1–2 | 1/2 | Simplest possible split |
| 3–4 | 1/3 – 2/3 | Thirds — doesn't divide evenly |
| 5–6 | 1/4 – 3/4 | Quarters |
| 7 | x/5 | Fifths — less "clean" slices |
| 8–9 | x/6 | Sixths — smaller angles, tests precision |
| 10–11 | x/8 | Eighths — visual density ceiling |
| 12 | x/10 | Tenths — bridges to decimal/percent |

Sequence wraps (modulo) past level 12, so the game never hard-stops.

## 3. Visual Design

**Identity:** "Fraction Kitchen" — a bakery/pizzeria world, so a circular fraction reads naturally as a pie or pizza being sliced, instead of a generic ed-tech blue dashboard.

| Token | Hex | Usage |
|---|---|---|
| Crust Cream | `#FFF6E9` | Background |
| Plum | `#3E2233` | Primary text |
| Toast Orange | `#FF8C42` | Filled slices, Add button |
| Sage | `#2EC4B6` | Correct / success state |
| Berry | `#E63946` | Incorrect / Remove button |
| Crumb | `#F1E3CE` | Unfilled slice |

**Type:** Baloo 2 (display — rounded, playful) + Nunito (body — legible at small sizes).
**Signature moment:** a spring "pop" on every wedge toggle plus a confetti burst on success — the one flourish is reserved for the action the game is actually teaching.

## 4. Audio Design

All sound is **synthesized at runtime** via the Web Audio API (oscillator + gain nodes) — no `.mp3`/`.wav` assets, zero load-time cost, no licensing concerns.

| Event | Sound |
|---|---|
| Add / Remove | Short triangle-wave ticks, pitched apart so they're distinguishable by ear |
| Correct | Rising three-note sine chime + confetti |
| Incorrect / full / empty | Low sawtooth buzz |
| Level up | Square-wave three-note flourish |

A mute toggle sits in the corner of the screen.

## 5. Technical Architecture — Why Not Unity?

This was built in raw HTML/CSS/JS instead of Unity WebGL, and that choice is deliberate, not a shortcut:

> **A Unity WebGL build is notoriously heavy** — even a project with nothing but a circle on screen ships a runtime + WASM payload that typically lands in the **20–40 MB** range before a single frame renders. Public-school networks are frequently bandwidth-capped, shared across a full classroom of devices, and sometimes running on aging Chromebooks — a 30 MB load is a real barrier to *starting the lesson*, not just an optimization nice-to-have.

By contrast, this build is a **single ~18 KB HTML file** (well under a 50 KB target), with two Google Font requests as the only network dependency and a graceful system-font fallback if those fail. No engine runtime, no WASM to compile, no build step — it opens instantly on a 3-year-old tablet over school wifi, and drops straight into an LMS iframe.

| | Unity WebGL | Fraction Kitchen |
|---|---|---|
| Typical payload | 20–40 MB | ~18 KB |
| Runtime dependency | Engine + WASM | None |
| Cold load on school wifi | Seconds–minutes | Near-instant |
| Build step | Required | None |

**Performance & accessibility:** one SVG pie is generated per *level* (not per frame) — no render loop, page is idle until a click. Wedge count never exceeds 10, so re-render is instant. All controls are real, keyboard-accessible elements with visible focus states and an `aria-live` feedback region; `prefers-reduced-motion` is respected.

## 6. Future Enhancements

- Mixed numbers / improper fractions, and simplification challenges (reduce `4/8` → `1/2`)
- Adaptive difficulty based on rolling accuracy instead of a fixed level list
- Teacher dashboard summarizing accuracy per denominator, backed by persisted progress

## 7. Requirements Checklist

| Requirement | Status |
|---|---|
| Circular fraction representation | ✅ |
| Add/Remove buttons with specified logic | ✅ |
| Randomized target fraction per level | ✅ |
| Immediate correct/incorrect feedback | ✅ |
| Sound effects | ✅ |
| Intuitive, appealing UI | ✅ |
| Performance optimization | ✅ ~18 KB, no engine runtime |
| Well-commented, organized code | ✅ |
| Design document | ✅ this file |