// R8 and H1: the role set for Halvorsen Medical procurement accounts.
export interface RoleRow {
  id: string;
  kind: 'standard' | 'default' | 'extra';
  name: string;
  description: string;
}

export const ROLES: RoleRow[] = [
  { id: 'HM_REQUESTER', kind: 'standard', name: 'Requester', description: 'Raise purchase requests within the approval limit. Granted to every account by R8.' },
  { id: 'GENERIC_DEFAULT_USER', kind: 'default', name: 'Generic default user', description: 'Placeholder role every new account starts with. R8 removes it.' },
  { id: 'HM_RECEIVING_CLERK', kind: 'extra', name: 'Receiving clerk', description: 'Confirm that ordered goods arrived. Needs client team approval (H1).' },
  { id: 'HM_CATALOG_EDITOR', kind: 'extra', name: 'Catalog editor', description: 'Edit supplier catalog items and prices. Needs client team approval (H1).' },
  { id: 'HM_INVOICE_VIEWER', kind: 'extra', name: 'Invoice viewer', description: 'See supplier invoices across the entity. Needs client team approval (H1).' },
];

export const STANDARD_ROLES = ROLES.filter((r) => r.kind === 'standard').map((r) => r.id);
export const GENERIC_DEFAULT_ROLE = ROLES.find((r) => r.kind === 'default')!.id;
export const EXTRA_ROLES = ROLES.filter((r) => r.kind === 'extra').map((r) => r.id);
