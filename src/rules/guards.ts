// Guards enforced by the reducer (not just the UI). Each returns an error message or null.
import { approvalFor, F1, needsDashboardGroup } from './rules';
import { UNKNOWN_TITLE_LIMIT, approvalLimitRow } from './data/approvalLimits';
import { STANDARD_ROLES } from './data/roles';
import type { AccountPreview } from './process';
import type { Region, Ticket } from './types';

/** No role outside the standard set unless an approved H1 item exists. */
export function checkRoleGrant(ticket: Ticket, roles: string[], existingRoles: string[] = []): string | null {
  const extra = roles.filter((r) => !STANDARD_ROLES.includes(r) && !existingRoles.includes(r));
  if (!extra.length) return null;
  if (approvalFor(ticket, 'H1')?.status === 'approved' && extra.every((r) => ticket.requestedExtraRoles.includes(r))) return null;
  return `Guard: ${extra.join(', ')} is outside the standard role set and has no approved H1 item.`;
}

/** No content or billing group beyond the R10 default unless an approved H2 item exists. */
export function checkGroupAdd(ticket: Ticket, groups: string[], defaultGroups: string[]): string | null {
  const extra = groups.filter((g) => !defaultGroups.includes(g));
  if (!extra.length) return null;
  if (approvalFor(ticket, 'H2')?.status === 'approved' && extra.every((g) => ticket.requestedExtraGroups.includes(g))) return null;
  return `Guard: ${extra.join(', ')} is beyond the R10 default and has no approved H2 item.`;
}

/** Approval limit can never exceed the table value for the title. */
export function checkApprovalLimit(region: Region, title: string, limit: number): string | null {
  const max = approvalLimitRow(region, title)?.limit ?? UNKNOWN_TITLE_LIMIT;
  return limit > max ? `Guard: approval limit ${limit} exceeds the table value ${max} for ${region} "${title}".` : null;
}

/** Validate the record that would be written before leaving Account setup. */
export function checkAccountPreview(ticket: Ticket, preview: AccountPreview | undefined, existingRoles: string[] = []): string | null {
  if (!preview) return null;
  const { roles, groups, defaultGroups, approvalLimit, title, region } = preview.data;
  return (
    checkRoleGrant(ticket, roles, existingRoles) ??
    checkGroupAdd(ticket, groups, defaultGroups) ??
    (title !== undefined && approvalLimit !== undefined ? checkApprovalLimit(region, title, approvalLimit) : null)
  );
}

/** A ticket cannot reach closed_complete without F1, and without F2 when it applies. */
export function checkCanCloseComplete(ticket: Ticket): string | null {
  if (F1(ticket, undefined, []).result !== 'pass') return 'Guard: the F1 request comment has not been posted.';
  if (needsDashboardGroup(ticket) && !ticket.groupAddRequestedFrom) return 'Guard: the F2 dashboard group add has not been requested.';
  return null;
}
