import type { Page } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/**
 * Captures a viewport screenshot and writes it only when the bytes differ.
 *
 * The target files are binary and are committed; rewriting an unchanged image
 * would create a new blob for no reason. Keep this comparison byte-exact.
 */
export async function captureIfChanged(page: Page, name: string): Promise<void> {
  const target = resolve(process.cwd(), 'docs/screenshots', name);
  const next = await page.screenshot({
    animations: 'disabled',
    caret: 'hide',
    fullPage: false,
  });

  if (existsSync(target) && readFileSync(target).equals(next)) {
    return;
  }

  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, next);
}
