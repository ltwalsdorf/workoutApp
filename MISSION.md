# Lift: Mission

**Make it effortless to know what to do in the gym today, do it, and remember how it went.**

This is a personal, phone-only workout tracker. It replaces the notes app and the mental math: open it, it tells you which workout is next in your routine, shows what you lifted last time, and lets you log today's numbers with as few taps as possible. Everything lives on the device. No accounts, no servers, no social feed.

---

## Who it's for

One person lifting on a repeating program (e.g. Push / Pull / Legs, Upper / Lower) who wants to:

- Walk into the gym and immediately know which workout is next
- See last session's weight or time for each exercise before starting it
- Log today's sets quickly, even mid-set with sweaty hands
- Look back at what they did and how often

## Guiding principles

1. **Fast in the gym.** The active-workout screen matters most. Big tap targets, minimal typing, and last time's numbers shown right where you type today's.
2. **Never lose a workout.** An in-progress workout persists through leaving the screen, closing the app, or the phone restarting. A workout is only finished when the user says it is.
3. **Flexible, not fussy.** Exercises can track only what makes sense for them (sets only, reps, weight, time). Nothing is required beyond the number of sets.
4. **Local and private.** All data is stored on the device. No sign-in, no network dependency. It works in a basement gym with no signal.
5. **Templates are the plan; logs are the truth.** Editing a template never rewrites history. Logged workouts record what actually happened.

---

## Core concepts

| Concept | What it is |
|---|---|
| **Exercise** | A named movement (e.g. "Leg Extension"). Remembers its most recent logged values across all workouts. |
| **Template** | A saved workout plan: an ordered list of exercises with targets, plus notes. Can be favorited and assigned a category. |
| **Category** | A label for grouping templates (Upper, Lower, Push, Pull, etc.). User-defined. |
| **Routine** | A named, ordered cycle of templates (e.g. Gym: Push → Pull → Legs → repeat). Each drives its own "next recommended workout." |
| **Workout (log)** | One performed session on a given date, created from a template or started empty. Holds actual sets/reps/weight/time, completion state, order, and notes. |

### Exercise tracking design

Every exercise always has **sets**. Each exercise then turns on any combination of three optional metrics:

- **Reps**
- **Weight** (lbs)
- **Time** (duration, e.g. 0:45)

This covers every case in the spec with one model:

| Example | Sets | Reps | Weight | Time |
|---|:-:|:-:|:-:|:-:|
| Stretch circuit — 3 sets | ✓ | | | |
| Push-ups — 3 × 15 | ✓ | ✓ | | |
| Farmer carry — 3 sets @ 70 lbs | ✓ | | ✓ | |
| Leg Extension — 3 × 12 @ 105 lbs | ✓ | ✓ | ✓ | |
| Plank — 3 × 0:45 | ✓ | | | ✓ |
| Weighted plank — 3 × 0:45 @ 25 lbs | ✓ | | ✓ | ✓ |

**Targets vs. actuals**

- In a **template**, sets and reps are written as ranges, `X-Y` (e.g. `3-4 sets × 8-12 reps`). A single number is just a range where X = Y. Weight and time targets are optional.
- In a **logged workout**, each set records actual values (e.g. set 1: 12 reps @ 105, set 2: 11 reps @ 105). Filling these in is optional; checking the exercise off is enough to count it as done.
- The metrics chosen for an exercise belong to the exercise, so "Leg Extension" always shows reps + weight wherever it appears.

**Last known values**

When an exercise is logged with values, those become its "last known" values (e.g. `Leg Extension — 3 × 12 × 105 lbs`). They are shown when the exercise card is expanded during a workout, and as grey hints inside today's empty inputs.

Hints are saved only when explicitly accepted. Checking off an exercise copies every available numeric hint into the blank set inputs, preserving values already entered. Fields without numeric predictions remain blank.

---

## Features

### Templates
- Create, edit, duplicate, and delete templates
- Ordered exercise list with set/rep ranges and optional weight/time targets
- Notes on the template and on individual exercises
- Assign to a category (Upper, Lower, Push, Pull, or custom)
- Mark as favorite; favorites sort to the top

### Routines
- Build a routine as a named, ordered list of templates; a template can appear more than once
- Any number of routines (e.g. one for the gym, one for home); each recommends its own next workout
- Each entry shows when that workout was last done
- A routine's recommendation moves on only when its recommended workout is finished (finishing a template moves on every routine where it's next)
- Doing any other workout (including another template from the routine) leaves the recommendation where it is
- **Skip** moves the recommendation to the next template without logging anything
- The routine loops back to the start after the last template

### Active workout
- Start from the recommended template, any template, a past workout, or an empty workout
- Shows the list of exercises as cards
- Tap a card to expand it: last known values, target ranges, and inputs for today's sets/reps/weight/time
- Timed exercises have a compact countdown in the expanded card, with an editable duration, start/pause/reset, and visual completion. The deadline survives collapsing the card, backgrounding, and reloading the active workout; timers never log set values automatically.
- Check off an exercise when done; it fills empty fields from the predictions, turns grey and stays in place
- Reorder exercises with up/down buttons (the order you actually did them is saved)
- Add or remove exercises for this session only, without changing the template
- Workout-level notes
- Leave the workout at any time to browse or edit other things, then resume from the home screen
- Persists across app close/reopen until the user taps **Finish**

### History
- Every finished workout is saved with its date, template, exercises, values, and notes
- Past workouts can be reopened to view or edit
- A past workout can be used as the starting point for a new one
- Each template shows how many times it has been logged

---

## Home screen

From top to bottom:

1. **Resume workout** banner, if one is in progress
2. **Next up** — one card per routine with its next template, a one-tap Start, and Skip (hidden if there are no routines)
3. **Templates** — favorites first, filterable by category, with *Add template* and *Edit* actions
4. **Past workouts** — the 3 most recent, each with its template's total log count, and a **More** button to the full history page
5. **Routines** — make or edit routines from the Routine tab

A bottom navigation bar (Home, Templates, Routine, History) jumps to each full page.

On first launch, with no templates yet, Home shows a **Create your first template** prompt. The app starts empty, with no sample data.

---

## Requirements

- **Mobile only.** Designed for a phone screen; no desktop layout.
- **Offline, on-device storage.** All data saved locally on the phone. No backend, database server, or account.
- **Durable.** Data survives app restarts. A manual export/import (e.g. a JSON file) is a good safety net against losing the phone or clearing app data.

## Out of scope (for now)

- Accounts, cloud sync, or multi-device
- Social features, sharing, leaderboards
- Exercise video/instruction library
- Coaching or auto-progression suggestions
- Wearable integrations
- Dark mode
- kg / lbs switching
- Rest timer
- Progress charts
