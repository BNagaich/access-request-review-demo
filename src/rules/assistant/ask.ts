// Rules assistant, mode 2: answer questions about the rules. Deterministic keyword and entity
// matching over the rule definitions and the reference tables — no AI, no guessing. If nothing
// matches, it says so.
import { APPROVAL_LIMIT_ROWS, NON_LEADERSHIP_EXAMPLES, TITLES, approvalLimitFor } from '../data/approvalLimits';
import { ENTITIES, SCOPE_METHOD_LABELS, type Entity } from '../data/entities';
import { GROUPS } from '../data/groups';
import { ROLES } from '../data/roles';
import { RULE_DEFINITIONS } from '../definitions';
import { REFERENCE_TABLES, type RefTable } from '../reference';
import type { RefLink, Region } from '../types';

export interface AnswerRows {
  table: RefTable['id'];
  rowIds: string[];
}

export interface Answer {
  kind: 'answer' | 'no_match';
  question: string;
  heading: string;
  text: string;
  rows?: AnswerRows;
  ruleIds: string[];
  sources: RefLink[];
}

export const SUGGESTED_QUESTIONS = [
  "What's the approval limit for an EMEA Director?",
  'Which roles need client approval?',
  'What happens if the manager has no account?',
  'How is access scope set for Malaysia?',
];

// ---------- entity extraction ----------

const REGION_WORDS: [RegExp, Region][] = [
  [/\bemea\b|\beurope\b/, 'EMEA'],
  [/\bapac\b|\basia\b/, 'APAC'],
  [/\blatam\b|\blatin america\b/, 'LATAM'],
  [/\bna\b|\bnorth america\b/, 'NA'],
];

const ENTITY_WORDS: [RegExp, string][] = [
  [/\bmalaysia\b|\bmalaysian\b|\bsdn\b/, 'HM3010'],
  [/\bphilippines\b|\bphilippine\b|\bfilipino\b|\bph\b/, 'HM3020'],
  [/\bgermany\b|\bgerman\b|\bgmbh\b/, 'HM2010'],
  [/\buk\b|\bunited kingdom\b|\bbritain\b|\bbritish\b|\bengland\b/, 'HM2020'],
  [/\bcanada\b|\bcanadian\b/, 'HM1020'],
  [/\bmexico\b|\bméxico\b|\bmexican\b/, 'HM4010'],
  [/\bus\b|\busa\b|\bunited states\b|(?<!north |latin )\bamerica\b/, 'HM1010'],
];

