import { expect, test } from '@playwright/test';
import { closeIncomplete, finishComplete, next, startScenario } from './helpers';

test.describe('Welcoming UI', () => {
  test('toast after an action: announced, closable, auto-dismisses after 5 s, pauses on hover and focus', async ({ page }) => {
    await page.clock.install();
    await startScenario(page, 'new-access-pass');
    const toast = page.getByTestId('toast').last();
    await expect(toast).toContainText("Scenario ready");
    await page.getByTestId('next-stage').click();
    await expect(page.getByTestId('toast').last()).toContainText('Type confirmed. On to the identity checks.');
    await expect(page.getByTestId('live-region')).toContainText('Type confirmed');
    // Hover pauses the timer.
    await page.getByTestId('toast').last().hover();
    await page.clock.fastForward(8000);
    await expect(page.getByTestId('toast').filter({ hasText: 'Type confirmed' })).toBeVisible();
    await page.mouse.move(0, 0);
    await page.clock.fastForward(5500);
    await expect(page.getByTestId('toast')).toHaveCount(0);
    // Focus pauses too; the close button dismisses.
    await page.getByTestId('next-stage').click();
    await page.clock.fastForward(100); // let the stage-change focus move happen first
    const t2 = page.getByTestId('toast').last();
    await t2.getByRole('button', { name: 'Dismiss notification' }).focus();
    await page.clock.fastForward(8000);
    await expect(t2).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('toast')).toHaveCount(0);
  });

  test('closed-incomplete banner uses plain doorman language; status labels stay plain', async ({ page }) => {
    await startScenario(page, 'manager-mismatch');
    await expect(page.getByTestId('guide-body')).toContainText("I'll walk you through this one step at a time.");
    await next(page, 'Identity checks');
    await closeIncomplete(page);
    await expect(page.getByTestId('outcome-banner')).toHaveText("Turned away: the manager on the ticket doesn't match the HR record.");
    await expect(page.getByTestId('ticket-heading').getByTestId('status-pill')).toHaveText('Closed incomplete');
  });

  test('closed-complete banner and dashboard illustration', async ({ page }) => {
    await startScenario(page, 'update-next-approver');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await next(page, 'Finish');
    await finishComplete(page);
    await expect(page.getByTestId('outcome-banner')).toContainText('Welcome in');
    await page.goto('/');
    const art = page.locator('.welcome svg.illustration');
    await expect(art).toHaveAttribute('aria-hidden', 'true');
  });

  test('warm palette: page background is an off-white, not pure white', async ({ page }) => {
    await page.goto('/');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(246, 242, 234)');
  });
});
