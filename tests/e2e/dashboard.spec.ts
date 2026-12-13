import { expect, test, type Page } from '@playwright/test';
import { closeIncomplete, next, startScenario } from './helpers';

const rows = (page: Page) => page.getByTestId('queue-table').locator('tbody tr');

test.describe('Dashboard', () => {
  test('welcome, door line and actions', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('greeting')).toHaveText(/^Good (morning|afternoon|evening)$/);
    await expect(page.getByTestId('door-line')).toHaveText('12 tickets are waiting at the door.');
    await page.getByTestId('dash-work-next').click();
    await expect(page.getByTestId('ticket-heading')).toContainText('REQ-1041');
    await page.goto('/');
    await page.getByTestId('dash-guided-demo').click();
    await expect(page.getByTestId('scenario-picker')).toBeVisible();
  });

  test('KPI cards link to the filtered queue', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('kpi-unassigned')).toContainText('12');
    await expect(page.getByTestId('kpi-waiting')).toContainText('2');
    await expect(page.getByTestId('kpi-closed-complete')).toContainText('5 closed complete in total');
    await page.getByTestId('kpi-waiting').click();
    await expect(page).toHaveURL(/#\/queue\?status=Waiting/);
    await expect(rows(page)).toHaveCount(2);
    await expect(page.getByTestId('chip-status')).toHaveText(/Waiting on client team/);
    await expect(page.getByTestId('live-region')).toHaveText('Queue showing Waiting on client team, 2 tickets.');
    await page.getByTestId('chip-status').click();
    await expect(rows(page)).toHaveCount(15); // back to open work
    await expect(page.locator('#tickets-h')).toBeFocused();
  });

  test('distribution bars: names, order, labels, and click navigates to the filtered queue', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('dist-total')).toHaveText('28 tickets');
    const status = page.getByTestId('chart-status').locator('[role="button"]');
    const names = await status.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!.split(':')[0]));
    expect(names).toEqual(['Unassigned', 'In progress', 'Waiting on client team', 'Closed complete', 'Closed incomplete']);
    await expect(page.getByTestId('bar-Unassigned')).toHaveAttribute('aria-label', 'Unassigned: 12 tickets, 43 percent. Activate to open the queue filtered to this.');
    await expect(page.getByTestId('bar-Unassigned')).toContainText('12 · 43%');
    const types = await page.getByTestId('chart-type').locator('[role="button"]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-count'))));
    expect(types).toEqual([...types].sort((a, b) => b - a));
    await page.getByTestId('bar-update_access').click();
    await expect(page).toHaveURL(/#\/queue\?type=update_access/);
    await expect(rows(page)).toHaveCount(4);
    await expect(page.getByTestId('chip-type')).toHaveText(/Type: Update access/);
  });

  test('keyboard: Enter on a bar opens the filtered queue', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('bar-Closed incomplete').focus();
    await page.keyboard.press('Enter');
    await expect(rows(page)).toHaveCount(8);
    await page.goBack();
    await page.getByTestId('bar-reactivate_account').focus();
    await page.keyboard.press('Space');
    await expect(rows(page)).toHaveCount(3);
  });

  test('close-reason bars filter by reason; pending list and rule checks link out', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('chart-reasons').locator('[role="button"]').first()).toHaveAttribute('aria-label', /^Manager mismatch: 3 tickets, 38 percent/);
    // Zero-count reasons are left out of the chart.
    await expect(page.getByTestId('bar-next_approver_mismatch')).toHaveCount(0);
    await page.getByTestId('bar-manager_mismatch').click();
    await expect(rows(page)).toHaveCount(3);
    await expect(page.getByTestId('chip-reason')).toHaveText(/Manager mismatch/);
    await page.goto('/');
    await expect(page.getByTestId('pending-list').getByRole('link').first()).toContainText('REQ-1036');
    await expect(page.getByTestId('oldest-waiting')).toHaveText(/^\d+ (min|h|d)/);
    await page.getByTestId('pending-list').getByRole('link').first().click();
    await expect(page.getByTestId('approval-heading')).toContainText('APR-');
    await page.goto('/');
    await expect(page.getByTestId('check-R3').locator('[data-col="failed"]')).toHaveText('3');
    await page.getByTestId('check-R3').getByRole('link').click();
    await expect(page).toHaveURL(/reference\/rules\?rule=R3/);
  });

  test('counts update live after a scenario closes a ticket', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('bar-Closed incomplete')).toHaveAttribute('data-count', '8');
    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await closeIncomplete(page);
    await page.getByTestId('nav-dashboard').click();
    await expect(page.getByTestId('dist-total')).toHaveText('29 tickets');
    await expect(page.getByTestId('bar-Closed incomplete')).toHaveAttribute('aria-label', /Closed incomplete: 9 tickets, 31 percent/);
    await expect(page.getByTestId('kpi-closed-incomplete')).toContainText('2');
    await expect(page.getByTestId('bar-manager_mismatch')).toHaveAttribute('data-count', '4');
  });

  test('"Show as table" reveals the same numbers in a real table', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByTestId('chart-status-table-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('chart-status-table').getByRole('row', { name: /Unassigned 12 43%/ })).toBeVisible();
    await page.getByTestId('chart-reasons-table-toggle').click();
    await expect(page.getByTestId('chart-reasons-table').getByRole('row', { name: /No HR record 2 25%/ })).toBeVisible();
  });

  test('waiting card: top-aligned with the reasons card, same height, oldest wait and a link to Approvals', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const a = (await page.getByTestId('close-reasons').boundingBox())!;
    const b = (await page.getByTestId('pending-list').boundingBox())!;
    expect(Math.abs(a.y - b.y)).toBeLessThan(1);
    expect(Math.abs(a.height - b.height)).toBeLessThan(1);
    await expect(page.getByTestId('pending-foot')).toContainText(/Oldest waiting: \d+ d/);
    await page.getByTestId('pending-approvals-link').click();
    await expect(page).toHaveURL(/#\/approvals$/);
  });

  test('the Unassigned bar uses the accent colour; others stay neutral except warning and attention', async ({ page }) => {
    await page.goto('/');
    const fill = (k: string) => page.getByTestId(`bar-${k}`).locator('.dist-bar').evaluate((e) => getComputedStyle(e).fill);
    expect(await fill('Unassigned')).toBe('rgb(15, 94, 92)'); // --c-accent #0f5e5c
    expect(await fill('In progress')).toBe(await fill('Closed complete'));
    expect(new Set([await fill('Unassigned'), await fill('In progress'), await fill('Waiting on client team'), await fill('Closed incomplete')]).size).toBe(4);
  });
});
