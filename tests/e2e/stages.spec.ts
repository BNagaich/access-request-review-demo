// Review items 2–7: stage status labels, the Next label, five stages, closed-ticket wording,
// and the Dashboard rule-check columns.
import { expect, test } from '@playwright/test';
import { closeIncomplete, next, startScenario } from './helpers';

test.describe('Stage labels tell the truth', () => {
  test('open ticket, all identity checks passed: "Ready to continue"', async ({ page }) => {
    await page.goto('/#/ticket/REQ-1042');
    await expect(page.getByTestId('step-status-intake')).toHaveText('Ready to continue');
    await page.getByTestId('next-stage').click();
    await expect(page.getByTestId('step-status-identity')).toHaveText('Ready to continue');
    await expect(page.getByTestId('step-status-intake')).toHaveText('Passed');
    await expect(page.getByTestId('stepper')).not.toContainText('Needs action');
  });

  test('a stage waiting on the client team says so, and Next names Finish', async ({ page }) => {
    await page.goto('/#/ticket/REQ-1036');
    await expect(page.getByTestId('step-status-approvals')).toHaveText('Waiting on client team');
    await expect(page.getByTestId('step-approvals').locator('svg')).toHaveCount(1);
    await expect(page.getByTestId('stepper')).not.toContainText('Needs action');
    await expect(page.getByTestId('next-stage')).toHaveText(/Next stage: Finish/);
    await expect(page.getByTestId('next-stage')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByTestId('stage-panel').getByTestId('disabled-reason')).toContainText('Approving returns the ticket to Account setup');
  });

  test('closed incomplete: R5 is done, the stage is "Stopped here", nothing says "Needs action"', async ({ page }) => {
    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await expect(page.getByTestId('decision-R5')).toContainText('Needs action');
    await closeIncomplete(page);
    await expect(page.getByTestId('decision-R5')).toHaveAttribute('data-status', 'fired');
    await expect(page.getByTestId('decision-R5')).toContainText('Done — closed incomplete');
    await expect(page.getByTestId('step-status-identity')).toHaveText('Stopped here');
    await expect(page.getByTestId('step-status-setup')).toHaveText('Not reached');
    await expect(page.locator('.step[aria-current="step"]')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('Needs action');
  });

  test('every seeded closed ticket is free of "Needs action"', async ({ page }) => {
    for (const id of ['REQ-1029', 'REQ-1031', 'REQ-1035', 'REQ-1038']) {
      await page.goto(`/#/ticket/${id}`);
      await expect(page.getByTestId('ticket-heading')).toBeVisible();
      await expect(page.locator('main'), id).not.toContainText('Needs action');
    }
  });
});

test.describe('Five stages on every ticket', () => {
  test('no approval needed: Approvals is "Not needed", numbering stays "of 5"', async ({ page }) => {
    await page.goto('/#/ticket/REQ-1042');
    await expect(page.getByTestId('stepper').locator('li')).toHaveCount(5);
    await expect(page.getByTestId('step-approvals')).toContainText('Stage 4 of 5');
    await expect(page.getByTestId('step-status-approvals')).toHaveText('Not needed');
    await expect(page.getByTestId('stage-heading')).toHaveText('Stage 1 of 5: Intake');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await next(page, 'Finish');
    await expect(page.getByTestId('stage-heading')).toHaveText('Stage 5 of 5: Finish');
    // Approvals is skipped: Back goes straight to Account setup.
    await expect(page.getByTestId('back-stage')).toHaveText(/Back: Account setup/);
  });

  test('approval needed: same five stages, same numbering', async ({ page }) => {
    await page.goto('/#/ticket/REQ-1048');
    await expect(page.getByTestId('stepper').locator('li')).toHaveCount(5);
    await expect(page.getByTestId('step-status-approvals')).toHaveText('Not started');
  });
});

test.describe('Assistant on a closed ticket', () => {
  test('F1/F2 appear only as inconsistencies; nothing needs a person', async ({ page }) => {
    await page.goto('/#/assistant/check?ticket=REQ-1029');
    await expect(page.getByTestId('check-human')).toContainText('Needs a person (0)');
    await expect(page.getByTestId('check-human')).not.toContainText('F1');
    await expect(page.getByTestId('check-inconsistencies')).toContainText('F1');
    await expect(page.getByTestId('check-inconsistencies')).toContainText('F2');
    await expect(page.getByTestId('check-next')).toContainText('Closed tickets can’t be reopened');
  });
});

test.describe('Dashboard rule checks', () => {
  test('columns are defined, and R5 counts the tickets it closed as Fired', async ({ page }) => {
    await page.goto('/');
    const legend = page.getByTestId('rule-checks-legend');
    for (const col of ['Checked', 'Passed', 'Failed', 'Pending', 'Fired']) await expect(legend).toContainText(col);
    const r5 = page.getByTestId('check-R5');
    const closedByR5 = Number(await r5.locator('[data-col="fired"]').textContent());
    expect(closedByR5).toBeGreaterThan(0);
    await expect(r5.locator('[data-col="pending"]')).toHaveText('0');
    // R1 runs on every ticket.
    const total = Number(((await page.getByTestId('dist-total').textContent()) ?? '').match(/\d+/)![0]);
    await expect(page.getByTestId('check-R1').locator('[data-col="checked"]')).toHaveText(String(total));
  });
});
