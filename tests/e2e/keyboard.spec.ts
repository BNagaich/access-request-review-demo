import { expect, test, type Page } from '@playwright/test';
import { expectComments, expectLog, expectStage, expectStatus, keyActivate, tabTo } from './helpers';

async function keyboardStart(page: Page, scenarioId: string) {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByText('Skip to main content')).toBeFocused();
  await keyActivate(page, 'demo-menu');
  await expect(page.getByTestId('demo-menu')).toHaveAttribute('aria-expanded', 'true');
  await keyActivate(page, 'start-guided-demo');
  await expect(page.getByTestId('scenario-picker')).toBeVisible();
  await keyActivate(page, `scenario-${scenarioId}`);
  await expect(page.getByTestId('ticket-heading')).toBeVisible();
  return ((await page.getByTestId('ticket-heading').textContent()) ?? '').match(/REQ-\d+/)![0];
}

async function keyNext(page: Page, title: string, stageText: string) {
  await keyActivate(page, 'next-stage');
  await expectStage(page, title);
  await expect(page.getByTestId('stage-heading')).toBeFocused();
  await expect(page.getByTestId('live-region')).toContainText(stageText);
}

test.describe('Keyboard only', () => {
  test('1. New access, all checks pass — by keyboard', async ({ page }) => {
    const id = await keyboardStart(page, 'new-access-pass');
    await keyNext(page, 'Identity checks', 'Stage 2 of 5: Identity checks');
    await keyNext(page, 'Account setup', 'Stage 3 of 5: Account setup');
    await keyNext(page, 'Finish', 'Stage 5 of 5: Finish');
    await keyActivate(page, 'post-request-comment');
    await tabTo(page, 'group-add-supervisor');
    await page.keyboard.press('Space');
    await keyActivate(page, 'request-group-add');
    await keyActivate(page, 'close-complete');
    await expect(page.getByTestId('confirm-close-complete')).toBeVisible();
    await expect(page.getByTestId('confirm-close-complete-btn')).toBeFocused();
    await page.keyboard.press('Enter');
    await expectStatus(page, 'Closed complete');
    await expectComments(page, [`${id} — new access`, /SSO dashboard group/, 'Access set up as requested']);
    await expectLog(page, id, ['F1 Request comment posted', 'F2 Dashboard group add requested', 'Closed as complete']);
  });

  test('2. Manager mismatch — by keyboard, with dialog Escape and focus return', async ({ page }) => {
    const id = await keyboardStart(page, 'manager-mismatch');
    await keyNext(page, 'Identity checks', 'Stage 2 of 5: Identity checks');
    await keyActivate(page, 'close-incomplete');
    await expect(page.getByTestId('confirm-close-incomplete')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('confirm-close-incomplete')).not.toBeVisible();
    await expect(page.getByTestId('close-incomplete')).toBeFocused();
    await page.keyboard.press('Enter');
    await keyActivate(page, 'confirm-close-incomplete-btn');
    await expectStatus(page, 'Closed incomplete');
    await expectComments(page, [`${id} — new access`, /correct the manager/]);
    await expectLog(page, id, ['R3 Manager matches HR record', 'Closed as incomplete (R5']);
  });

  test('7. Extra role request — by keyboard through Approvals', async ({ page }) => {
    const id = await keyboardStart(page, 'extra-role');
    await keyNext(page, 'Identity checks', 'Identity checks');
    await keyNext(page, 'Account setup', 'Account setup');
    await keyActivate(page, 'request-approval');
    await expectStage(page, 'Approvals');
    await keyActivate(page, 'open-approval');
    await keyActivate(page, 'approve');
    await keyActivate(page, 'back-to-ticket');
    await expectStage(page, 'Account setup');
    await keyActivate(page, 'next-stage');
    await expectStage(page, 'Finish');
    await keyActivate(page, 'post-request-comment');
    await keyActivate(page, 'request-group-add');
    await keyActivate(page, 'close-complete');
    await keyActivate(page, 'confirm-close-complete-btn');
    await expectStatus(page, 'Closed complete');
    await expectLog(page, id, [/H1 APR-\d+ approved/, 'Closed as complete']);
  });
});
