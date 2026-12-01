import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Full AppSettings payload so a seeded blob sanitizes cleanly. The defaults
 * mirror `defaultSettings()` in `src/app/core/settings.service.ts`.
 */
const baseSettings = {
  marginTop: 0,
  marginBottom: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  notificationSound: true,
  notificationVibrate: true,
  defaultLeadMinutes: 0,
  mapDefaultRadius: 200,
  mapDefaultTrigger: 'arrive',
};

/**
 * Enough open tasks that Today and the list route genuinely scroll. Every task
 * is overdue and in My Day, so the same seed fills the Today tab and the list.
 */
const scrollingState = {
  lists: [{ id: 'list-tasks', name: 'Tasks', emoji: '📝', color: '#5fd3a8' }],
  tasks: Array.from({ length: 14 }, (_, index) => ({
    id: `task-${index}`,
    listId: 'list-tasks',
    title: `Scrolling task ${index + 1}`,
    important: false,
    myDay: true,
    done: false,
    dueDate: '2020-01-05',
    createdAt: '2020-01-01T08:00:00.000Z',
    history: [],
  })),
};

/** Viewport edges of a visible element, rounded to whole pixels. */
async function edges(locator: Locator): Promise<{ top: number; bottom: number }> {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error(`No bounding box for ${String(locator)}`);
  }
  return { top: Math.round(box.y), bottom: Math.round(box.y + box.height) };
}

/** What actually paints at a point: the frame host means the margin band. */
async function hitTest(page: Page, y: number): Promise<string> {
  return page.evaluate(
    (point) => document.elementFromPoint(window.innerWidth / 2, point)?.tagName.toLowerCase() ?? 'none',
    y,
  );
}

