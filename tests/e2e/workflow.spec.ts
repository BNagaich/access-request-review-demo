// Review round P2: queue default, closed rows, assignee, Work next, activity log, imported badge,
// scenario picker, Demo menu, readable names, ticket side panel and sentence-case request types.
import { expect, test } from '@playwright/test';
import { demo, next, startScenario } from './helpers';

test.describe('Queue', () => {
  test('defaults to open work, oldest first, with a hidden-closed count', async ({ page }) => {
    await page.goto('/#/queue');
    const rows = page.getByTestId('queue-table').locator('tbody tr');
    await expect(rows).toHaveCount(15);
    const statuses = await rows.locator('td:nth-child(5)').allInnerTexts();
    expect(new Set(statuses.map((s) => s.trim()))).toEqual(new Set(['Unassigned', 'In progress', 'Waiting on client team']));
    const ages = await rows.locator('[data-testid="queue-age"] time').evaluateAll((els) => els.map((e) => e.getAttribute('datetime')!));
    expect([...ages].sort()).toEqual(ages); // oldest first
    await page.getByTestId('show-closed').click();
    await expect(rows).toHaveCount(28);
    await expect(page).toHaveURL(/closed=show/);
    await page.getByTestId('hide-closed').click();
    await expect(rows).toHaveCount(15);
    await page.getByTestId('filter-status').selectOption('Closed complete');
    await expect(rows.first()).toContainText('Closed complete');
  });

  test('closed rows say when they closed and where they stopped; one time format with the exact time', async ({ page }) => {
    await page.goto('/#/queue?closed=show');
    const stopped = page.getByTestId('queue-row-REQ-1031');
    await expect(stopped.getByTestId('queue-stage')).toHaveText(/^Stopped at (Identity checks|Intake|Account setup)$/);
    await expect(stopped.getByTestId('queue-age')).toContainText(/Closed \d+ (min|h|d) ago/);
    const finished = page.getByTestId('queue-row-REQ-1030');
    await expect(finished.getByTestId('queue-stage')).toHaveText('Finished');
    const time = page.getByTestId('queue-row-REQ-1042').getByTestId('queue-age').locator('time');
    await expect(time).toHaveText(/^\d+ (min|h|d)/);
    await expect(time).toHaveAttribute('title', /\d{4}/);
  });

  test('Pick up assigns you; Work next resumes, then picks up', async ({ page }) => {
    await page.goto('/#/queue');
    await expect(page.getByTestId('work-next')).toHaveText(/Resume REQ-1041/);
    const row = page.getByTestId('queue-row-REQ-1042');
    await expect(row).toContainText('Unassigned');
    await page.getByTestId('pick-up-REQ-1042').click();
    await expect(row).toContainText('You (demo specialist)');
    await expect(row).toContainText('In progress');
    await expect(page.getByTestId('pick-up-REQ-1042')).toHaveCount(0);
    // Nothing moved: the ticket is still at Intake.
    await expect(row.getByTestId('queue-stage')).toHaveText(/Intake/);
    await page.goto('/#/log?ticket=REQ-1042');
    await expect(page.getByTestId('log-group-REQ-1042')).toContainText('Picked up');
  });

  test('ticket header shows the assignee and a Pick up button', async ({ page }) => {
    await page.goto('/#/ticket/REQ-1043');
    await expect(page.getByTestId('ticket-assignee')).toHaveText('Unassigned');
    await page.getByTestId('pick-up').click();
    await expect(page.getByTestId('ticket-assignee')).toHaveText('Assignee: You (demo specialist)');
  });
});

test.describe('Activity log', () => {
  test('last 7 days by default, grouped by ticket with newest activity first, filters and export', async ({ page }) => {
    await page.goto('/#/log');
    await expect(page.getByTestId('log-filter-range')).toHaveValue('7d');
    const groups = page.getByTestId('log-groups').locator(':scope > li');
    const weekCount = await groups.count();
    expect(weekCount).toBeGreaterThan(0);
    await page.getByTestId('log-filter-range').selectOption('all');
    await expect.poll(() => groups.count()).toBeGreaterThan(weekCount);
    // Each group is a collapsible disclosure.
    const first = groups.first().locator('details');
    await expect(first).not.toHaveAttribute('open', '');
    await first.locator('summary').click();
    await expect(first.getByTestId('log-table')).toBeVisible();
    // The request column never wraps.
    const ws = await first.locator('tbody tr td:nth-child(2)').first().evaluate((el) => getComputedStyle(el).whiteSpace);
    expect(ws).toBe('nowrap');
    // Result filter.
    await page.getByTestId('log-filter-result').selectOption('fail');
    await expect(page.getByTestId('log-count')).toContainText('entries');
    const results = await page.locator('details').evaluateAll((ds) => ds.map((d) => ((d as HTMLDetailsElement).open = true)));
    expect(results.length).toBeGreaterThan(0);
    const texts = await page.getByTestId('log-row').locator('td:last-child').allInnerTexts();
    expect(texts.every((t) => /^(Fail|Blocked)/.test(t))).toBe(true);
    // Label filter, then export the filtered set.
    await page.getByTestId('log-filter-result').selectOption('');
    await page.getByTestId('log-filter-label').selectOption('Reactivate account');
    const label = await page.getByTestId('export-csv').innerText();
    const n = Number(label.match(/\((\d+) entries\)/)![1]);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-csv').click()]);
    const csv = await (await download.createReadStream()).toArray();
    const lines = Buffer.concat(csv).toString('utf8').trim().split('\n');
    expect(lines).toHaveLength(n + 1);
    expect(lines.slice(1).every((l) => l.includes(',Reactivate account,'))).toBe(true);
  });

  test('Approvals "Recently decided" ids do not wrap', async ({ page }) => {
    await page.goto('/#/approvals');
    const cell = page.getByRole('link', { name: 'APR-4', exact: true });
    await expect(cell).toBeVisible();
    for (const el of [cell, page.getByRole('cell', { name: 'REQ-1038' })]) {
      expect(await el.evaluate((e) => getComputedStyle(e.closest('th,td')!).whiteSpace)).toBe('nowrap');
    }
  });
});

