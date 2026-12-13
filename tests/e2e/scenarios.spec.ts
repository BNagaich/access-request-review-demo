import { expect, test } from '@playwright/test';
import {
  closeIncomplete, decideApproval, demo, expectComments, expectLog, expectStage, expectStatus, finishComplete, next, startScenario,
} from './helpers';

test.describe('Guided scenarios (mouse)', () => {
  test('1. New access, all checks pass', async ({ page }) => {
    const id = await startScenario(page, 'new-access-pass');
    await expectStage(page, 'Intake');
    await expect(page.getByTestId('decision-R1')).toHaveAttribute('data-status', 'pass');
    await next(page, 'Identity checks');
    for (const r of ['R2', 'R3', 'R4']) await expect(page.getByTestId(`decision-${r}`)).toHaveAttribute('data-status', 'pass');
    await next(page, 'Account setup');
    await expect(page.getByTestId('preview-login-name')).toContainText('jordan.ellery');
    await expect(page.getByTestId('preview-approval-limit')).toContainText('0 EUR'); // Analyst: individual contributor
    await next(page, 'Finish');
    await expect(page.getByTestId('close-complete')).toHaveAttribute('aria-disabled', 'true');
    await finishComplete(page, { groupAdd: 'supervisor' });
    await expectComments(page, [`${id} — new access`, /SSO dashboard group/, 'Access set up as requested']);
    await expect(page.getByTestId('summary-rules')).toContainText('R10');
    await expectLog(page, id, ['Request type confirmed', 'R6 Login name', 'F1 Request comment posted', 'F2 Dashboard group add requested', 'Closed as complete']);
  });

  test('2. Manager mismatch', async ({ page }) => {
    const id = await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await expect(page.getByTestId('decision-R3')).toHaveAttribute('data-status', 'fail');
    await expect(page.getByTestId('mismatch-manager')).toContainText("Doesn't match");
    await expect(page.getByTestId('next-stage')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByTestId('template-comment')).toContainText('correct the manager');
    await closeIncomplete(page);
    await expectComments(page, [`${id} — new access`, /correct the manager/]);
    await expectLog(page, id, ['R3 Manager matches HR record', 'F1 Request comment', 'Closed as incomplete (R5']);
  });

  test('3. Manager has no procurement account', async ({ page }) => {
    const id = await startScenario(page, 'manager-no-account');
    await next(page, 'Identity checks');
    await expect(page.getByTestId('decision-R4')).toHaveAttribute('data-status', 'fail');
    await closeIncomplete(page);
    await expectComments(page, [`${id} — new access`, /request a procurement account/]);
    await expectLog(page, id, ['R4 Manager has an active procurement account', 'Closed as incomplete (R5']);
  });

  test('4. Requester not in HR system', async ({ page }) => {
    const id = await startScenario(page, 'not-in-hr');
    await next(page, 'Identity checks');
    await expect(page.getByTestId('decision-R2')).toHaveAttribute('data-status', 'fail');
    await expect(page.getByTestId('decision-R3')).toHaveAttribute('data-status', 'not_applicable');
    await closeIncomplete(page);
    await expectComments(page, [`${id} — new access`, /add you to the HR system/]);
    await expectLog(page, id, ['R2 Requester has an active HR record', 'Closed as incomplete (R5']);
  });

  test('5. Update next approver', async ({ page }) => {
    const id = await startScenario(page, 'update-next-approver');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('decision-R11')).toHaveAttribute('data-status', 'pass');
    await expect(page.getByTestId('preview-new-next-approver')).toContainText('Kenji Morrow');
    await next(page, 'Finish');
    await expect(page.getByTestId('action-group-add')).toHaveCount(0);
    await finishComplete(page);
    await expectComments(page, [`${id} — update next approver`, 'Next approver updated']);
    await expectLog(page, id, ['R11 Next approver update', 'F1 Request comment posted', 'Closed as complete']);
  });

  test('6a. Department change — matches HR', async ({ page }) => {
    const id = await startScenario(page, 'department-change');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('decision-R12')).toHaveAttribute('data-status', 'fail');
    await page.getByTestId('requested-department').fill('Finance');
    await page.getByTestId('check-department').click();
    await expect(page.getByTestId('decision-R12')).toHaveAttribute('data-status', 'pass');
    await next(page, 'Finish');
    await finishComplete(page);
    await expectComments(page, [`${id} — update access`, 'Department updated']);
    await expectLog(page, id, ['Requested department checked', 'R12 Department change requested by the user', 'Closed as complete']);
  });

  test('6b. Department change — mismatch closes incomplete', async ({ page }) => {
    const id = await startScenario(page, 'department-change');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('requested-department')).toHaveValue('Marketing');
    await expect(page.getByTestId('decision-R12')).toHaveAttribute('data-status', 'fail');
    await expect(page.getByTestId('guide-body')).toContainText('does not match');
    await closeIncomplete(page);
    await expectComments(page, [`${id} — update access`, /updated in the HR system first/]);
    await expectLog(page, id, ['R12 Department change requested by the user', 'Closed as incomplete (R12']);
  });

  test('7a. Extra role request — approved', async ({ page }) => {
    const id = await startScenario(page, 'extra-role');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('decision-H1')).toHaveAttribute('data-status', 'needs_action');
    await expect(page.getByTestId('next-stage')).toHaveAttribute('aria-disabled', 'true');
    await page.getByTestId('request-approval').click();
    await expectStage(page, 'Approvals');
    await expect(page.getByTestId('approvals-count')).toContainText('3');
    await expectStatus(page, 'Waiting on client team');
    await decideApproval(page, 'approve');
    await expectStage(page, 'Account setup');
    await expect(page.getByTestId('preview-extra-roles')).toContainText('HM_RECEIVING_CLERK');
    await next(page, 'Finish');
    await finishComplete(page, { groupAdd: 'client-team' });
    await expectComments(page, [`${id} — new access`, /client team to add/, 'Access set up']);
    await expectLog(page, id, ['Sent for client team approval (H1', /H1 APR-\d+ approved/, 'Closed as complete']);
  });

  test('7b. Extra role request — rejected', async ({ page }) => {
    const id = await startScenario(page, 'extra-role');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await page.getByTestId('request-approval').click();
    await decideApproval(page, 'reject');
    await expectStatus(page, 'Closed incomplete');
    await expect(page.getByTestId('guide-body')).toContainText('You chose to reject');
    await expectComments(page, [`${id} — new access`, /did not approve/]);
    await expectLog(page, id, [/H1 APR-\d+ rejected/, 'Closed as incomplete after H1 rejection']);
  });

  test('8. Reactivation', async ({ page }) => {
    const id = await startScenario(page, 'reactivation');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('preview-status')).toContainText('Active (reactivated)');
    await next(page, 'Finish');
    await expect(page.getByTestId('action-group-add')).toBeVisible();
    await finishComplete(page, { groupAdd: 'supervisor' });
    await expectComments(page, [`${id} — reactivate account`, /SSO dashboard group/, 'Account reactivated']);
    await expectLog(page, id, ['R2 Requester has an active HR record', 'F2 Dashboard group add requested', 'Closed as complete']);
  });

  test('9. Wrong request type selected', async ({ page }) => {
    const id = await startScenario(page, 'wrong-type');
    await expect(page.getByTestId('decision-R1')).toHaveAttribute('data-status', 'needs_action');
    await expect(page.getByTestId('next-stage')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByTestId('corrected-type')).toHaveValue('reactivate_account');
    await page.getByTestId('apply-correction').click();
    await expect(page.getByTestId('decision-R1')).toHaveAttribute('data-status', 'pass');
    await expect(page.getByTestId('ticket-heading')).toContainText('Reactivate account');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await next(page, 'Finish');
    await finishComplete(page, { groupAdd: 'supervisor' });
    await expectComments(page, [`${id} — reactivate account`, /SSO dashboard group/, 'Account reactivated']);
    await expectLog(page, id, ['R1 Request type corrected', 'Closed as complete']);
  });

  test('10a. Billing group for another entity — approved', async ({ page }) => {
    const id = await startScenario(page, 'billing-group');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('request-approval')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByTestId('necessity-project')).toHaveValue(/shared services/);
    await page.getByTestId('necessity-project').fill('APAC shared services consolidation, phase 2');
    await page.getByTestId('record-necessity').click();
    await expect(page.getByTestId('decision-H3')).toHaveAttribute('data-status', 'pass');
    await page.getByTestId('request-approval').click();
    await expectStage(page, 'Approvals');
    await page.getByTestId('open-approval').click();
    await expect(page.getByTestId('approval-justification')).toContainText('phase 2');
    await page.getByTestId('approve').click();
    await page.getByTestId('back-to-ticket').click();
    await expectStage(page, 'Account setup');
    await expect(page.getByTestId('preview-groups-added')).toContainText('BSG-HM3010-MY');
    await next(page, 'Finish');
    await finishComplete(page);
    await expectComments(page, [/Access necessity/, `${id} — update access`, 'Billing group added']);
    await expectLog(page, id, ['H3 Access necessity recorded', 'Sent for client team approval (H2', /H2 APR-\d+ approved/, 'Closed as complete']);
  });

  test('10b. Billing group for another entity — rejected', async ({ page }) => {
    const id = await startScenario(page, 'billing-group');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await page.getByTestId('record-necessity').click();
    await page.getByTestId('request-approval').click();
    await decideApproval(page, 'reject');
    await expectStatus(page, 'Closed incomplete');
    await expectComments(page, [/Access necessity/, `${id} — update access`, /Malaysian entity employee/]);
    await expectLog(page, id, [/H2 APR-\d+ rejected/, 'Closed as incomplete after H2 rejection']);
  });

  test('11. Mirror-user request', async ({ page }) => {
    const id = await startScenario(page, 'mirror-user');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('preview-login-name')).toContainText('grace.vanderberg');
    await expect(page.getByTestId('decision-H4')).toHaveAttribute('data-status', 'needs_action');
    await page.getByTestId('request-approval').click();
    await decideApproval(page, 'approve');
    await expect(page.getByTestId('preview-mirrored-from')).toContainText('owen.thackeray@example.com');
    await next(page, 'Finish');
    await finishComplete(page, { groupAdd: 'supervisor' });
    await expectComments(page, [`${id} — new access`, /SSO dashboard group/, 'Access set up']);
    await expectLog(page, id, ['Sent for client team approval (H4', /H4 APR-\d+ approved/, 'Closed as complete']);
  });

  test('12. Department problem found during setup', async ({ page }) => {
    const id = await startScenario(page, 'department-problem');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('decision-R10')).toHaveAttribute('data-status', 'needs_action');
    await page.getByTestId('notify-client-team').click();
    await expectStage(page, 'Approvals');
    await expect(page.getByTestId('next-stage')).toHaveAttribute('aria-disabled', 'true');
    await decideApproval(page, 'approve');
    await expect(page.getByTestId('decision-R10')).toHaveAttribute('data-status', 'pass');
    await expect(page.getByTestId('preview-content-group-billing-scope')).toContainText('CG-HM2010-SUSTAINABILITY');
    await next(page, 'Finish');
    await finishComplete(page, { groupAdd: 'client-team' });
    await expectComments(page, [`${id} — new access`, /client team to add/, 'Access set up']);
    await expectLog(page, id, ['Client team notified (H5', /H5 APR-\d+ approved/, 'R10 Content group', 'Closed as complete']);
  });
});

