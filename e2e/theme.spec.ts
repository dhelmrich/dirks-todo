import { expect, test, type Locator } from '@playwright/test';

/** sRGB relative luminance per WCAG 2.1. */
function luminance(color: string): number {
  const channels = color
    .match(/rgba?\(([^)]+)\)/)?.[1]
    .split(',')
    .slice(0, 3)
    .map((part) => Number(part.trim()) / 255);
  if (!channels || channels.length < 3) {
    throw new Error(`Cannot parse colour: ${color}`);
  }
  const [r, g, b] = channels.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: string, second: string): number {
  const lighter = Math.max(luminance(first), luminance(second));
  const darker = Math.min(luminance(first), luminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

/** The two colours that a stacked card/text pair actually paints. */
async function colours(card: Locator, text: Locator): Promise<{ background: string; foreground: string }> {
  return {
    background: await card.evaluate((el) => getComputedStyle(el).backgroundColor),
    foreground: await text.evaluate((el) => getComputedStyle(el).color),
  };
}

test('switches to Light, persists it and keeps the stacked text readable', async ({ page }) => {
  await page.goto('/settings');

  const appearance = page.getByRole('group', { name: 'Appearance' });
  await expect(appearance.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');

  await appearance.getByRole('button', { name: 'Light' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Token values are the design values, not approximations.
  const tokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return {
      bg: style.getPropertyValue('--app-bg').trim(),
      text: style.getPropertyValue('--app-text').trim(),
      surface: style.getPropertyValue('--app-surface').trim(),
      colorScheme: style.colorScheme,
    };
  });
  expect(tokens).toEqual({
    bg: '#f3f4f7',
    text: '#12151a',
    surface: '#ffffff',
    colorScheme: 'light',
  });
  expect(await page.evaluate(() => getComputedStyle(document.body).color)).toBe('rgb(18, 21, 26)');

  // A reload keeps the choice; the segmented control reads it back.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('group', { name: 'Appearance' }).getByRole('button', { name: 'Light' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Stacked contrast on a real task card: title >= 7:1, muted meta >= 4.5:1.
  await page.goto('/tabs/today');
  const row = page.locator('app-task-row:visible').first();
  await expect(row).toBeVisible();

  const title = await colours(row.locator('.task-row'), row.locator('.title'));
  expect(title.foreground).not.toBe(title.background);
  expect(contrast(title.foreground, title.background)).toBeGreaterThanOrEqual(7);

  const meta = await colours(row.locator('.task-row'), row.locator('.meta'));
  expect(meta.foreground).not.toBe(meta.background);
  expect(contrast(meta.foreground, meta.background)).toBeGreaterThanOrEqual(4.5);

  // The card itself is white on the paper, not white on white.
  const paper = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(paper).not.toBe(title.background);

  // A custom list maps its bright fill to the darker text variant in the title.
  await page.goto('/list/list-shopping');
  const heading = page.locator('.title-copy h1');
  const headingColour = await heading.evaluate((element) => getComputedStyle(element).color);
  expect(headingColour).toBe('rgb(138, 90, 15)');
  expect(headingColour).not.toBe('rgb(242, 180, 92)');
});

test('light mode gives the Ionic alert a light surface', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('dirkstodo.settings.v1', JSON.stringify({ theme: 'light' }));
  });
  await page.goto('/settings');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: 'Reset all settings' }).click();
  const alert = page.locator('ion-alert');
  await expect(alert).toBeVisible();

  const wrapper = alert.locator('.alert-wrapper');
  await expect(wrapper).toBeVisible();
  const background = await wrapper.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(background).toBe('rgb(255, 255, 255)');

  // The confirm/cancel labels would otherwise use the bright mint fill as text.
  const buttonColour = await alert
    .locator('.alert-button')
    .first()
    .evaluate((element) => getComputedStyle(element).color);
  expect(buttonColour).toBe('rgb(21, 127, 95)');

  await alert.getByRole('button', { name: 'Cancel' }).click();
  await expect(alert).toBeHidden();
});

test('dark is the default and keeps near-white text on the dark card', async ({ page }) => {
  await page.goto('/tabs/today');

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const row = page.locator('app-task-row:visible').first();
  const title = await colours(row.locator('.task-row'), row.locator('.title'));
  expect(contrast(title.foreground, title.background)).toBeGreaterThanOrEqual(7);
});
