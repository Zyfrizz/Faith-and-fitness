// Saving and loading. Everything lives in this browser's localStorage,
// so the app works without an account or a server.
import { READING_PLANS, SKILL_OPTIONS } from './content.js?v=1.11';

export const STORAGE_KEY = 'faith-fitness-v1';

export function todayKey(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key, n) {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return todayKey(d);
}

// Monday = 0 ... Sunday = 6
export function weekdayIndex(key) {
  return (parseKey(key).getDay() + 6) % 7;
}

export function defaultState() {
  return {
    version: 1,
    setupDone: false,
    theme: 'light',
    showTimes: false,
    // Your own block names for Plan > Add a block. You can add and delete these.
    customBlocks: ['Rest', 'Free time'],
    mode: 'both',
    goals: {
      readingPlan: 'Bible in a year',
      readingPlans: [...READING_PLANS],
      customPlans: {},
      prayer: true,
      reflection: true,
      workoutsPerWeek: 4,
      workoutTime: 'morning',
      workoutLength: 35,
      skills: ['Guitar'],
      skillOptions: [...SKILL_OPTIONS],
      equipment: ['body only', 'dumbbell', 'bands'],
      work: [0, 1, 2, 3, 4, 5, 6].map(d => ({ on: d < 5, start: '08:00', end: '17:00' })),
      restDays: [6]
    },
    plan: null,
    planHidden: [[], [], [], [], [], [], []],
    planStart: todayKey(),
    // Bible reading progress per reading plan: { [plan]: { start: 'YYYY-MM-DD', read: [day numbers read] } }
    reading: {},
    workouts: [],
    days: {}
  };
}

export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return migrate(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

export function save(state, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Fills in anything missing so older saves keep working.
export function migrate(data) {
  const base = defaultState();
  if (!data || typeof data !== 'object') return base;
  return { ...base, ...data, goals: { ...base.goals, ...(data.goals || {}) } };
}

export function exportJson(state) {
  return JSON.stringify({ app: 'faith-and-fitness', exportedAt: new Date().toISOString(), state }, null, 2);
}

export function importJson(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.app !== 'faith-and-fitness' || !parsed.state) {
    throw new Error('This file is not a Faith & Fitness backup.');
  }
  return migrate(parsed.state);
}
