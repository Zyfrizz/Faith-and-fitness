// @ts-check
const { test, expect } = require('@playwright/test');

// Finishes first-time setup with the default answers.
async function finishSetup(page, mode = 'Both') {
  await page.goto('/');
  await page.getByRole('main', { name: 'Welcome' }).getByRole('button', { name: mode }).click();
  await page.getByRole('button', { name: 'Next: set my goals' }).click();
  await page.getByRole('button', { name: 'Build my Plan' }).click();
  await expect(page.getByRole('main', { name: 'Today' })).toBeVisible();
}

test.describe('first-time setup', () => {
  test('welcome leads to goals, then to Today', async ({ page }) => {
    await finishSetup(page);
    await expect(page.getByTestId('done-count')).toContainText('0 of');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  });

  test('Motivation mode hides faith tasks', async ({ page }) => {
    await finishSetup(page, 'Motivation');
    const today = page.getByRole('main', { name: 'Today' });
    await expect(today.getByText('Quote of the day')).toBeVisible();
    await expect(today.getByRole('button', { name: /Bible reading/ })).toHaveCount(0);
    await expect(today.getByRole('button', { name: /Reflection/ }).first()).toBeVisible();
  });
});

test.describe('Today', () => {
  test.beforeEach(async ({ page }) => finishSetup(page));

  test('checking a task updates the count and survives a reload', async ({ page }) => {
    await page.getByRole('button', { name: 'Mark Evening review' }).click();
    await expect(page.getByTestId('done-count')).toContainText('1 of');
    await page.reload();
    await expect(page.getByTestId('done-count')).toContainText('1 of');
    await expect(page.getByRole('button', { name: 'Unmark Evening review' })).toBeVisible();
  });

  test('verse and quote switch in Both mode', async ({ page }) => {
    await expect(page.getByText('Verse of the day')).toBeVisible();
    await page.getByRole('button', { name: 'Quote', exact: true }).click();
    await expect(page.getByText('Quote of the day')).toBeVisible();
  });

  test('a reflection answer shows up in Progress', async ({ page }) => {
    await page.locator('.task .open', { hasText: 'Reflection' }).click();
    await page.getByRole('dialog').locator('textarea').fill('Walk at lunch');
    await page.getByRole('dialog').getByRole('button', { name: 'Mark done' }).click();
    await page.getByRole('button', { name: 'Progress' }).click();
    await page.locator('.bars button.today').click();
    await expect(page.getByRole('dialog')).toContainText('Walk at lunch');
  });
});

test.describe('Bible reading catch-up', () => {
  test.beforeEach(async ({ page }) => {
    await finishSetup(page, 'Faith');
    // Pretend the reading plan started two days ago and nothing was read.
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('faith-fitness-v1'));
      const d = new Date(); d.setDate(d.getDate() - 2);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      s.reading = { 'Bible in a year': { start: key, read: [] } };
      localStorage.setItem('faith-fitness-v1', JSON.stringify(s));
    });
    await page.reload();
  });

  test('missed readings wait until they are read', async ({ page }) => {
    await expect(page.getByTestId('behind')).toHaveText('2 days behind');
    await expect(page.getByRole('button', { name: 'Mark Bible reading' })).toBeVisible();

    await page.getByRole('button', { name: /^Bible reading/ }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('button', { name: /^Mark .* read$/ })).toHaveCount(3);
    await expect(sheet).toContainText('Genesis 1');
    await sheet.getByRole('button', { name: /^Mark Genesis 1-\d+ read$/ }).click();
    await expect(sheet.getByRole('button', { name: /^Mark .* read$/ })).toHaveCount(2);
    await expect(page.getByTestId('behind')).toHaveText('1 day behind');
    await sheet.getByRole('button', { name: 'Close' }).click();

    // The checkbox marks the oldest reading first.
    await page.getByRole('button', { name: 'Mark Bible reading' }).click();
    await expect(page.getByTestId('behind')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Mark Bible reading' })).toBeVisible();
    await page.getByRole('button', { name: 'Mark Bible reading' }).click();
    await expect(page.getByRole('button', { name: 'Unmark Bible reading' })).toBeVisible();

    await page.getByRole('button', { name: /^Bible reading/ }).click();
    await expect(page.getByTestId('caught-up')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Unmark Bible reading' })).toBeVisible();
  });
});