function normalise(q: string): string {
  return q.toLowerCase().replace(/[’']/g, "'").replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ').trim();
}

interface Found {
  region?: Region;
  entity?: Entity;
  title?: string;
  roleIds: string[];
  ruleIds: string[];
}

export function extract(question: string): Found {
  const q = normalise(question);
  const entityCode = ENTITY_WORDS.find(([re]) => re.test(q))?.[1];
  const entity = ENTITIES.find((e) => e.code === entityCode);
  const region = REGION_WORDS.find(([re]) => re.test(q))?.[1] ?? entity?.region;
  const title = [...TITLES, ...NON_LEADERSHIP_EXAMPLES].sort((a, b) => b.length - a.length).find((t) => new RegExp(`\\b${t.toLowerCase()}s?\\b`).test(q));
  const roleIds = ROLES.filter((r) => q.includes(r.id.toLowerCase()) || q.includes(r.name.toLowerCase())).map((r) => r.id);
  const ruleIds = [...q.matchAll(/\b([rhf]\d{1,2})\b/g)].map((m) => m[1].toUpperCase()).filter((id) => RULE_DEFINITIONS.some((d) => d.id === id));
  return { region, entity, title, roleIds, ruleIds };
}

// ---------- answers ----------

const rule = (id: string): RefLink => ({ table: 'rules', rowId: id, label: `${id} ${RULE_DEFINITIONS.find((d) => d.id === id)!.name}` });
const row = (table: RefTable['id'], id: string, label?: string): RefLink => ({ table, rowId: id, label: label ?? `${REFERENCE_TABLES[table].title}: ${id}` });

function answer(question: string, heading: string, text: string, ruleIds: string[], rows?: AnswerRows): Answer {
  const sources: RefLink[] = [...ruleIds.map(rule), ...(rows ? rows.rowIds.map((id) => row(rows.table, id)) : [])];
  return { kind: 'answer', question, heading, text, ruleIds, rows, sources };
}

const money = (n: number, c: string) => `${n.toLocaleString('en-US')} ${c}`;

function approvalLimits(question: string, f: Found): Answer {
  const rule = 'Only titles that start with Manager, Senior Manager, Director, Senior Director or VP get a limit; Admin Assistant gets a small one; every other title gets 0.';
  if (f.region && f.title) {
    const { limit, currency, row } = approvalLimitFor(f.region, f.title);
    if (row) {
      return answer(question, `Approval limit: ${f.region} ${f.title}`, `The approval limit for a ${f.title} in ${f.region} is ${money(row.limit, row.currency)} (R7).`, ['R7'], { table: 'approval-limits', rowIds: [row.id] });
    }
    return answer(question, `Approval limit: ${f.region} ${f.title}`, `“${f.title}” does not start with a leadership title, so R7 sets the limit to ${money(limit, currency)} in ${f.region}. ${rule}`, ['R7']);
  }
  if (f.title && !approvalLimitFor('NA', f.title).row) {
    return answer(question, `Approval limit for a ${f.title}`, `“${f.title}” does not start with a leadership title, so R7 sets the limit to 0 in every region. ${rule}`, ['R7']);
  }
  const rows = APPROVAL_LIMIT_ROWS.filter((r) => (!f.region || r.region === f.region) && (!f.title || r.title === approvalLimitFor(r.region, f.title).row?.title));
  const ids = rows.map((r) => r.id);
  if (f.region) return answer(question, `Approval limits in ${f.region}`, `R7 sets these limits for ${f.region}, by HR title. ${rule}`, ['R7'], { table: 'approval-limits', rowIds: ids });
  if (f.title) return answer(question, `Approval limits for a ${f.title}`, `A ${f.title}'s limit depends on their region (R7):`, ['R7'], { table: 'approval-limits', rowIds: ids });
  return answer(question, 'Approval limits', `R7 looks up the limit from the user's region and HR title. ${rule} Name a region or title (for example “EMEA Director”) for one number.`, ['R7']);
}

function accessScope(question: string, f: Found): Answer {
  const entities = f.entity ? [f.entity] : f.region ? ENTITIES.filter((e) => e.region === f.region) : ENTITIES;
  const groups = GROUPS.filter((g) => entities.some((e) => e.code === g.entityCode));
  if (f.entity) {
    const e = f.entity;
    const g = groups[0];
    const how =
      e.scopeMethod === 'country_group'
        ? `with one billing security group for the whole country: ${g?.id ?? '(none set up)'}`
        : e.scopeMethod === 'content_group_by_department'
          ? `with a content group matched to the user's department (${groups.map((x) => x.department).join(', ')})`
          : "by the user's chart of accounts — there is no group";
    return {
      ...answer(question, `Access scope: ${e.name}`, `For ${e.name} (${e.country}, ${e.region}), R10 sets access scope ${how}. Any other group needs client team approval (H2).`, ['R10', 'H2'], { table: 'companies', rowIds: [e.code] }),
      sources: [rule('R10'), rule('H2'), row('companies', e.code, `Companies & regions: ${e.name}`), ...groups.map((x) => row('groups', x.id, `Groups: ${x.id}`))],
    };
  }
  const methods = Array.from(new Set(entities.map((e) => SCOPE_METHOD_LABELS[e.scopeMethod].toLowerCase())));
  return answer(question, f.region ? `Access scope in ${f.region}` : 'How access scope is set', `R10 sets access scope by the user's legal entity: ${methods.join('; ')}.`, ['R10'], { table: 'companies', rowIds: entities.map((e) => e.code) });
}

interface Intent {
  test: (q: string, f: Found) => boolean;
  run: (question: string, f: Found) => Answer;
}

const INTENTS: Intent[] = [
  { test: (q) => /\b(approval )?limits?\b|approve up to|how much can|spend/.test(q), run: approvalLimits },
  {
    test: (q) => /\broles?\b|permission/.test(q) && /approv|client|extra|need|beyond/.test(q),
    run: (question) =>
      answer(question, 'Roles that need client team approval', 'These roles are beyond the standard set, so the client team must approve them first (H1). R8 only grants the standard role.', ['H1', 'R8'], {
        table: 'roles',
        rowIds: ROLES.filter((r) => r.kind === 'extra').map((r) => r.id),
      }),
  },
  {
    test: (q, f) => /\b(standard|default) roles?\b|\broles?\b/.test(q) || f.roleIds.length > 0,
    run: (question, f) =>
      answer(question, 'Roles', 'R8 grants the standard role and removes the default role; extra roles need client team approval (H1).', ['R8', 'H1'], {
        table: 'roles',
        rowIds: f.roleIds.length ? f.roleIds : ROLES.map((r) => r.id),
      }),
  },
  {
    test: (q) => /manager/.test(q) && /(no|without|doesn't have|does not have|missing|inactive)\b.{0,30}(account|procurement)|no account/.test(q),
    run: (question) =>
      answer(question, 'If the manager has no procurement account', "R4 fails, so R5 closes the ticket as incomplete. The user is asked to have their manager request a procurement account, then submit a new request. The specialist confirms the close.", ['R4', 'R5'], {
        table: 'comment-templates',
        rowIds: ['manager-no-account'],
      }),
  },
  {
    test: (q) => /manager/.test(q) && /match|wrong|different|mismatch/.test(q),
    run: (question) =>
      answer(question, "If the manager doesn't match the HR record", 'R3 fails, so R5 closes the ticket as incomplete and asks the user to correct the manager and submit a new request.', ['R3', 'R5'], {
        table: 'comment-templates',
        rowIds: ['manager-mismatch'],
      }),
  },
  { test: (q) => /access scope|\bscope\b|content group|billing|security group/.test(q), run: accessScope },
  {
    test: (q) => /hr record|not in (the )?hr|no hr|hr system/.test(q),
    run: (question) =>
      answer(question, 'If the requester has no HR record', 'R2 fails, so R5 closes the ticket as incomplete and asks the user to get added to the HR system first.', ['R2', 'R5'], { table: 'comment-templates', rowIds: ['no-hr-record'] }),
  },
  { test: (q) => /next approver/.test(q), run: (question) => answer(question, 'Next approver updates', 'R11: the new next approver must be the manager in the HR record. If it matches, the update needs no further approval.', ['R11']) },
  {
    test: (q) => /department/.test(q),
    run: (question) =>
      answer(question, 'Department changes and problems', "R12: a department the user asks for must match the HR record, or the ticket closes incomplete. If the department isn't set up for the entity, the client team fixes it (H5).", ['R12', 'H5']),
  },
  { test: (q) => /mirror|same access as|copy (the )?access/.test(q), run: (question) => answer(question, 'Mirror-user requests', 'Copying another user’s access needs client team approval (H4).', ['H4']) },
  { test: (q) => /reactivat/.test(q), run: (question) => answer(question, 'Reactivations', 'Identity checks still run (R2–R4). The account is set back to active, and the user must be added to the SSO dashboard group (F2).', ['R1', 'R2', 'R3', 'R4', 'F2']) },
  { test: (q) => /login|user ?name/.test(q), run: (question) => answer(question, 'Login names', 'R6: legal first name + "." + last name from the HR record, lowercase, accents and spaces removed, hyphens kept.', ['R6']) },
  { test: (q) => /licen[cs]e/.test(q), run: (question) => answer(question, 'Licenses', "R9: Purchasing license only, with access restricted to the user's chart of accounts.", ['R9']) },
  { test: (q) => /dashboard group|sso|group add|tile/.test(q), run: (question) => answer(question, 'SSO dashboard group', 'F2: every new and reactivated account needs the user added to the SSO dashboard group. The specialist asks their supervisor or the client team and the app records it.', ['F2'], { table: 'comment-templates', rowIds: ['group-add-request'] }) },
  { test: (q) => /comment|template/.test(q), run: (question) => answer(question, 'Comments the app posts', 'Every ticket gets the request label comment (F1); closes and requests use these templates.', ['F1'], { table: 'comment-templates', rowIds: REFERENCE_TABLES['comment-templates'].rows.map((r) => r.id) }) },
  { test: (q) => /request type|wrong type|picked the wrong/.test(q), run: (question) => answer(question, 'Request type', 'R1: the type comes from the ticket; if the records contradict it, the specialist corrects it and the ticket follows the corrected path.', ['R1']) },
  { test: (q) => /necessity|which project|why .*need/.test(q), run: (question) => answer(question, 'Access necessity', 'H3: for update requests that add access, the specialist records the project and why the user needs it.', ['H3']) },
];

export function askRules(question: string): Answer {
  const q = normalise(question);
  const f = extract(question);
  if (!q) return noMatch(question);
  const intent = INTENTS.find((i) => i.test(q, f));
  if (intent) return intent.run(question, f);
  if (f.ruleIds.length) {
    const defs = f.ruleIds.map((id) => RULE_DEFINITIONS.find((d) => d.id === id)!);
    return answer(question, defs.map((d) => `${d.id} ${d.name}`).join(', '), defs.map((d) => `${d.id}: ${d.description}`).join(' '), f.ruleIds);
  }
  if (f.entity) return accessScope(question, f);
  return noMatch(question);
}

function noMatch(question: string): Answer {
  return {
    kind: 'no_match',
    question,
    heading: 'No match',
    text: "I couldn't match that to a rule or a reference table, so I won't guess. Try naming a region, title, role, entity or rule ID, or browse Reference.",
    ruleIds: [],
    sources: [{ table: 'rules', label: 'Browse Reference' }],
  };
}
