// A deliberately inconsistent ticket, marked "Imported record", so the Assistant's ticket
// check has something real to find. The app's own guards make these states impossible, so
// it is added as-is (not replayed through the reducer) and is closed and read-only.
import type { Ticket } from '../rules/types';

export function importedTicket(createdAt: string, closedAt: string): Ticket {
  return {
    id: 'REQ-1029',
    createdAt,
    updatedAt: closedAt,
    closedAt,
    imported: true,
    requester: { name: 'Tobias Lindgren', email: 'tobias.lindgren@example.com', employeeId: 'E1028' },
    selectedType: 'reactivate_account',
    managerName: 'Rosa Kettering',
    managerEmail: 'rosa.kettering@example.com',
    summary: 'Reactivate account for Tobias Lindgren (imported)',
    description: 'Back from parental leave. Migrated from the previous tracker.',
    company: 'Halvorsen Medical Ltd.',
    requestedExtraRoles: [],
    requestedExtraGroups: [],
    state: 'closed_complete',
    closedAtStage: 'finish',
    typeConfirmed: true,
    closingComment: 'Reactivated.',
    // Inconsistent on purpose: no F1 request comment, no F2 group-add request, and an extra
    // role granted with no approved H1 item.
    comments: [{ id: 'C-IMP-1', at: closedAt, author: 'Specialist', text: 'Reactivated.', source: 'Closing comment' }],
    approvals: [],
    granted: { roles: ['HM_REQUESTER', 'HM_CATALOG_EDITOR'], groups: ['CG-HM2020-FINANCE'], approvalLimit: 5000 },
  };
}