test.describe('App-level behaviour', () => {
  test('opens to the dashboard with the demo badge', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('demo-badge')).toHaveText('Demo — fictional data', { useInnerText: true });
    await expect(page).toHaveTitle('Dashboard · The Doorman');
    await page.getByTestId('nav-queue').click();
    await expect(page).toHaveTitle('Queue · The Doorman');
    // Open work only by default; closed tickets are counted and hidden.
    await expect(page.getByTestId('queue-table').locator('tbody tr')).toHaveCount(15);
    await expect(page.getByTestId('closed-toggle')).toHaveText('13 closed tickets hidden — Show 13 closed tickets');
  });

  test('work next ticket opens the oldest open ticket', async ({ page }) => {
    await page.goto('/#/queue');
    await page.getByTestId('work-next').click();
    await expect(page.getByTestId('ticket-heading')).toContainText('REQ-1041');
  });

  test('queue filters and summary counts update', async ({ page }) => {
    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await closeIncomplete(page);
    await page.goto('/#/queue');
    await page.getByTestId('filter-status').selectOption('Closed incomplete');
    await expect(page.getByTestId('queue-table').locator('tbody tr')).toHaveCount(9);
    await expect(page.getByTestId('chip-status')).toHaveText(/Closed incomplete/);
    await expect(page).toHaveURL(/status=Closed\+incomplete/);
  });

  test('pause processing disables actions with a reason and is logged', async ({ page }) => {
    await page.goto('/#/ticket/REQ-1042');
    await demo(page, 'pause-toggle');
    await expect(page.getByTestId('paused-banner')).toBeVisible();
    await expect(page.getByTestId('demo-menu')).toContainText('Paused');
    await expect(page.getByTestId('next-stage')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByTestId('stage-panel').getByTestId('disabled-reason').first()).toContainText('Paused');
    await page.getByTestId('next-stage').click({ force: true });
    await expectStage(page, 'Intake');
    await demo(page, 'pause-toggle');
    await next(page, 'Identity checks');
    await page.goto('/#/log?actor=Specialist');
    const app = page.getByTestId('log-group-app');
    await expect(app).toContainText('Processing paused');
    await expect(app).toContainText('Processing resumed');
  });

  test('reset demo asks for confirmation and restores the seed', async ({ page }) => {
    await startScenario(page, 'new-access-pass');
    await demo(page, 'reset-demo');
    await expect(page.getByTestId('reset-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('reset-dialog')).not.toBeVisible();
    await expect(page.getByTestId('demo-menu')).toBeFocused();
    await demo(page, 'reset-demo');
    await page.getByTestId('confirm-reset').click();
    await page.goto('/#/queue?closed=show');
    await expect(page.getByTestId('queue-table').locator('tbody tr')).toHaveCount(28);
  });

  test('closed tickets are read-only and completed stages can be revisited', async ({ page }) => {
    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await page.getByTestId('back-stage').click();
    await expectStage(page, 'Intake');
    await expect(page.getByTestId('readonly-note')).toBeVisible();
    await page.getByTestId('forward-stage').click();
    await closeIncomplete(page);
    await expect(page.getByTestId('readonly-note')).toContainText('cannot be reopened');
    await expect(page.getByTestId('human-actions')).toHaveCount(0);
  });

  test('Why? on a rule row matches the Rules screen', async ({ page }) => {
    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    const why = page.getByTestId('why-R3');
    await why.locator('summary').click();
    const ruleText = await page.goto('/#/reference?rule=R3').then(() => page.getByTestId('rule-card-R3').locator('p').first().textContent());
    await page.goBack();
    await page.getByTestId('why-R3').locator('summary').click();
    await expect(page.getByTestId('why-R3')).toContainText(ruleText!.trim());
  });

  test('activity log filters and exports CSV', async ({ page }) => {
    await page.goto('/#/log');
    await page.getByTestId('log-filter-ticket').selectOption('REQ-1050');
    await expect(page).toHaveURL(/ticket=REQ-1050/);
    const rows = page.getByTestId('log-row');
    await expect(rows.first()).toContainText('REQ-1050');
    const download = page.waitForEvent('download');
    await page.getByTestId('export-csv').click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('activity-log-REQ-1050.csv');
  });

  test('guide panel collapses and expands', async ({ page }) => {
    await startScenario(page, 'new-access-pass');
    await page.getByTestId('guide-toggle').click();
    await expect(page.getByTestId('guide-body')).toBeHidden();
    await expect(page.getByTestId('guide-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('live-region')).toContainText('Guide collapsed.');
    await page.getByTestId('guide-toggle').click();
    await expect(page.getByTestId('guide-body')).toBeVisible();
  });
});
