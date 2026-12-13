import { expect, type Page } from '@playwright/test';

/** Open the top-bar Demo menu (if closed) and choose one of its items. */
export async function demo(page: Page, item: 'start-guided-demo' | 'pause-toggle' | 'reset-demo') {
  const menu = page.getByTestId('demo-menu');
  if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
  await page.getByTestId(item).click();
}

export async function startScenario(page: Page, scenarioId: string): Promise<string> {
  await page.goto('/');
  await demo(page, 'start-guided-demo');
  await page.getByTestId(`scenario-${scenarioId}`).click();
  const heading = page.getByTestId('ticket-heading');
  await expect(heading).toBeVisible();
  const text = (await heading.textContent()) ?? '';
  const id = text.match(/REQ-\d+/)?.[0];
  if (!id) throw new Error(`No ticket id in "${text}"`);
  await expect(page.getByTestId('guide-panel')).toBeVisible();
  return id;
}

export async function expectStage(page: Page, title: string) {
  await expect(page.getByTestId('stage-heading')).toContainText(title);
}

export async function next(page: Page, expectTitle: string) {
  await page.getByTestId('next-stage').click();
  await expectStage(page, expectTitle);
}

export async function expectStatus(page: Page, status: string) {
  await expect(page.getByTestId('ticket-heading').getByTestId('status-pill')).toHaveText(status);
}

export async function expectComments(page: Page, texts: (string | RegExp)[]) {
  const items = page.getByTestId('ticket-comments').locator('li');
  await expect(items).toHaveCount(texts.length);
  for (let i = 0; i < texts.length; i++) await expect(items.nth(i)).toContainText(texts[i]);
}

/** Visit the activity log filtered to the ticket and check each action appears. */
export async function expectLog(page: Page, ticketId: string, actions: (string | RegExp)[]) {
  await page.goto(`/#/log?ticket=${ticketId}`);
  const table = page.getByTestId('log-table');
  await expect(table).toBeVisible();
  for (const a of actions) await expect(table.getByRole('rowheader', { name: a }).first()).toBeVisible();
}

export async function finishComplete(page: Page, opts: { groupAdd?: 'supervisor' | 'client-team' } = {}) {
  await page.getByTestId('post-request-comment').click();
  if (opts.groupAdd) {
    await page.getByTestId(`group-add-${opts.groupAdd}`).check();
    await page.getByTestId('request-group-add').click();
  }
  await page.getByTestId('close-complete').click();
  await page.getByTestId('confirm-close-complete-btn').click();
  await expectStatus(page, 'Closed complete');
  await expect(page.getByTestId('scenario-summary')).toBeVisible();
}

export async function closeIncomplete(page: Page) {
  await page.getByTestId('close-incomplete').click();
  await expect(page.getByTestId('confirm-close-incomplete')).toBeVisible();
  await page.getByTestId('confirm-close-incomplete-btn').click();
  await expectStatus(page, 'Closed incomplete');
  await expect(page.getByTestId('scenario-summary')).toBeVisible();
}

/** Act as the client team on the pending item, then return to the ticket. */
export async function decideApproval(page: Page, decision: 'approve' | 'reject') {
  await page.getByTestId('open-approval').click();
  await expect(page.getByTestId('approval-heading')).toBeVisible();
  if (decision === 'approve') {
    await page.getByTestId('approve').click();
  } else {
    await page.getByTestId('reject').click();
    await expect(page.getByTestId('reject-reason')).not.toHaveValue('');
    await page.getByTestId('confirm-reject').click();
  }
  await expect(page.getByTestId('approval-done')).toBeVisible();
  await page.getByTestId('back-to-ticket').click();
  await expect(page.getByTestId('ticket-heading')).toBeVisible();
}

/** Press Tab until the element with this test id has focus. Keyboard only, no mouse. */
export async function tabTo(page: Page, testId: string, max = 250) {
  for (let i = 0; i < max; i++) {
    const hit = await page.evaluate((id) => document.activeElement?.getAttribute('data-testid') === id, testId);
    if (hit) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Could not reach ${testId} with Tab`);
}

export async function keyActivate(page: Page, testId: string) {
  await tabTo(page, testId);
  await page.keyboard.press('Enter');
}
