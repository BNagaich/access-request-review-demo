import { Link } from 'react-router-dom';
import type { AccountPreview } from '../../rules/process';
import type { HrRecord, Ticket } from '../../rules/types';
import { REQUEST_LABELS } from '../../rules/types';
import { formatTime } from '../format';
import { Icon } from '../Icon';

export function TicketFields({ ticket }: { ticket: Ticket }) {
  const rows: [string, string | undefined][] = [
    ['Request number', ticket.id],
    ['Summary', ticket.summary],
    ['Description', ticket.description],
    ['Type selected', REQUEST_LABELS[ticket.selectedType]],
    ['Type corrected to', ticket.correctedType ? REQUEST_LABELS[ticket.correctedType] : undefined],
    ['Requester', `${ticket.requester.name} (${ticket.requester.email})`],
    ['Employee ID', ticket.requester.employeeId],
    ['Manager', `${ticket.managerName} (${ticket.managerEmail})`],
    ['Company', ticket.company],
    ['Extra roles requested', ticket.requestedExtraRoles.join(', ') || undefined],
    ['Extra groups requested', ticket.requestedExtraGroups.join(', ') || undefined],
    ['Mirror user', ticket.mirrorUserEmail],
    ['New next approver', ticket.newNextApprover],
    ['Requested department', ticket.requestedDepartment],
    ['Project (H3)', ticket.necessity?.project],
    ['Reason (H3)', ticket.necessity?.reason],
    ['Created', formatTime(ticket.createdAt)],
  ];
  return (
    <section className="card" aria-labelledby="tf-h" data-testid="ticket-fields">
      <h2 id="tf-h">Ticket fields</h2>
      <p className="small muted">From the Ticket system (mock).</p>
      <dl className="fields">
        {rows
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
}

export function HrComparison({ ticket, hr }: { ticket: Ticket; hr: HrRecord | undefined }) {
  if (!hr) {
    return (
      <section className="card" aria-labelledby="hr-h" data-testid="hr-compare">
        <h2 id="hr-h">Ticket vs HR record</h2>
        <p className="mismatch">
          <Icon name="x" />
          No HR record found for {ticket.requester.email}.
        </p>
      </section>
    );
  }
  const n = (s: string) => s.trim().toLowerCase();
  const rows: { field: string; t: string; h: string; same: boolean }[] = [
    { field: 'Name', t: ticket.requester.name, h: `${hr.legalFirstName} ${hr.lastName}`, same: n(ticket.requester.name) === n(`${hr.legalFirstName} ${hr.lastName}`) },
    { field: 'Email', t: ticket.requester.email, h: hr.email, same: n(ticket.requester.email) === n(hr.email) },
    { field: 'Manager', t: ticket.managerName, h: hr.managerName, same: n(ticket.managerName) === n(hr.managerName) || n(ticket.managerEmail) === n(hr.managerEmail) },
    { field: 'Company', t: ticket.company, h: hr.company, same: n(ticket.company) === n(hr.company) },
  ];
  if (ticket.requestedDepartment !== undefined) {
    rows.push({ field: 'Department', t: ticket.requestedDepartment || '—', h: hr.department, same: n(ticket.requestedDepartment) === n(hr.department) });
  }
  if (ticket.newNextApprover !== undefined) {
    rows.push({ field: 'Next approver', t: ticket.newNextApprover, h: hr.managerName, same: n(ticket.newNextApprover) === n(hr.managerName) });
  }
  return (
    <section className="card" aria-labelledby="hr-h" data-testid="hr-compare">
      <h2 id="hr-h">Ticket vs HR record</h2>
      <p className="small muted">
        HR record {hr.employeeId}: {hr.title}, {hr.department}, {hr.country} ({hr.region}), {hr.active ? 'active' : 'inactive'}.
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Ticket compared with HR record">
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Ticket</th>
              <th scope="col">HR system</th>
              <th scope="col">Check</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.field}>
                <th scope="row">{r.field}</th>
                <td>{r.t}</td>
                <td>{r.h}</td>
                <td>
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
                  {f.value}
                  <br />
                  <span className="setby muted">
                    Set by{' '}
                    {/^[RHF]\d/.test(f.setBy) ? <Link to={`/rules?rule=${f.setBy.split(' ')[0]}`}>{f.setBy}</Link> : f.setBy}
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
