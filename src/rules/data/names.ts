// Readable names for the codes the process uses: billing and content groups, charts of
// accounts and roles. The data keeps the codes (guards compare them); anything shown to a
// person says the name first and the code after, e.g. "Philippines billing group (BSG-HM3020-PH)".
import { entityByCode } from './entities';
import { GROUPS } from './groups';
import { ROLES } from './roles';

const SHORT_COUNTRY: Record<string, string> = { 'United States': 'US', 'United Kingdom': 'UK' };
const country = (entityCode: string) => {
  const c = entityByCode(entityCode)?.country;
  return c ? SHORT_COUNTRY[c] ?? c : entityCode;
};
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, p: string, ch: string) => `${p}${ch.toUpperCase()}`).replace(/-/g, ' ');

/** The readable name for a code, or undefined if it isn't one we know how to name. */
export function codeName(code: string): string | undefined {
  const role = ROLES.find((r) => r.id === code);
  if (role) return role.name;
  const group = GROUPS.find((g) => g.id === code);
  if (group?.kind === 'billing') return `${group.country} billing group`;
  if (group?.kind === 'content') return `${country(group.entityCode)} ${group.department} content group`;
  // Groups the client team creates later (H5) follow the same pattern but are not in the table.
  let m = /^CG-(HM\d{4})-([A-Z][A-Z-]*)$/.exec(code);
  if (m) return `${country(m[1])} ${titleCase(m[2])} content group`;
  m = /^BSG-(HM\d{4})-([A-Z-]+)$/.exec(code);
  if (m) return `${country(m[1])} billing group`;
  m = /^COA-(HM\d{4})-(\d+)$/.exec(code);
  if (m) return `${country(m[1])} chart of accounts ${m[2]}`;
  return undefined;
}

/** "Name (CODE)", or the code alone if it has no name. */
export function withName(code: string): string {
  const n = codeName(code);
  return n ? `${n} (${code})` : code;
}

const CODE = /(?<![(\w-])(BSG-HM\d{4}-[A-Z]{2,}|CG-HM\d{4}-[A-Z](?:[A-Z-]*[A-Z])?|COA-HM\d{4}-\d+|HM_[A-Z]+(?:_[A-Z]+)*|GENERIC_DEFAULT_USER)(?![\w])/g;

/** Put the readable name in front of every bare code in a piece of display text. */
export function humanize(text: string): string {
  return text.replace(CODE, (code) => withName(code));
}