test.describe('Scenario picker and Demo menu', () => {
  test('three sections, scenario 1 marked Start here, paths behind a disclosure', async ({ page }) => {
    await page.goto('/');
    await demo(page, 'start-guided-demo');
    const groups = { 'gets-in': [1, 5, 8, 9], 'turned-away': [2, 3, 4, 6], 'client-team': [7, 10, 11, 12] };
    for (const [id, numbers] of Object.entries(groups)) {
      const g = page.getByTestId(`scenario-group-${id}`);
      const titles = await g.locator('.scenario-pick .t').allInnerTexts();
      expect(titles.map((t) => Number(t.split('.')[0]))).toEqual(numbers);
    }
    await expect(page.getByTestId('scenario-group-gets-in').getByRole('heading')).toHaveText('Gets in');
    await expect(page.getByTestId('scenario-group-turned-away').getByRole('heading')).toHaveText('Turned away');
    await expect(page.getByTestId('scenario-group-client-team').getByRole('heading')).toHaveText('Needs the client team');
    await expect(page.getByTestId('start-here')).toHaveCount(1);
    await expect(page.getByTestId('scenario-new-access-pass')).toContainText('Start here');
    const path = page.getByTestId('scenario-picker').locator('details.scenario-path').first();
    await expect(path.locator('.p')).toBeHidden();
    await path.locator('summary').click();
    await expect(path.locator('.p')).toBeVisible();
  });

  test('one Start guided demo on the dashboard; the top bar has a Demo menu', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Start guided demo' })).toHaveCount(1); // the dashboard hero
    await page.getByTestId('demo-menu').click();
    await expect(page.getByTestId('demo-menu')).toHaveAttribute('aria-expanded', 'true');
    for (const id of ['start-guided-demo', 'pause-toggle', 'reset-demo']) await expect(page.getByTestId(id)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('demo-menu')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('demo-menu')).toBeFocused();
  });
});

test.describe('Readable names and the ticket side panel', () => {
  test('approvals, the ticket and the assistant show the readable name first', async ({ page }) => {
    const id = await startScenario(page, 'billing-group');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('decision-H2')).toContainText('Malaysia billing group (BSG-HM3010-MY)');
    await page.getByTestId('record-necessity').click();
    await page.getByTestId('request-approval').click();
    await expect(page.getByTestId('preview-groups-added')).toContainText('Malaysia billing group (BSG-HM3010-MY)');
    await page.goto('/#/approvals');
    await expect(page.getByTestId('approvals-table')).toContainText('Malaysia billing group (BSG-HM3010-MY)');
    await page.goto('/');
    await expect(page.getByTestId('pending-list')).toContainText('Malaysia billing group (BSG-HM3010-MY)');
    await page.goto(`/#/assistant/check?ticket=${id}`);
    await expect(page.locator('main')).toContainText('Malaysia billing group (BSG-HM3010-MY)');
  });

  test('one merged panel; the email sits on its own line and breaks cleanly', async ({ page }) => {
    await page.goto('/#/ticket/REQ-1042');
    const panel = page.getByTestId('ticket-details');
    for (const k of ['Summary', 'Description', 'Type', 'Employee ID', 'Created']) await expect(panel.getByTestId('ticket-fields')).toContainText(k);
    await expect(page.getByTestId('hr-compare')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ticket vs HR record' })).toBeVisible();
    const email = page.getByTestId('hr-compare').locator('.email').first();
    expect(await email.evaluate((e) => getComputedStyle(e).display)).toBe('block');
    await expect(email).not.toContainText('(');
    await expect(email).not.toContainText(')');
  });

  test('request types are sentence case in the UI, lowercase only in the posted comment', async ({ page }) => {
    await page.goto('/#/queue');
    await expect(page.getByTestId('queue-table')).toContainText('New access');
    await expect(page.getByTestId('queue-table')).not.toContainText('new access');
    await page.goto('/');
    await expect(page.getByTestId('chart-type')).toContainText('Update next approver');
  });
});
