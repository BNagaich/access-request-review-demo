import { describe, expect, it } from 'vitest';
import { computeDistribution, niceTicks } from '../../src/state/distribution';
import type { RequestType, TicketState } from '../../src/rules/types';

// Any ticket a specialist has acted on is assigned; only untouched open tickets are not.
const t = (state: TicketState, selectedType: RequestType = 'new_access', correctedType?: RequestType, assignee: string | undefined = state === 'open' && !correctedType ? undefined : 'You (demo specialist)') => ({
  state,
  selectedType,
  correctedType,
  assignee,
});

describe('computeDistribution', () => {
  it('handles an empty list', () => {
    const d = computeDistribution([]);
    expect(d.total).toBe(0);
    expect(d.byStatus.map((b) => [b.key, b.count, b.percent])).toEqual([
      ['Unassigned', 0, 0],
      ['In progress', 0, 0],
      ['Waiting on client team', 0, 0],
      ['Closed complete', 0, 0],
      ['Closed incomplete', 0, 0],
    ]);
    expect(d.byType.every((b) => b.count === 0 && b.percent === 0)).toBe(true);
    expect(d.byType.map((b) => b.key)).toEqual(['new_access', 'update_access', 'reactivate_account', 'update_next_approver']);
  });

  it('buckets statuses in workflow order with whole-number percentages', () => {
    const d = computeDistribution([
      t('open'),
      t('open', 'new_access', 'reactivate_account'), // corrected → picked up by the specialist
      t('identity_check'),
      t('account_setup'),
      t('finishing'),
      t('awaiting_approval'),
      t('closed_complete'),
      t('closed_incomplete'),
    ]);
    expect(d.total).toBe(8);
    expect(d.byStatus.map((b) => [b.key, b.count, b.percent])).toEqual([
      ['Unassigned', 1, 13],
      ['In progress', 4, 50],
      ['Waiting on client team', 1, 13],
      ['Closed complete', 1, 13],
      ['Closed incomplete', 1, 13],
    ]);
  });

  it('sorts types largest first using the corrected type, ties in canonical order', () => {
    const d = computeDistribution([
      t('open', 'update_next_approver'),
      t('open', 'update_next_approver'),
      t('open', 'new_access', 'reactivate_account'),
      t('open', 'update_access'),
    ]);
    expect(d.byType.map((b) => [b.key, b.count, b.percent])).toEqual([
      ['update_next_approver', 2, 50],
      ['update_access', 1, 25],
      ['reactivate_account', 1, 25],
      ['new_access', 0, 0],
    ]);
    expect(d.byType[0].label).toBe('Update next approver');
  });

  it('counts the seeded queue', async () => {
    const { buildInitialState } = await import('../../src/state/seed');
    const s = buildInitialState(new Date('2026-01-01T00:00:00Z'));
    const d = computeDistribution(Object.values(s.tickets));
    expect(d.total).toBe(25);
    expect(d.byStatus.map((b) => b.count)).toEqual([12, 1, 2, 5, 5]);
    expect(d.byType[0]).toMatchObject({ key: 'new_access', count: 16 });
  });
});

describe('niceTicks', () => {
  it.each([
    [0, [0, 1]],
    [3, [0, 1, 2, 3]],
    [7, [0, 2, 4, 6, 8]],
    [12, [0, 5, 10, 15]],
  ])('max %d → %j', (max, ticks) => expect(niceTicks(max)).toEqual(ticks));
});
