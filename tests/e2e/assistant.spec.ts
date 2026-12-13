import { expect, test } from '@playwright/test';
import { expectStatus, next, startScenario, tabTo } from './helpers';

test.describe('Assistant', () => {
  test('is labelled honestly as rule-based and advisory', async ({ page }) => {
    await page.goto('/#/assistant');
    await expect(page).toHaveURL(/#\/assistant\/check$/);
    await expect(page.getByTestId('assistant-label')).toHaveText('Rules assistant — answers come from the rules and reference tables, not from AI.');
    await expect(page.getByText('Advisory only')).toBeVisible();
  });

  test('check a ticket: the imported record shows its inconsistencies, with rule links', async ({ page }) => {
    await page.goto('/#/assistant/check');
    await page.getByTestId('check-ticket-select').selectOption('REQ-1029');
    await expect(page.getByTestId('check-headline')).toContainText('4 inconsistencies found');
    await expect(page.getByTestId('check-headline')).toContainText('0 items need a person');
    const inc = page.getByTestId('check-inconsistencies');
    await expect(inc).toContainText('without the request comment');
    await expect(inc).toContainText('without the SSO dashboard group-add request');
    await expect(inc).toContainText('Catalog editor (HM_CATALOG_EDITOR) was granted without an approved H1 item');
    await expect(inc).toContainText('R7 allows 0 EUR for “Senior Analyst” in EMEA');
    await expect(page.getByTestId('check-human')).toContainText('Nothing is waiting on a person.');
    await expect(page.getByTestId('check-next')).toContainText('can’t be reopened');
    await expect(page.getByTestId('live-region')).toContainText('Check finished. REQ-1029');
    await inc.getByRole('link', { name: 'H1', exact: true }).click();
    await expect(page).toHaveURL(/#\/reference\/rules\?rule=H1/);
  });

  test('check from a ticket workspace, and it never changes the ticket', async ({ page }) => {
    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await page.getByTestId('check-with-assistant').click();
    await expect(page.getByTestId('check-next')).toContainText('R5');
    await expect(page.getByTestId('check-next')).toContainText('Close the ticket as incomplete');
    await expect(page.getByTestId('check-fails')).toContainText('R3');
    await page.goBack();
    await expectStatus(page, 'In progress');
    await expect(page.getByTestId('stage-heading')).toContainText('Identity checks');
  });

  test('imported record is marked in the queue and on the ticket', async ({ page }) => {
    await page.goto('/#/queue?closed=show');
    await expect(page.getByTestId('queue-row-REQ-1029')).toContainText('Imported record');
    const badge = page.getByTestId('imported-badge-REQ-1029');
    await expect(badge).toHaveAccessibleDescription(/Imported from an older system, before The Doorman's guards existed\. The assistant flags its inconsistencies\./);
    await badge.focus();
    await expect(page.getByRole('tooltip')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tooltip')).toBeHidden();
    await badge.click();
    await expect(page).toHaveURL(/#\/assistant\/check\?ticket=REQ-1029/);
    await page.goto('/#/ticket/REQ-1029');
    await expect(page.getByTestId('imported-banner')).toContainText('Imported record');
  });

  test('ask: every suggested question answers with sources; unknown questions say no match', async ({ page }) => {
    await page.goto('/#/assistant/ask');
    const log = page.getByTestId('ask-log');
    await expect(log).toHaveAttribute('role', 'log');
    await page.getByTestId('suggest-0').click();
    const first = page.getByTestId('ask-entry').nth(0);
    await expect(first).toContainText('The approval limit for a Director in EMEA is 90,000 EUR (R7).');
    await expect(first.getByRole('table')).toContainText('90,000');
    await expect(first.getByRole('link', { name: /R7 Approval limit/ })).toBeVisible();
    await page.getByTestId('suggest-1').click();
    await expect(page.getByTestId('ask-entry').nth(1)).toContainText('HM_RECEIVING_CLERK');
    await page.getByTestId('suggest-2').click();
    await expect(page.getByTestId('ask-entry').nth(2)).toContainText('R4 fails');
    await page.getByTestId('suggest-3').click();
    await expect(page.getByTestId('ask-entry').nth(3)).toContainText('BSG-HM3010-MY');
    await page.getByTestId('ask-input').fill('What is the weather in Oslo?');
    await page.getByTestId('ask-submit').click();
    const last = page.getByTestId('ask-entry').nth(4);
    await expect(last).toContainText("I couldn't match that");
    await expect(last.getByRole('link', { name: 'Browse Reference' })).toBeVisible();
    // History survives navigating away and back within the session.
    await page.getByTestId('nav-queue').click();
    await page.goto('/#/assistant/ask');
    await expect(page.getByTestId('ask-entry')).toHaveCount(5);
    await page.getByTestId('ask-clear').click();
    await expect(page.getByTestId('ask-entry')).toHaveCount(0);
  });

  test('keyboard only: switch to Ask with arrow keys, type, submit, use a chip', async ({ page }) => {
    await page.goto('/#/assistant/check');
    await tabTo(page, 'tab-check');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Ask about the rules' })).toBeFocused();
    await expect(page).toHaveURL(/#\/assistant\/ask$/);
    await tabTo(page, 'ask-input');
    await page.keyboard.type('limit for a Philippines senior analyst');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('ask-entry').first()).toContainText('“Senior Analyst” does not start with a leadership title, so R7 sets the limit to 0 USD in APAC.');
    await expect(page.getByTestId('ask-input')).toBeFocused();
    await tabTo(page, 'suggest-1');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('ask-entry')).toHaveCount(2);
  });
});
