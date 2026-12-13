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
    await expect(page.getByTestId('dist-total')).toHaveText('25 tickets');
    const status = page.getByTestId('chart-status').locator('[role="button"]');
    const names = await status.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!.split(':')[0]));
    expect(names).toEqual(['Unassigned', 'In progress', 'Waiting on client team', 'Closed complete', 'Closed incomplete']);
    await expect(page.getByTestId('bar-Unassigned')).toHaveAttribute('aria-label', 'Unassigned: 12 tickets, 48 percent. Activate to open the queue filtered to this.');
    await expect(page.getByTestId('bar-Unassigned')).toContainText('12 · 48%');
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
    await expect(rows(page)).toHaveCount(5);
    await page.goBack();
    await page.getByTestId('bar-reactivate_account').focus();
    await page.keyboard.press('Space');
    await expect(rows(page)).toHaveCount(3);
  });

  test('close-reason bars filter by reason; pending list and rule checks link out', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('chart-reasons').locator('[role="button"]').first()).toHaveAttribute('aria-label', /20 percent/);
    await page.getByTestId('bar-manager_mismatch').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(page.getByTestId('chip-reason')).toHaveText(/Manager mismatch/);
    await page.goto('/');
    await expect(page.getByTestId('pending-list').getByRole('link').nth(1)).toContainText('REQ-1036');
    await page.getByTestId('pending-list').getByRole('link').nth(1).click();
    await expect(page.getByTestId('approval-heading')).toContainText('APR-');
    await page.goto('/');
    await expect(page.getByTestId('check-R3')).toContainText('1');
    await page.getByTestId('check-R3').getByRole('link').click();
    await expect(page).toHaveURL(/reference\/rules\?rule=R3/);
  });

  test('counts update live after a scenario closes a ticket', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('bar-Closed incomplete')).toHaveAttribute('data-count', '5');
    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await closeIncomplete(page);
    await page.getByTestId('nav-dashboard').click();
    await expect(page.getByTestId('dist-total')).toHaveText('26 tickets');
    await expect(page.getByTestId('bar-Closed incomplete')).toHaveAttribute('aria-label', /Closed incomplete: 6 tickets, 23 percent/);
    await expect(page.getByTestId('kpi-closed-incomplete')).toContainText('2');
    await expect(page.getByTestId('bar-manager_mismatch')).toHaveAttribute('data-count', '2');
  });

  test('"Show as table" reveals the same numbers in a real table', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByTestId('chart-status-table-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('chart-status-table').getByRole('row', { name: /Unassigned 12 48%/ })).toBeVisible();
    await page.getByTestId('chart-reasons-table-toggle').click();
    await expect(page.getByTestId('chart-reasons-table').getByRole('row', { name: /No HR record 1 20%/ })).toBeVisible();
  });
});