/** Scrolls an `ion-content` to its end through the shadow scroller. */
async function scrollToEnd(content: Locator): Promise<void> {
  await content.evaluate(async (el) => {
    const scroller = el.shadowRoot?.querySelector('.inner-scroll');
    if (!scroller) {
      throw new Error('ion-content has no .inner-scroll');
    }
    scroller.scrollTop = scroller.scrollHeight;
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
}

test('Lists gear opens Settings with every section heading', async ({ page }) => {
  await page.goto('/tabs/lists');
  await expect(page.getByRole('heading', { name: 'Lists', level: 1, exact: true })).toBeVisible();

  const gear = page.getByRole('link', { name: 'Open settings' });
  await expect(gear).toHaveAttribute('href', '/settings');
  await gear.click();

  await expect(page).toHaveURL(/\/settings$/);
  for (const name of ['Display', 'Access', 'Reminders', 'Map', 'Backup', 'About']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  await expect(page.locator('#map-heading')).toBeVisible();
  await expect(page.locator('#backup-heading')).toBeVisible();
});

test('Top margin steps by 4, applies the CSS variable and persists across reload', async ({ page }) => {
  await page.goto('/settings');

  const value = page.locator('.stepper-row', { hasText: 'Top margin' }).locator('.step-value');
  const increase = page.getByRole('button', { name: 'Increase top margin' });
  const decrease = page.getByRole('button', { name: 'Decrease top margin' });

  // The stepper starts at the lower bound, so "−" is disabled there.
  await expect(value).toHaveText('0px');
  await expect(decrease).toBeDisabled();

  await increase.click();
  await expect(value).toHaveText('4px');
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--app-margin-top'))).toBe('4px');
  await expect(decrease).toBeEnabled();

  // The value is stored, so a reload restores both the display and the frame.
  await page.reload();
  await expect(value).toHaveText('4px');
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--app-margin-top'))).toBe('4px');
});

test('map default radius persists across reload', async ({ page }) => {
  await page.goto('/settings');

  const radius = page.getByRole('group', { name: 'Default radius' });
  const fiveHundred = radius.getByRole('button', { name: '500 m' });
  await expect(radius.getByRole('button', { name: '200 m' })).toHaveAttribute('aria-pressed', 'true');

  await fiveHundred.click();
  await expect(fiveHundred).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(radius.getByRole('button', { name: '500 m' })).toHaveAttribute('aria-pressed', 'true');
  await expect(radius.getByRole('button', { name: '200 m' })).toHaveAttribute('aria-pressed', 'false');
});

test('backup section is Android-only on the web', async ({ page }) => {
  await page.goto('/settings');

  await expect(page.locator('#backup-heading')).toBeVisible();
  await expect(page.getByText('Available on the Android app.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose folder' })).toHaveCount(0);
});

test('a 48px margin frames the shell: the scroller stops at the ink band', async ({ page }) => {
  // Seed the settings only when absent, so the reset below survives a reload.
  await page.addInitScript(
    (settings) => {
      if (!localStorage.getItem('dirkstodo.settings.v1')) {
        localStorage.setItem('dirkstodo.settings.v1', JSON.stringify(settings));
      }
    },
    { ...baseSettings, marginTop: 48, marginBottom: 48 },
  );
  await page.addInitScript((state) => {
    localStorage.setItem('dirkstodo.state.v1', JSON.stringify(state));
  }, scrollingState);

  const viewport = page.viewportSize();
  if (!viewport) {
    throw new Error('This test needs a viewport');
  }

  // --- tab shell: the page host is the frame, the tab bar is its last item ---
  await page.goto('/tabs/today');
  const shell = page.locator('app-tabs');
  await expect(shell).toBeVisible();
  expect(
    await shell.evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.paddingTop, style.paddingBottom];
    }),
  ).toEqual(['48px', '48px']);

  const bar = page.locator('.tab-bar:visible').first();
  await expect(bar).toBeVisible();
  // The band is the host padding now, so the bar no longer carries the margin.
  expect(await bar.evaluate((el) => getComputedStyle(el).marginBottom)).toBe('0px');
  const barEdges = await edges(bar);
  expect(barEdges.bottom).toBe(viewport.height - 48);

  // Scrolled to the end nothing scrollable reaches the band: only the host paints there.
  const content = page.locator('ion-content:visible').first();
  const contentEdges = await edges(content);
  expect(contentEdges.bottom).toBeLessThanOrEqual(barEdges.top);
  expect(await hitTest(page, viewport.height - 24)).toBe('app-tabs');
  await scrollToEnd(content);
  expect(await edges(content)).toEqual(contentEdges);
  expect(await hitTest(page, viewport.height - 24)).toBe('app-tabs');

  // --- standalone list: the host draws its own frame, the composer stays inside ---
  await page.goto('/list/list-tasks');
  const list = page.locator('app-list:visible');
  await expect(list).toBeVisible();
  expect(await list.evaluate((el) => el.classList.contains('standalone'))).toBe(true);
  expect(
    await list.evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.paddingTop, style.paddingBottom];
    }),
  ).toEqual(['48px', '48px']);

  const composer = page.locator('.composer-wrap:visible');
  await expect(composer).toBeVisible();
  // The frame owns the band, so the composer no longer adds the margin itself.
  expect(await composer.evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom))).toBeLessThan(48);
  const composerEdges = await edges(composer);
  expect(composerEdges.bottom).toBe(viewport.height - 48);

  const listContent = page.locator('ion-content:visible').first();
  expect((await edges(listContent)).bottom).toBeLessThanOrEqual(composerEdges.top);
  expect(await hitTest(page, viewport.height - 24)).toBe('app-list');
  await scrollToEnd(listContent);
  expect(await hitTest(page, viewport.height - 24)).toBe('app-list');

  // --- settings is always standalone and needs no tab bar to be framed ---
  await page.goto('/settings');
  const settingsHost = page.locator('app-settings:visible');
  await expect(settingsHost).toBeVisible();
  // The band is the user margin. A WebView system inset may add to it, so the
  // assertion is that the margin is present, not the exact composed value.
  expect(await settingsHost.evaluate((el) => getComputedStyle(el).paddingTop)).toBe('48px');
  expect(await settingsHost.evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom))).toBeGreaterThanOrEqual(
    48,
  );

  // Settings has no footer carrying the band, so the scroller is clipped by the
  // frame: header and content end at the margin line.
  const settingsFrame = page.locator('app-settings .frame');
  await expect(settingsFrame).toBeVisible();
  expect((await edges(settingsFrame)).bottom).toBe(viewport.height - 48);

  const settingsContent = page.locator('ion-content:visible').first();
  expect((await edges(settingsContent)).bottom).toBeLessThanOrEqual(viewport.height - 48);
  await scrollToEnd(settingsContent);
  expect((await edges(settingsContent)).bottom).toBeLessThanOrEqual(viewport.height - 48);
  expect(await hitTest(page, viewport.height - 24)).toBe('app-settings');

  // Reset the stored frame so the default margins apply again.
  await page.evaluate(() => {
    const key = 'dirkstodo.settings.v1';
    const current = JSON.parse(localStorage.getItem(key) ?? '{}');
    localStorage.setItem(key, JSON.stringify({ ...current, marginTop: 0, marginBottom: 0 }));
  });
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--app-margin-bottom'))).toBe('0px');
  // At 0/0 the frame collapses instead of leaving a band behind.
  await page.goto('/tabs/today');
  const tightShell = page.locator('app-tabs');
  await expect(tightShell).toBeVisible();
  expect(
    await tightShell.evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.paddingTop, style.paddingBottom];
    }),
  ).toEqual(['0px', '0px']);
  const tightBar = page.locator('.tab-bar:visible').first();
  expect((await edges(tightBar)).bottom).toBe(viewport.height);
});
