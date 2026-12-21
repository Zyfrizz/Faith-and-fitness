// Fixed content that ships with the app: verses, quotes, reading plans,
// premade workouts and themes. Nothing here changes while the app runs.

// Verse of the day (King James Version, public domain).
// TODO: grow this list to 366 entries so nothing repeats for a full year.
export const VERSES = [
  { text: 'I can do all things through Christ which strengtheneth me.', ref: 'Philippians 4:13' },
  { text: 'This is the day which the LORD hath made; we will rejoice and be glad in it.', ref: 'Psalm 118:24' },
  { text: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.', ref: 'Proverbs 3:5' },
  { text: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.', ref: 'Isaiah 40:31' },
  { text: 'Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.', ref: 'Joshua 1:9' },
  { text: 'God is our refuge and strength, a very present help in trouble.', ref: 'Psalm 46:1' },
  { text: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.', ref: 'Matthew 11:28' },
  { text: 'Know ye not that they which run in a race run all, but one receiveth the prize? So run, that ye may obtain.', ref: '1 Corinthians 9:24' },
  { text: 'And let us not be weary in well doing: for in due season we shall reap, if we faint not.', ref: 'Galatians 6:9' },
  { text: 'Thy word is a lamp unto my feet, and a light unto my path.', ref: 'Psalm 119:105' },
  { text: 'Rejoicing in hope; patient in tribulation; continuing instant in prayer.', ref: 'Romans 12:12' },
  { text: 'And whatsoever ye do, do it heartily, as to the Lord, and not unto men.', ref: 'Colossians 3:23' },
  { text: 'They are new every morning: great is thy faithfulness.', ref: 'Lamentations 3:23' },
  { text: 'For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.', ref: '2 Timothy 1:7' }
];

// Quote of the day.
// TODO: grow this list to 366 entries so nothing repeats for a full year.
export const QUOTES = [
  { text: 'It does not matter how slowly you go as long as you do not stop.', ref: 'Confucius' },
  { text: 'Well done is better than well said.', ref: 'Benjamin Franklin' },
  { text: 'The journey of a thousand miles begins with one step.', ref: 'Lao Tzu' },
  { text: 'Energy and persistence conquer all things.', ref: 'Benjamin Franklin' },
  { text: 'Do what you can, with what you have, where you are.', ref: 'Theodore Roosevelt' },
  { text: 'Act as if what you do makes a difference. It does.', ref: 'William James' },
  { text: 'Knowing is not enough; we must apply. Willing is not enough; we must do.', ref: 'Johann Wolfgang von Goethe' },
  { text: 'Fall seven times, stand up eight.', ref: 'Japanese proverb' },
  { text: 'Courage is grace under pressure.', ref: 'Ernest Hemingway' },
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', ref: 'Will Durant' },
  { text: 'Nothing will work unless you do.', ref: 'Maya Angelou' },
  { text: 'It always seems impossible until it is done.', ref: 'Nelson Mandela' }
];

export const REFLECTION_PROMPTS = [
  'What is one small step you can take today?',
  'What are you thankful for right now?',
  'What would make today a good day?',
  'Who could you encourage today?',
  'What is one thing you want to do better than yesterday?',
  'What is weighing on you, and what can you let go of?',
  'What did you learn about yourself this week?'
];

// Chapter counts for every book, in order. Used to work out each day's reading.
const OT = [['Genesis', 50], ['Exodus', 40], ['Leviticus', 27], ['Numbers', 36], ['Deuteronomy', 34], ['Joshua', 24], ['Judges', 21], ['Ruth', 4], ['1 Samuel', 31], ['2 Samuel', 24], ['1 Kings', 22], ['2 Kings', 25], ['1 Chronicles', 29], ['2 Chronicles', 36], ['Ezra', 10], ['Nehemiah', 13], ['Esther', 10], ['Job', 42], ['Psalms', 150], ['Proverbs', 31], ['Ecclesiastes', 12], ['Song of Solomon', 8], ['Isaiah', 66], ['Jeremiah', 52], ['Lamentations', 5], ['Ezekiel', 48], ['Daniel', 12], ['Hosea', 14], ['Joel', 3], ['Amos', 9], ['Obadiah', 1], ['Jonah', 4], ['Micah', 7], ['Nahum', 3], ['Habakkuk', 3], ['Zephaniah', 3], ['Haggai', 2], ['Zechariah', 14], ['Malachi', 4]];
const NT = [['Matthew', 28], ['Mark', 16], ['Luke', 24], ['John', 21], ['Acts', 28], ['Romans', 16], ['1 Corinthians', 16], ['2 Corinthians', 13], ['Galatians', 6], ['Ephesians', 6], ['Philippians', 4], ['Colossians', 4], ['1 Thessalonians', 5], ['2 Thessalonians', 3], ['1 Timothy', 6], ['2 Timothy', 4], ['Titus', 3], ['Philemon', 1], ['Hebrews', 13], ['James', 5], ['1 Peter', 5], ['2 Peter', 3], ['1 John', 5], ['2 John', 1], ['3 John', 1], ['Jude', 1], ['Revelation', 22]];

const flatten = books => books.flatMap(([b, n]) => Array.from({ length: n }, (_, i) => `${b} ${i + 1}`));
const ALL_CHAPTERS = flatten([...OT, ...NT]);
const NT_CHAPTERS = flatten(NT);

export const READING_PLANS = ['Bible in a year', 'New Testament', 'Psalms and Proverbs'];

// Returns the reading for day `n` (0-based) of a plan.
export function readingFor(plan, n) {
  if (plan === 'Bible in a year') {
    const total = ALL_CHAPTERS.length;
    const day = n % 365;
    const from = Math.floor(day * total / 365);
    const to = Math.floor((day + 1) * total / 365);
    return joinRange(ALL_CHAPTERS.slice(from, to));
  }
  if (plan === 'New Testament') return NT_CHAPTERS[n % NT_CHAPTERS.length];
  if (plan === 'Psalms and Proverbs') return `Psalm ${(n % 150) + 1} and Proverbs ${(n % 31) + 1}`;
  return `Today's reading from ${plan}`;
}

function joinRange(chs) {
  if (!chs.length) return '';
  const first = chs[0], last = chs[chs.length - 1];
  const fb = first.replace(/ \d+$/, ''), lb = last.replace(/ \d+$/, '');
  if (chs.length === 1) return first;
  if (fb === lb) return `${first}-${last.match(/\d+$/)[0]}`;
  return `${first} to ${last}`;
}

// Starter workouts. `equipment` lists what you need; ids come from Free Exercise DB.
export const PREMADE = [
  { id: 'p-full-body', name: 'Full body, no equipment', minutes: 25, equipment: ['body only'],
    items: ['Pushups', 'Bodyweight_Squat', 'Bodyweight_Walking_Lunge', 'Plank', 'Mountain_Climbers'] },
  { id: 'p-db-upper', name: 'Dumbbell upper body', minutes: 35, equipment: ['dumbbell'],
    items: ['Dumbbell_Bench_Press', 'One-Arm_Dumbbell_Row', 'Dumbbell_Shoulder_Press', 'Dumbbell_Bicep_Curl', 'Pushups'] },
  { id: 'p-lower-bands', name: 'Lower body with bands', minutes: 30, equipment: ['bands', 'dumbbell'],
    items: ['Squats_-_With_Bands', 'Goblet_Squat', 'Hip_Lift_with_Band', 'Monster_Walk', 'Calf_Raises_-_With_Bands'] },
  { id: 'p-barbell', name: 'Barbell strength', minutes: 45, equipment: ['barbell'],
    items: ['Barbell_Full_Squat', 'Barbell_Deadlift', 'Barbell_Bench_Press_-_Medium_Grip', 'Bent_Over_Barbell_Row'] },
  { id: 'p-short', name: 'Short and easy (low energy)', minutes: 15, equipment: ['body only', 'bands'],
    items: ['Bodyweight_Squat', 'Band_Pull_Apart', 'Plank'] },
  { id: 'p-cardio', name: 'Quick cardio', minutes: 20, equipment: ['body only'],
    items: ['Jumping_Jacks', 'Mountain_Climbers', 'Bodyweight_Squat', 'Crunches'] }
];

export const EQUIPMENT = [
  ['body only', 'No equipment'], ['dumbbell', 'Dumbbells'], ['bands', 'Bands'], ['barbell', 'Barbell'],
  ['kettlebells', 'Kettlebells'], ['machine', 'Machines'], ['cable', 'Cables']
];

export const THEMES = {
  light: { name: 'Light', swatch: '#ffffff' },
  dark: { name: 'Dark', swatch: '#111111' },
  sunrise: { name: 'Sunrise', swatch: '#f4a261' },
  forest: { name: 'Forest', swatch: '#8fbf8a' },
  ocean: { name: 'Ocean', swatch: '#7fb0e0' }
};

export const SKILL_OPTIONS = ['Guitar', 'Coding', 'Spanish', 'Reading', 'Drawing'];
