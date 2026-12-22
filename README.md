# Faith & Fitness

[![Playwright tests](https://github.com/Zyfrizz/Faith-and-fitness/actions/workflows/tests.yml/badge.svg)](https://github.com/Zyfrizz/Faith-and-fitness/actions/workflows/tests.yml)

A daily planner for spirit, body and mind. Set your goals once, and the app builds a weekly plan, a daily checklist, workouts from an 800+ exercise library, and progress history.

**Live app:** https://zyfrizz.github.io/Faith-and-fitness/

**Install it on your phone:** open the live app, then use your browser's *Install app* / *Add to Home Screen*. It gets its own icon, opens full screen, works offline, and updates itself when a new version is pushed.

**Releasing a new version:** bump the version in `sw.js` (`VERSION`), `js/app.js` (`APP_VERSION`) and every `?v=` tag in `index.html`, `js/app.js` and `js/store.js`.

## What it does

| Screen | What you can do |
| --- | --- |
| Today | Check off the day, read the verse or quote of the day, answer the reflection and evening review |
| Plan | See each day of the week, type new times, add or remove blocks, copy a day to every weekday |
| Goals | Reading plan, prayer, workouts per week, equipment, skills, a work schedule with hours per day, rest days |
| Workouts | Search 897 exercises, filter by equipment, use premade workouts, build and edit your own (sets, reps, weight, rest) |
| Progress | Streaks, last 7 days, a month calendar; tap any day to see what you did and wrote |
| Settings | Themes (Light, Dark, Sunrise, Forest, Ocean), Faith / Motivation / Both, backup export and import |

Faith mode shows Bible reading, prayer, a verse of the day and a reflection on it. Motivation mode swaps them for a quote of the day and a reflection. Both shows everything.

Bible reading plans: Bible in a year, New Testament, Psalms and Proverbs, or your own (pick a book range and chapters a day). The full KJV text shows in the app, and missed readings wait for you instead of being skipped.

## How it's built

- Plain HTML, CSS and JavaScript modules. No framework and no build step.
- Data is saved in the browser's `localStorage`, so there is no account or server. Use **Settings > Export backup** to keep a copy.
- Exercise data comes from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) (public domain). Bible verses are from the King James Version (public domain).

```
index.html          page shell
css/styles.css      layout and themes
js/app.js           screens and button handling
js/plan.js          builds the weekly plan from goals
js/store.js         saving, loading, backups
js/content.js       verses, quotes, reading plans, premade workouts
data/exercises.json exercise library
tests/app.spec.js   Playwright tests
```

## Run it locally

```bash
npm install
npm start          # http://localhost:4173
```

## Tests

End-to-end tests use [Playwright](https://playwright.dev) and run on a phone size (Pixel 7) and a desktop size. They cover setup, checking tasks off and reloading, verse and quote switching, reflections showing up in Progress, typing plan times, custom skills, days off, the exercise library, building and editing workouts, adding premade workouts to the plan, themes, and reset.

```bash
npx playwright install chromium
npm test
```

GitHub Actions runs the tests on every push. The HTML report is saved with each run.

## Roadmap

1. **v1:** website, saved on device, Playwright tests
2. **Done:** install to home screen (PWA) and offline use
3. Accounts and sync (Supabase), AI helper chat, reminders, meal goals
4. App Store and Google Play, home-screen widgets for the verse and quote of the day