test.describe('Plan and Goals', () => {
  test.beforeEach(async ({ page }) => finishSetup(page));

  test('typing a new time moves a block', async ({ page }) => {
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Monday', exact: true }).click();
    await page.getByRole('button', { name: 'Change time for Evening review' }).click();
    await page.getByRole('dialog').locator('input[type="time"]').fill('22:15');
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name: 'Change time for Evening review' })).toHaveText('10:15 PM');
  });

  test('a custom skill is added and lands in the Plan after saving', async ({ page }) => {
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Edit goals' }).click();
    const skills = page.getByRole('region', { name: 'Skills to practice' });
    await skills.getByRole('button', { name: '+ Custom' }).click();
    await skills.getByPlaceholder('Your own skill, like Piano').fill('Piano');
    await skills.getByRole('button', { name: 'Add' }).click();
    await expect(skills.getByRole('button', { name: 'Piano' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Save and update my Plan' }).click();
    await page.getByRole('button', { name: 'Monday', exact: true }).click();
    await expect(page.getByRole('main', { name: 'Plan' })).toContainText('Piano');
  });

  test('a day off has no work block', async ({ page }) => {
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Edit goals' }).click();
    await page.getByRole('button', { name: 'Wednesday: working' }).click();
    await page.getByRole('button', { name: 'Save and update my Plan' }).click();
    await page.getByRole('button', { name: 'Wednesday', exact: true }).click();
    await expect(page.getByRole('main', { name: 'Plan' })).not.toContainText('Work until');
  });
});

test.describe('Saving goals keeps my Plan changes', () => {
  test.beforeEach(async ({ page }) => finishSetup(page));

  test('edited times, removed blocks and added blocks survive a goals save', async ({ page }) => {
    const plan = page.getByRole('main', { name: 'Plan' });
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Monday', exact: true }).click();
    await page.getByRole('button', { name: 'Change time for Evening review' }).click();
    await page.getByRole('dialog').locator('input[type="time"]').fill('22:15');
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Remove Prayer' }).click();
    await page.getByRole('button', { name: '+ Free time' }).click();

    await page.getByRole('button', { name: 'Edit goals' }).click();
    const skills = page.getByRole('region', { name: 'Skills to practice' });
    await skills.getByRole('button', { name: '+ Custom' }).click();
    await skills.getByPlaceholder('Your own skill, like Piano').fill('Piano');
    await skills.getByRole('button', { name: 'Add' }).click();
    await page.getByRole('button', { name: 'Save and update my Plan' }).click();

    await page.getByRole('button', { name: 'Monday', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Change time for Evening review' })).toHaveText('10:15 PM');
    await expect(page.getByRole('button', { name: 'Remove Prayer' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Remove Free time' })).toHaveCount(1);
    await expect(plan).toContainText('Piano');
    // Other days still have prayer.
    await page.getByRole('button', { name: 'Tuesday', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Remove Prayer' })).toHaveCount(1);
  });

  test("changing mode keeps today's checkmarks", async ({ page }) => {
    await page.getByRole('button', { name: 'Mark Evening review' }).click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('main', { name: 'Settings' }).getByRole('button', { name: 'Faith', exact: true }).click();
    await page.getByRole('button', { name: 'Back' }).first().click();
    await expect(page.getByRole('button', { name: 'Unmark Evening review' })).toBeVisible();
  });
});

test.describe('Workouts', () => {
  test.beforeEach(async ({ page }) => {
    await finishSetup(page);
    await page.getByRole('button', { name: 'Workouts' }).click();
  });

  test('the library loads and search filters it', async ({ page }) => {
    await expect(page.getByTestId('lib-count')).toContainText('exercises');
    await page.getByPlaceholder(/Search/).fill('push');
    await expect(page.locator('.item .main', { hasText: 'Pushups' }).first()).toBeVisible();
  });

  test('build, save, and edit a workout', async ({ page }) => {
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.getByPlaceholder(/Search/).fill('pushups');
    await page.getByRole('button', { name: 'Add Pushups', exact: true }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'More Sets' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    const mine = page.getByRole('main', { name: 'Workouts' });
    await expect(mine).toContainText('My workout 1');
    await expect(mine).toContainText('4 sets');
    await mine.getByRole('button', { name: /My workout 1/ }).click();
    await page.getByLabel('Workout name').fill('Push day');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(mine).toContainText('Push day');
  });

  test('a premade workout can be added to the Plan', async ({ page }) => {
    await page.getByRole('button', { name: 'Premade' }).click();
    await page.getByRole('button', { name: /Quick cardio/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Add to Plan' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Saturday', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Add to Saturday' }).click();
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Saturday', exact: true }).click();
    await expect(page.getByRole('main', { name: 'Plan' })).toContainText('Workout: Quick cardio');
  });
});

test.describe('Settings', () => {
  test.beforeEach(async ({ page }) => finishSetup(page));

  test('theme choice sticks after reload', async ({ page }) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('reset needs two taps and returns to the welcome screen', async ({ page }) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Reset all data' }).click();
    await expect(page.getByRole('main', { name: 'Settings' })).toBeVisible();
    await page.getByRole('button', { name: 'Tap again to erase everything' }).click();
    await expect(page.getByRole('main', { name: 'Welcome' })).toBeVisible();
  });
});

test.describe('Daily content', () => {
  test('366 different verses and quotes, so none repeat within a year', async ({ page }) => {
    await page.goto('/');
    const counts = await page.evaluate(async () => {
      const m = await import('./js/content.js?v=1.3');
      return {
        verses: m.VERSES.length, uniqueVerses: new Set(m.VERSES.map(v => v.ref)).size,
        quotes: m.QUOTES.length, uniqueQuotes: new Set(m.QUOTES.map(q => q.text)).size,
        empty: [...m.VERSES, ...m.QUOTES].filter(x => !x.text || !x.ref).length
      };
    });
    expect(counts).toEqual({ verses: 366, uniqueVerses: 366, quotes: 366, uniqueQuotes: 366, empty: 0 });
  });
});
