import { expect, test } from '@playwright/test';

import { captureIfChanged } from './screenshot.helper';

// 390×844 device pixels at 2× gives 780×1688 captures.
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

test('captures the current app screens', async ({ page }) => {
  // Freeze the date so seeded tasks and the header are deterministic.
  await page.clock.setFixedTime(new Date('2026-11-30T21:19:00'));
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  // The initial load can paint the tab bar before Ionic marks the active tab,
  // so wait for the selected state before capturing the frozen frame.
  await expect(page.locator('ion-tab-button.tab-selected', { hasText: 'Today' })).toBeVisible();
  await page.waitForTimeout(300);

  await captureIfChanged(page, '01-today.png');

  await page.locator('ion-tab-button', { hasText: 'Planned' }).click();
  await page.mouse.move(1, 1);
  await expect(page.getByRole('heading', { name: 'Planned', exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, '02-planned.png');

  await page.locator('ion-tab-button', { hasText: 'Lists' }).click();
  await page.mouse.move(1, 1);
  await expect(page.getByRole('heading', { name: 'Lists', level: 1, exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, '03-lists.png');

  await page.locator('.list-card:visible', { hasText: 'Shopping' }).click();
  await page.mouse.move(1, 1);
  await expect(page.getByRole('heading', { name: 'Shopping', exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, '04-list-shopping.png');

  // The edit button opens the full-screen orbit.
  await page.locator('.row-btn.edit:visible').first().click();
  await expect(page.locator('app-task-orbit:visible')).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, '05-edit-orbit.png');

  // Schedule opens the due-date action sheet; "Set a time…" opens the clock.
  await page.locator('[data-action="schedule"]').click();
  await page.locator('.action-sheet-button', { hasText: 'Set a time' }).click();
  await expect(page.locator('ion-modal app-time-clock')).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, '06-time-picker.png');
  await page.locator('ion-modal .sheet-actions .ghost').click();
  await page.waitForTimeout(300);
  await page.locator('app-task-orbit .exit').click();
  await page.waitForTimeout(300);

  // Multi-select swaps the header and the footer for batch actions.
  await page.goto('/list/list-tasks');
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible();
  await page.locator('.row-btn.select:visible').first().click();
  await page.locator('.row-btn.select:visible').nth(1).click();
  await expect(page.locator('.title-copy h1:visible')).toHaveText('2 selected');
  await page.waitForTimeout(300);
  await captureIfChanged(page, '07-multi-select.png');
});

test('captures the light theme screens', async ({ page }) => {
  // The same frozen date and seed as the dark captures, only the theme differs.
  await page.clock.setFixedTime(new Date('2026-11-30T21:19:00'));
  await page.addInitScript(() => {
    localStorage.setItem('dirkstodo.settings.v1', JSON.stringify({ theme: 'light' }));
  });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('ion-tab-button.tab-selected', { hasText: 'Today' })).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, 'light-01-today.png');

  await page.locator('ion-tab-button', { hasText: 'Lists' }).click();
  await page.mouse.move(1, 1);
  await expect(page.getByRole('heading', { name: 'Lists', level: 1, exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, 'light-03-lists.png');

  // A modal in light: the orbit proves the floating surfaces and tones.
  await page.goto('/list/list-shopping');
  await page.locator('.row-btn.edit:visible').first().click();
  await expect(page.locator('app-task-orbit:visible')).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, 'light-05-edit-orbit.png');

  // The Ionic datetime is the one overlay with its own wheel colours.
  await page.locator('[data-action="schedule"]').click();
  await page.locator('.action-sheet-button', { hasText: 'Pick a date' }).click();
  await expect(page.locator('ion-modal ion-datetime')).toBeVisible();
  await page.waitForTimeout(300);
  await captureIfChanged(page, 'light-06-date-sheet.png');
  await page.locator('.sheet-actions .ghost:visible').click();

  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await captureIfChanged(page, 'light-04-settings.png');

  // The lower sections are all token-driven; capture the access chips too.
  await page.locator('#access-heading').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await captureIfChanged(page, 'light-07-settings-access.png');
});
