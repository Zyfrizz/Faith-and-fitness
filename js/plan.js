// Builds the weekly Plan from Goals. Goals are WHAT you want to do;
// the Plan is WHEN you do it.

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAY_SHORT = ['M', 'Tu', 'W', 'Th', 'F', 'Sa', 'Su'];

// Spread-out workout days for each weekly count (Monday = 0).
const SPREAD = { 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
const WORKOUT_TIME = { morning: 360, lunch: 720, evening: 1050 };

export const toMinutes = hm => {
  const m = /^(\d{1,2}):(\d{2})/.exec(hm || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
export const toHM = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const formatTime = hm => {
  const min = toMinutes(hm), h = Math.floor(min / 60), mm = min % 60;
  return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

export function workoutDays(goals) {
  const open = [0, 1, 2, 3, 4, 5, 6].filter(d => !goals.restDays.includes(d));
  const spread = SPREAD[goals.workoutsPerWeek] || SPREAD[4];
  return [...spread.filter(d => open.includes(d)), ...open.filter(d => !spread.includes(d))].slice(0, goals.workoutsPerWeek);
}

let counter = 0;
const newId = kind => `${kind}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export function buildDay(goals, mode, d) {
  const faith = mode !== 'motivation', motivation = mode !== 'faith';
  const blocks = [];
  const add = (min, kind, label, area) => blocks.push({ id: newId(kind), time: toHM(min), kind, label, area });
  const work = goals.work[d];
  const rest = goals.restDays.includes(d);
  const morning = goals.workoutTime === 'morning';

  if (workoutDays(goals).includes(d)) add(WORKOUT_TIME[goals.workoutTime] ?? 360, 'workout', 'Workout', 'Body');
  if (faith) add(morning ? 405 : 360, 'bible', 'Bible reading', 'Spirit');
  if (faith && goals.prayer) add(morning ? 420 : 375, 'prayer', 'Prayer', 'Spirit');
  if (motivation && goals.reflection) add(morning ? 430 : 390, 'reflection', 'Reflection', 'Mindset');
  if (work && work.on) add(toMinutes(work.start), 'work', `Work until ${formatTime(work.end)}`, 'Other');
  if (!rest) {
    const after = work && work.on ? toMinutes(work.end) + 30 : 0;
    const start = Math.min(1230, Math.max(1110, after));
    goals.skills.forEach((s, k) => add(start + k * 45, 'skill', s, 'Mind'));
  }
  add(1260, 'review', 'Evening review', 'Mind');
  return sortBlocks(blocks);
}

export function buildPlan(goals, mode) {
  return DAY_NAMES.map((_, d) => buildDay(goals, mode, d));
}

export const sortBlocks = blocks => [...blocks].sort((a, b) => toMinutes(a.time) - toMinutes(b.time));

export function newBlock(kind, label, area, time) {
  return { id: newId(kind), time, kind, label, area };
}
