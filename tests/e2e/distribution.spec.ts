import { expect, test } from '@playwright/test';
import { closeIncomplete, next, startScenario } from './helpers';

const rows = (page: import('@playwright/test').Page) => page.getByTestId('queue-table').locator('tbody tr');

test.describe('Ticket distribution chart', () => {
  test('shows totals, count and percent labels, status bars in workflow order', async ({ page }) => {
    await page.goto('/#/queue');
    await expect(page.getByTestId('dist-total')).toHaveText('12 tickets');
    const status = page.getByTestId('chart-status').locator('[role="button"]');
    await expect(status).toHaveCount(5);
    const names = await status.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!.split(':')[0]));
    expect(names).toEqual(['Unassigned', 'In progress', 'Waiting on client team', 'Closed complete', 'Closed incomplete']);
    await expect(page.getByTestId('bar-Unassigned')).toHaveAttribute('aria-label', 'Unassigned: 12 tickets, 100 percent. Activate to filter the queue.');
    await expect(page.getByTestId('bar-Unassigned')).toContainText('12 · 100%');
    const types = await page.getByTestId('chart-type').locator('[role="button"]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-count'))));
    expect(types).toEqual([...types].sort((a, b) => b - a));
  });

  test('clicking a bar filters the table, chip and second click clear it', async ({ page }) => {
    await page.goto('/#/queue');
    await page.getByTestId('bar-update_access').click();
    await expect(rows(page)).toHaveCount(2);
    await expect(page.getByTestId('bar-update_access')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('chip-type')).toHaveText(/Type: update access/);
    await expect(page.getByTestId('live-region')).toHaveText('Queue filtered to update access, 2 tickets.');
    await page.getByTestId('bar-update_access').click();
    await expect(rows(page)).toHaveCount(12);
    await expect(page.getByTestId('filter-chips')).toHaveCount(0);

    await page.getByTestId('bar-reactivate_account').click();
    await expect(rows(page)).toHaveCount(1);
    await page.getByTestId('chip-type').click();
    await expect(rows(page)).toHaveCount(12);
    await expect(page.getByTestId('live-region')).toHaveText('Filter cleared. Showing all 12 tickets.');
    await expect(page.locator('#tickets-h')).toBeFocused();
  });

  test('keyboard activation (Enter and Space) filters the same way', async ({ page }) => {
    await page.goto('/#/queue');
    await page.getByTestId('bar-update_next_approver').focus();
    await page.keyboard.press('Enter');
    await expect(rows(page)).toHaveCount(1);
    await expect(page.getByTestId('chip-type')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(rows(page)).toHaveCount(12);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Space');
    await expect(page.getByTestId('chip-type')).toBeVisible();
  });

  test('counts update live after a scenario closes a ticket', async ({ page }) => {
    await page.goto('/#/queue');
    await expect(page.getByTestId('bar-Closed incomplete')).toHaveAttribute('data-count', '0');
    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await closeIncomplete(page);
    await page.getByTestId('nav-queue').click();
    await expect(page.getByTestId('dist-total')).toHaveText('13 tickets');
    await expect(page.getByTestId('bar-Closed incomplete')).toHaveAttribute('aria-label', 'Closed incomplete: 1 ticket, 8 percent. Activate to filter the queue.');
    await expect(page.getByTestId('bar-Closed incomplete')).toContainText('1 · 8%');
    await page.getByTestId('bar-Closed incomplete').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(page.getByTestId('live-region')).toHaveText('Queue filtered to Closed incomplete, 1 ticket.');
  });

  test('"Show as table" reveals the same numbers in a real table', async ({ page }) => {
    await page.goto('/#/queue');
    const toggle = page.getByTestId('chart-status-table-toggle');
    await expect(page.getByTestId('chart-status-table')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const table = page.getByTestId('chart-status-table');
    await expect(table.getByRole('row', { name: /Unassigned 12 100%/ })).toBeVisible();
  });
});
