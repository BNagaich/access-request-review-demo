// Review round P3: 390 px layouts.
import { expect, test, type Page } from '@playwright/test';
import { startScenario, next } from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0);
}

const box = async (page: Page, testId: string) => (await page.getByTestId(testId).boundingBox())!;

test('top bar sits on one row: menu, logo, demo badge, Demo menu', async ({ page }) => {
  await page.goto('/');
  const [menu, logo, badge, demo] = await Promise.all(['nav-menu', 'header-brand', 'demo-badge', 'demo-menu'].map((id) => box(page, id)));
  const mid = (b: { y: number; height: number }) => b.y + b.height / 2;
  for (const b of [logo, badge, demo]) expect(Math.abs(mid(b) - mid(menu))).toBeLessThan(6);
  expect(menu.x).toBeLessThan(logo.x);
  expect(logo.x).toBeLessThan(badge.x);
  expect(badge.x).toBeLessThan(demo.x);
  expect(demo.x + demo.width).toBeLessThanOrEqual(390);
  await expect(page.getByTestId('header-brand')).toHaveAccessibleName('The Doorman');
  await expect(page.getByTestId('demo-badge')).toHaveText('Fictional data', { useInnerText: true });
  await noHorizontalScroll(page);
});

test('queue is a list of cards: number + status, requester + type, stage + age', async ({ page }) => {
  await page.goto('/#/queue');
  await expect(page.getByTestId('queue-table')).toHaveCount(0);
  const card = page.getByTestId('queue-card-REQ-1042');
  const lines = card.locator('.list-card-line');
  await expect(lines.nth(0)).toContainText('REQ-1042');
  await expect(lines.nth(0)).toContainText('Unassigned');
  await expect(lines.nth(1)).toContainText('New access');
  await expect(lines.nth(2)).toContainText('Intake');
  await expect(lines.nth(2).locator('time')).toHaveCount(1);
  await expect(page.getByTestId('queue-cards').locator('> li')).toHaveCount(15);
  await noHorizontalScroll(page);
});

test('approvals and rule checks are cards; every rule-check count is visible', async ({ page }) => {
  await page.goto('/#/approvals');
  await expect(page.getByTestId('approvals-table')).toHaveCount(0);
  await expect(page.getByTestId('approvals-cards').locator('> li')).toHaveCount(2);
  await expect(page.getByTestId('decided-cards')).toContainText('APR-4');
  await noHorizontalScroll(page);

  await page.goto('/');
  const card = page.getByTestId('check-card-R5');
  await card.scrollIntoViewIfNeeded();
  for (const col of ['checked', 'passed', 'failed', 'pending', 'fired']) {
    const cell = card.locator(`[data-col="${col}"]`);
    await expect(cell).toBeInViewport();
    const b = (await cell.boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(390);
  }
  await expect(page.locator('.illustration')).toHaveCount(0);
  await noHorizontalScroll(page);
});

test('compact stepper: "Stage 2 of 5 · Identity checks", a progress bar and an All stages disclosure', async ({ page }) => {
  await startScenario(page, 'new-access-pass');
  await next(page, 'Identity checks');
  await expect(page.getByTestId('compact-step')).toContainText('Stage 2 of 5 · Identity checks');
  const bar = page.getByTestId('compact-progress');
  await expect(bar).toHaveAttribute('role', 'progressbar');
  await expect(bar).toHaveAttribute('aria-valuenow', '1');
  await expect(bar).toHaveAttribute('aria-valuetext', '1 of 5 stages done');
  await expect(page.getByTestId('step-intake')).toBeHidden();
  await page.getByTestId('all-stages').locator('summary').click();
  await expect(page.getByTestId('step-intake')).toBeVisible();
  await expect(page.getByTestId('step-approvals')).toContainText('Not needed');
  await noHorizontalScroll(page);
});
