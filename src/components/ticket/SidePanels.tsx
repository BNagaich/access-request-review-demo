import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { humanize, withName } from '../../rules/data/names';
import type { AccountPreview } from '../../rules/process';
import type { HrRecord, Ticket } from '../../rules/types';
import { REQUEST_TYPE_NAMES } from '../../rules/types';
import { formatExact, formatTime } from '../format';
import { Icon } from '../Icon';

/** An email on its own line, allowed to break only after "." or "-" and before "@". */
export function Email({ value }: { value: string }) {
  const parts = value.split(/(?<=[.-])|(?=@)/);
  return (
    <span className="email">
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {p}
        </Fragment>
      ))}
    </span>
  );
}

function Person({ name, email }: { name: string; email?: string }) {
  return (
    <>
      <span className="person-name">{name}</span>
      {email && <Email value={email} />}
    </>
  );
}

const n = (s: string) => s.trim().toLowerCase();

/** One panel: what the ticket says, then the ticket compared with the HR record, then any extras requested. */
export function TicketDetails({ ticket, hr }: { ticket: Ticket; hr: HrRecord | undefined }) {
  const head: [string, ReactNode][] = [
    ['Summary', ticket.summary],
    ['Description', ticket.description],
    ['Type', ticket.correctedType ? `${REQUEST_TYPE_NAMES[ticket.correctedType]} (corrected from ${REQUEST_TYPE_NAMES[ticket.selectedType]})` : REQUEST_TYPE_NAMES[ticket.selectedType]],
    ['Employee ID', ticket.requester.employeeId],
    ['Created', formatExact(ticket.createdAt)],
  ];
  const extras: [string, string | undefined][] = [
    ['Extra roles requested', ticket.requestedExtraRoles.map(withName).join(', ') || undefined],
    ['Extra groups requested', ticket.requestedExtraGroups.map(withName).join(', ') || undefined],
    ['Mirror user', ticket.mirrorUserEmail],
    ['Project (H3)', ticket.necessity?.project],
    ['Reason (H3)', ticket.necessity?.reason],
  ];
  const rows: { field: string; t: ReactNode; h: ReactNode; same: boolean }[] = [
    {
      field: 'Requester',
      t: <Person name={ticket.requester.name} email={ticket.requester.email} />,
      h: hr ? <Person name={`${hr.legalFirstName} ${hr.lastName}`} email={hr.email} /> : 'Not found',
      same: !!hr && n(ticket.requester.name) === n(`${hr.legalFirstName} ${hr.lastName}`) && n(ticket.requester.email) === n(hr.email),
    },
    {
      field: 'Manager',
      t: <Person name={ticket.managerName} email={ticket.managerEmail} />,
      h: hr ? <Person name={hr.managerName} email={hr.managerEmail} /> : '—',
      same: !!hr && (n(ticket.managerName) === n(hr.managerName) || n(ticket.managerEmail) === n(hr.managerEmail)),
    },
    { field: 'Company', t: ticket.company, h: hr?.company ?? '—', same: !!hr && n(ticket.company) === n(hr.company) },
  ];
  if (ticket.requestedDepartment !== undefined) {
    rows.push({ field: 'Department', t: ticket.requestedDepartment || '—', h: hr?.department ?? '—', same: !!hr && n(ticket.requestedDepartment) === n(hr.department) });
  }
  if (ticket.newNextApprover !== undefined) {
    rows.push({ field: 'Next approver', t: ticket.newNextApprover, h: hr?.managerName ?? '—', same: !!hr && n(ticket.newNextApprover) === n(hr.managerName) });
  }
  return (
    <section className="card" aria-labelledby="td-h" data-testid="ticket-details">
      <h2 id="td-h">Ticket</h2>
      <p className="small muted">From the Ticket system (mock), checked against the HR system (mock).</p>
      <dl className="fields" data-testid="ticket-fields">
        {head.map(([k, v]) => (
          <div key={k} style={{ display: 'contents' }}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h3 id="hr-h" className="subhead">Ticket vs HR record</h3>
      {hr ? (
        <p className="small muted">
          HR record {hr.employeeId}: {hr.title}, {hr.department}, {hr.country} ({hr.region}), {hr.active ? 'active' : 'inactive'}.
        </p>
      ) : (
        <p className="mismatch">
          <Icon name="x" />
          No HR record found for this requester.
        </p>
      )}
      <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="hr-h" data-testid="hr-compare">
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Ticket</th>
              <th scope="col">HR system</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.field}>
                <th scope="row">{r.field}</th>
                <td>{r.t}</td>
                <td>
                  {r.h}
                  <span className="compare-result">
                    {r.same ? (
                      <span className="match">
                        <Icon name="check" />
                        Matches
                      </span>
                    ) : (
                      <span className="mismatch" data-testid={`mismatch-${r.field.toLowerCase().replace(/\s/g, '-')}`}>
                        <Icon name="alert" />
                        Doesn't match
                      </span>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {extras.some(([, v]) => v !== undefined) && (
        <>
          <h3 className="subhead">Also requested</h3>
          <dl className="fields">
            {extras
              .filter(([, v]) => v !== undefined)
              .map(([k, v]) => (
                <div key={k} style={{ display: 'contents' }}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
        </>
      )}
    </section>
  );
}

export function AccountPreviewPanel({ preview }: { preview: AccountPreview | undefined }) {
  const heading = preview?.mode === 'create' ? 'Account preview (to be created)' : preview?.mode === 'reactivate' ? 'Account preview (to be reactivated)' : 'Account preview (to be updated)';
  return (
    <section className="card" aria-labelledby="ap-h" data-testid="account-preview">
      <h2 id="ap-h">{preview ? heading : 'Account preview'}</h2>
      {!preview ? (
        <p className="muted">No preview: there is no HR record to build an account from.</p>
      ) : (
        <>
          <p className="small muted">The record the Procurement system would get. Each field names the rule that set it. Nothing is sent anywhere.</p>
          <dl className="fields">
            {preview.fields.map((f) => (
              <div key={f.label} style={{ display: 'contents' }}>
                <dt>{f.label}</dt>
                <dd data-testid={`preview-${f.label.toLowerCase().replace(/[^a-z]+/g, '-')}`}>
                  {humanize(f.value)}
                  <br />
                  <span className="setby muted">
                    Set by{' '}
                    {/^[RHF]\d/.test(f.setBy) ? <Link to={`/reference/rules?rule=${f.setBy.split(' ')[0]}`}>{f.setBy}</Link> : f.setBy}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}

export function Comments({ ticket }: { ticket: Ticket }) {
  return (
    <section className="card" aria-labelledby="cm-h" data-testid="ticket-comments">
      <h2 id="cm-h">Ticket comments</h2>
      {ticket.comments.length === 0 ? (
        <p className="muted">No comments posted yet. Every ticket gets the request comment (F1) before it closes.</p>
      ) : (
        <ol className="comments">
          {ticket.comments.map((c) => (
            <li key={c.id} data-testid={`comment-${c.source.replace(/\s/g, '-')}`}>
              <div className="comment-meta">
                {c.author} · {c.source} · {formatTime(c.at)}
              </div>
              <div>{c.text}</div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
