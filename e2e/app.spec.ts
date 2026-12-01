import { expect, test } from '@playwright/test';

/** A tiny fixed store so Today/Planned assertions do not depend on the seed. */
const fixedState = {
  lists: [{ id: 'list-tasks', name: 'Tasks', emoji: '📝', color: '#5fd3a8' }],
  tasks: [
    {
      id: 'task-myday',
      listId: 'list-tasks',
      title: 'My Day task',
      important: false,
      myDay: true,
      done: false,
      createdAt: '2026-11-20T08:00:00.000Z',
      history: [],
    },
    {
      id: 'task-overdue',
      listId: 'list-tasks',
      title: 'Overdue task',
      important: false,
      myDay: false,
      done: false,
      dueDate: '2026-11-28',
      createdAt: '2026-11-20T08:00:00.000Z',
      history: [],
    },
    {
      id: 'task-future',
      listId: 'list-tasks',
      title: 'Future task',
      important: true,
      myDay: false,
      done: false,
      dueDate: '2026-12-10',
      createdAt: '2026-11-20T08:00:00.000Z',
      history: [],
    },
    {
      id: 'task-undated',
      listId: 'list-tasks',
      title: 'Undated task',
      important: false,
      myDay: false,
      done: false,
      createdAt: '2026-11-20T08:00:00.000Z',
      history: [],
    },
  ],
};

test('opens on Today and reaches every list from the Lists tab', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();

  await page.locator('ion-tab-button', { hasText: 'Lists' }).click();
  await expect(page.getByRole('heading', { name: 'Lists', level: 1, exact: true })).toBeVisible();
  await expect(page.locator('.list-card:visible')).toHaveCount(3);

  await page.locator('.list-card:visible', { hasText: 'Shopping' }).click();
  await expect(page.getByRole('heading', { name: 'Shopping', exact: true })).toBeVisible();
});

test('adds a task inline', async ({ page }) => {
  await page.goto('/tabs/lists');
  await page.locator('.list-card:visible', { hasText: 'Shopping' }).click();

  const input = page.locator('input.add-input:visible');
  await input.fill('Sourdough');
  await input.press('Enter');

  await expect(page.getByText('Sourdough', { exact: true })).toBeVisible();
  await expect(input).toHaveValue('');
});

test('starts multi-select from a row and leaves it with the X', async ({ page }) => {
  await page.goto('/tabs/lists');
  await page.locator('.list-card:visible', { hasText: 'Tasks' }).click();

  await page.locator('.row-btn.select:visible').first().click();
  await expect(page.locator('.title-copy h1:visible')).toHaveText('1 selected');
  await expect(page.locator('.batch-bar:visible')).toBeVisible();

  await page.locator('.row-btn.select:visible').nth(1).click();
  await expect(page.locator('.title-copy h1:visible')).toHaveText('2 selected');
  await expect(page.locator('.task-row.selected:visible')).toHaveCount(2);

  await page.locator('.exit-select:visible').click();
  await expect(page.locator('.batch-bar:visible')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible();
});

test('opens the edit orbit from a row', async ({ page }) => {
  await page.goto('/list/list-shopping');

  await page.locator('.row-btn.edit:visible').first().click();

  const orbit = page.locator('app-task-orbit:visible');
  await expect(orbit).toBeVisible();
  await expect(orbit.locator('[data-action]')).toHaveCount(8);
  await expect(orbit.locator('.core-title')).toHaveText('Oat milk');

  await orbit.locator('.exit').click();
  await expect(orbit).toBeHidden();
});

test('Today is My Day + overdue, Planned is grouped, and tab state survives', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-30T09:00:00'));
  await page.addInitScript((state) => {
    localStorage.setItem('dirkstodo.state.v1', JSON.stringify(state));
  }, fixedState);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await expect(page.locator('app-task-row:visible')).toHaveCount(2);
  await expect(page.locator('app-task-row:visible .title')).toHaveText(['Overdue task', 'My Day task']);

  // Leave unsent composer text behind and check that the tab keeps it.
  await page.locator('input.add-input:visible').fill('unsent draft');

  await page.locator('ion-tab-button', { hasText: 'Planned' }).click();
  await expect(page.getByRole('heading', { name: 'Planned', exact: true })).toBeVisible();
  await expect(page.locator('app-task-row:visible')).toHaveCount(2);
  await expect(page.locator('.group-label:visible')).toHaveText(['Sat, Nov 28', 'Thu, Dec 10']);

  await page.locator('ion-tab-button', { hasText: 'Today' }).click();
  await expect(page.locator('input.add-input:visible')).toHaveValue('unsent draft');
});
