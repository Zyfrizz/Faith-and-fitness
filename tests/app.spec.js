// @ts-check
const { test, expect } = require('@playwright/test');

// Opens the Filters panel, taps each choice in order, then closes it.
async function filter(page, ...choices) {
  await page.getByRole('button', { name: /^Filters/ }).click();
  const sheet = page.getByRole('dialog');
  for (const c of choices) await sheet.getByRole('button', { name: c, exact: true }).click();
  await sheet.getByRole('button', { name: /^Show \d+/ }).click();
}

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

  test('reflection answers about the verse and the quote show up in Progress', async ({ page }) => {
    await page.locator('.task .open', { hasText: 'Reflection' }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toContainText('Verse of the day');
    await expect(sheet).toContainText('Quote of the day');
    await sheet.locator('textarea[data-arg="reflectionVerse"]').fill('Trust Him today');
    await sheet.locator('textarea[data-arg="reflection"]').fill('Walk at lunch');
    await sheet.getByRole('button', { name: 'Mark done' }).click();
    await page.getByRole('button', { name: 'Progress' }).click();
    await page.locator('.bars button.today').click();
    await expect(page.getByRole('dialog')).toContainText('Trust Him today');
    await expect(page.getByRole('dialog')).toContainText('Walk at lunch');
  });

  test('Today lists tasks in time order after a time is changed in Plan', async ({ page }) => {
    await page.getByRole('button', { name: 'Plan' }).click();
    const day = await page.evaluate(() => (new Date().getDay() + 6) % 7);
    await page.locator('.days button').nth(day).click();
    await page.getByRole('button', { name: 'Change time for Evening review' }).click();
    await page.getByRole('dialog').locator('input[type="time"]').fill('05:00');
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Today', exact: true }).click();
    await expect(page.locator('.task .open').first()).toContainText('Evening review');
  });

  test('times show next to tasks only when turned on in Settings', async ({ page }) => {
    await expect(page.getByTestId('task-time')).toHaveCount(0);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('main', { name: 'Settings' }).getByRole('button', { name: 'On', exact: true }).click();
    await page.getByRole('button', { name: 'Back' }).first().click();
    await expect(page.getByTestId('task-time').first()).toHaveText(/\d{1,2}:\d{2} (AM|PM)/);
    await page.reload();
    await expect(page.getByTestId('task-time').first()).toBeVisible();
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

test.describe('Faith mode', () => {
  test('has a reflection on the verse, and the Bible reading opens right in the app', async ({ page }) => {
    await finishSetup(page, 'Faith');
    await page.locator('.task .open', { hasText: 'Reflection' }).click();
    await expect(page.getByRole('dialog')).toContainText('Verse of the day');
    await expect(page.getByRole('dialog')).not.toContainText('Quote of the day');
    await page.getByRole('button', { name: 'Close' }).click();

    await page.getByRole('button', { name: /^Bible reading/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^Genesis 1/ }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('heading', { name: 'Genesis 1', exact: true })).toBeVisible();
    await expect(sheet).toContainText('In the beginning God created the heaven and the earth.');
    await sheet.getByRole('button', { name: 'Mark read' }).click();
    await expect(page.getByTestId('caught-up')).toBeVisible();
  });
});

test.describe('Custom Bible reading plan', () => {
  test('build a plan from a book range and read it in the app', async ({ page }) => {
    await finishSetup(page, 'Faith');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: /^Goals/ }).click();
    const section = page.getByRole('region', { name: 'Bible reading plan' });
    await section.getByRole('button', { name: '+ Custom' }).click();
    await section.getByLabel('From').selectOption('John');
    await section.getByLabel('To').selectOption('John');
    await section.getByRole('button', { name: '2', exact: true }).click();
    await expect(section.getByTestId('plan-days')).toContainText('Takes 11 days');
    await section.getByLabel('Name (optional)').fill('Gospel of John');
    await section.getByRole('button', { name: 'Add plan' }).click();
    await expect(section.getByRole('button', { name: 'Gospel of John' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Save and update my Plan' }).click();

    await page.getByRole('button', { name: 'Today', exact: true }).click();
    await page.getByRole('button', { name: /^Bible reading/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'John 1-2', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'John 2', exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('In the beginning was the Word');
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
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();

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

test.describe('Custom Plan blocks', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-22T10:00:00')); // a Tuesday
    await finishSetup(page);
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Monday', exact: true }).click();
  });

  test('add a custom block like Dinner, reuse it, then delete it from the list', async ({ page }) => {
    const plan = page.getByRole('main', { name: 'Plan' });
    await plan.getByRole('button', { name: '+ Custom' }).click();
    await page.getByPlaceholder('Block name, like Dinner').fill('Dinner');
    await plan.getByRole('button', { name: 'Add', exact: true }).click();
    // The time sheet opens so the time can be set right away.
    await page.getByRole('dialog').locator('input[type="time"]').fill('19:00');
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name: 'Change time for Dinner' })).toHaveText('7:00 PM');

    // It is saved as a quick chip for other days.
    await page.getByRole('button', { name: 'Wednesday', exact: true }).click();
    await plan.getByRole('button', { name: '+ Dinner' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name: 'Remove Dinner' })).toHaveCount(1);

    // Deleting the saved chip keeps the blocks already in the Plan.
    await plan.getByRole('button', { name: 'Edit my blocks' }).click();
    await plan.getByRole('button', { name: 'Delete Dinner' }).click();
    await plan.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(plan.getByRole('button', { name: '+ Dinner' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Remove Dinner' })).toHaveCount(1);
    await page.reload();
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Monday', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Remove Dinner' })).toHaveCount(1);
  });

  test('a custom block can be renamed', async ({ page }) => {
    await page.getByRole('main', { name: 'Plan' }).getByRole('button', { name: '+ Free time' }).click();
    await page.getByRole('dialog').getByLabel('Name').fill('Dinner with family');
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name: 'Remove Dinner with family' })).toHaveCount(1);
  });

  test("copying a day to other weekdays keeps today's checkmarks", async ({ page }) => {
    await page.getByRole('button', { name: 'Today', exact: true }).click();
    await page.getByRole('button', { name: 'Mark Evening review' }).click();
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Monday', exact: true }).click();
    await page.getByRole('button', { name: 'Copy Monday to other weekdays' }).click();
    await page.getByRole('button', { name: 'Today', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Unmark Evening review' })).toBeVisible();
  });
});

test.describe('Updating from an older version', () => {
  test('a saved schedule from before custom blocks still loads', async ({ page }) => {
    await finishSetup(page);
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('faith-fitness-v1'));
      delete s.customBlocks;
      s.plan[0].push({ id: 'custom-old', time: '19:00', kind: 'custom', label: 'Dinner', area: 'Other', auto: null });
      localStorage.setItem('faith-fitness-v1', JSON.stringify(s));
    });
    await page.reload();
    await page.getByRole('button', { name: 'Plan' }).click();
    await page.getByRole('button', { name: 'Monday', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Change time for Dinner' })).toHaveText('7:00 PM');
    await expect(page.getByRole('main', { name: 'Plan' }).getByRole('button', { name: '+ Rest' })).toBeVisible();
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

  test('body area chips narrow the library', async ({ page }) => {
    await filter(page, 'Any equipment');
    const count = async () => Number((await page.getByTestId('lib-count').textContent()).match(/\d+/)[0]);
    const all = await count();
    await filter(page, 'Lower');
    const lower = await count();
    await filter(page, 'Calves');
    const calves = await count();
    expect(lower).toBeLessThan(all);
    expect(calves).toBeLessThan(lower);
    expect(calves).toBeGreaterThan(0);
    // The filters that are on show as tags, and tapping one removes it.
    await expect(page.getByRole('button', { name: /^Filters, 2 on/ })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Lower filter' }).click();
    expect(await count()).toBe(all);
  });

  test('premade workouts can be filtered by body area and show per-leg reps', async ({ page }) => {
    await page.getByRole('button', { name: 'Premade' }).click();
    const list = page.getByRole('main', { name: 'Workouts' }).locator('.card');
    await expect(list).toHaveCount(20);
    await filter(page, 'Core');
    await expect(list).toHaveCount(4);
    await filter(page, 'Lower');
    await page.getByRole('button', { name: /Lower body, no equipment/ }).click();
    await expect(page.getByRole('dialog')).toContainText('3 x 10 each leg');
  });

  test('per side and timed switches change how reps read', async ({ page }) => {
    await filter(page, 'Any equipment');
    await page.getByPlaceholder(/Search/).fill('pushups');
    await page.getByRole('button', { name: 'Add Pushups', exact: true }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByTestId('reps-text')).toHaveText('3 x 10');
    await page.getByRole('button', { name: 'Per side' }).click();
    await expect(page.getByTestId('reps-text')).toHaveText('3 x 10 each side');
    await page.getByRole('button', { name: 'Timed (seconds)' }).click();
    await expect(page.getByTestId('reps-text')).toHaveText('3 x 30 sec each side');
  });

  test('build, save, and edit a workout', async ({ page }) => {
    await filter(page, 'Any equipment');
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
      const m = await import('./js/content.js?v=1.11');
      return {
        verses: m.VERSES.length, uniqueVerses: new Set(m.VERSES.map(v => v.ref)).size,
        quotes: m.QUOTES.length, uniqueQuotes: new Set(m.QUOTES.map(q => q.text)).size,
        empty: [...m.VERSES, ...m.QUOTES].filter(x => !x.text || !x.ref).length
      };
    });
    expect(counts).toEqual({ verses: 366, uniqueVerses: 366, quotes: 366, uniqueQuotes: 366, empty: 0 });
  });
});

test.describe('Phone app (PWA)', () => {
  test('has an install manifest with icons', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = await (await request.get('/' + href)).json();
    expect(manifest.name).toBe('Faith & Fitness');
    expect(manifest.display).toBe('standalone');
    for (const icon of manifest.icons) expect((await request.get('/' + icon.src)).ok()).toBeTruthy();
  });

  test('opens offline after the first visit', async ({ page, context }) => {
    await finishSetup(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('main', { name: 'Today' })).toBeVisible();
    await page.getByRole('button', { name: 'Workouts' }).click();
    await expect(page.getByTestId('lib-count')).toContainText('exercises');
    await context.setOffline(false);
  });

  test('Settings explains how to install', async ({ page }) => {
    await finishSetup(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('main', { name: 'Settings' }).getByText(/Install/).first()).toBeVisible();
  });
});
