import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function axeClean(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(bad, label).toEqual([]);
}

const ORDER = ['Dashboard', 'Queue', 'Approvals', 'Activity log', 'Reference', 'Assistant'];

test.describe('Collapsible navigation', () => {
  test('desktop: expanded by default, collapses to a rail with tooltips, remembers the choice', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/#/queue');
    const nav = page.getByTestId('sidebar');
    await expect(nav).toHaveAttribute('data-state', 'expanded');
    await expect(nav.locator('ul a')).toHaveText(ORDER.map((l) => new RegExp(l)));
    await expect(page.getByText('Checks the list before anyone gets in.')).toBeVisible();
    await axeClean(page, 'expanded');

    const toggle = page.getByTestId('nav-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toHaveAttribute('aria-controls', 'main-nav');
    await expect(toggle).toHaveAccessibleName('Collapse navigation');
    await toggle.click();
    await expect(nav).toHaveAttribute('data-state', 'collapsed');
    await expect(toggle).toHaveAccessibleName('Expand navigation');
    await expect.poll(async () => (await nav.boundingBox())!.width).toBeLessThanOrEqual(65);
    // Accessible names stay; the active item stays highlighted.
    await expect(page.getByRole('link', { name: 'Queue' })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('link', { name: 'Reference' }).hover();
    await expect(page.locator('.nav-tip', { hasText: 'Reference' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.nav-tip', { hasText: 'Reference' })).toBeHidden();
    await axeClean(page, 'collapsed');

    await page.reload();
    await expect(page.getByTestId('sidebar')).toHaveAttribute('data-state', 'collapsed');
  });

  test('keyboard: toggle with Enter, tooltip on focus, focus stays on the toggle', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/#/queue');
    await page.getByTestId('nav-toggle').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('sidebar')).toHaveAttribute('data-state', 'collapsed');
    await expect(page.getByTestId('nav-toggle')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toBeFocused();
    await expect(page.locator('.nav-tip', { hasText: 'Dashboard' })).toBeVisible();
    await page.getByTestId('nav-toggle').focus();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('sidebar')).toHaveAttribute('data-state', 'expanded');
  });

  test('tablet width starts collapsed', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 900 });
    await page.goto('/#/queue');
    await expect(page.getByTestId('sidebar')).toHaveAttribute('data-state', 'collapsed');
    await expect(page.getByTestId('header-brand')).toBeVisible();
  });

  test('mobile: overlay drawer opens, traps Tab, closes on Escape and returns focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/#/queue');
    await expect(page.getByTestId('sidebar')).toHaveCount(0);
    const menu = page.getByTestId('nav-menu');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toHaveAccessibleName('Expand navigation');
    await menu.click();
    await expect(page.getByTestId('sidebar')).toHaveAttribute('data-state', 'drawer');
    await expect(page.getByTestId('nav-toggle')).toBeFocused();
    await expect(page.locator('#main-content')).toHaveAttribute('inert', '');
    await axeClean(page, 'drawer open');
    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('#main-nav'));
    expect(inside).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('sidebar')).toHaveCount(0);
    await expect(menu).toBeFocused();
    await expect(page.locator('#main-content')).not.toHaveAttribute('inert', '');
    // Choosing a link closes the drawer and navigates.
    await menu.click();
    await page.getByRole('link', { name: 'Activity log' }).click();
    await expect(page).toHaveURL(/#\/log/);
    await expect(page.getByTestId('sidebar')).toHaveCount(0);
  });
});
