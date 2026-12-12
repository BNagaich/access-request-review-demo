import { useId, useRef, useState, type ReactNode } from 'react';
import type { Scenario } from '../../fixtures/scenarios';
import type { AvailableAction } from '../../rules/process';
import { effectiveType, needsDashboardGroup, requestComment } from '../../rules/rules';
import { REQUEST_LABELS, REQUEST_TYPES, type RequestType, type Ticket } from '../../rules/types';
import { useAnnounce, useStore } from '../../state/store';
import { ActionButton } from '../ActionButton';
import { Dialog } from '../Dialog';
import { Icon } from '../Icon';

interface Props {
  ticket: Ticket;
  actions: AvailableAction[];
  scenario?: Scenario;
  /** Index of the action that gets the primary style, or -1. */
  primaryIndex: number;
}

function Field({
  id, label, error, hint, children,
}: { id: string; label: string; error?: string; hint?: string; children: (describedBy: string | undefined) => ReactNode }) {
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {children(describedBy)}
      {error && (
        <span className="field-error" id={`${id}-err`}>
          <Icon name="alert" />
          {error}
        </span>
      )}
    </div>
  );
}

function Box({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  return (
    <section className="human-action" data-testid={testId} aria-label={title}>
      <h3>
        <span className="tag tag-human">Human</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function CorrectType({ ticket, suggested, scenario, primary }: { ticket: Ticket; suggested: RequestType; scenario?: Scenario; primary: boolean }) {
  const { dispatch } = useStore();
  const announce = useAnnounce();
  const id = useId();
  const [value, setValue] = useState<RequestType>(scenario?.demo.correctedType ?? suggested);
  return (
    <Box title="R1 · Correct the request type" testId="action-correct-type">
      <p>
        The user selected “{REQUEST_LABELS[ticket.selectedType]}”. Suggested by R1: “{REQUEST_LABELS[suggested]}”.
      </p>
      <div className="form-grid">
        <Field id={id} label="Corrected request type">
          {(d) => (
            <select id={id} value={value} onChange={(e) => setValue(e.target.value as RequestType)} aria-describedby={d} data-testid="corrected-type">
              {REQUEST_TYPES.map((t) => (
                <option key={t} value={t}>
                  {REQUEST_LABELS[t]}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <ActionButton
        variant={primary ? 'primary' : 'secondary'}
        data-testid="apply-correction"
        onClick={() => {
          dispatch({ type: 'CORRECT_TYPE', ticketId: ticket.id, requestType: value });
          announce(`Request type corrected to ${REQUEST_LABELS[value]}.`);
        }}
      >
        Apply correction
      </ActionButton>
    </Box>
  );
}

function CloseIncomplete({ ticket, comment, ruleId }: { ticket: Ticket; comment: string; ruleId: string }) {
  const { dispatch } = useStore();
  const announce = useAnnounce();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement | null>(null);
  const f1Posted = ticket.comments.some((c) => c.source === 'F1');
  return (
    <Box title={`${ruleId} · Close as incomplete`} testId="action-close-incomplete">
      <p>The ticket must close as incomplete. This comment will be posted to the user:</p>
      <blockquote className="quote" data-testid="template-comment">
        {comment}
      </blockquote>
      <ActionButton variant="danger" icon="x" data-testid="close-incomplete" onClick={(e) => { btn.current = e.currentTarget; setOpen(true); }}>
        Close as incomplete
      </ActionButton>
      <Dialog
        open={open}
        title={`Close ${ticket.id} as incomplete?`}
        onClose={() => setOpen(false)}
        returnFocusTo={btn.current}
        testId="confirm-close-incomplete"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setOpen(false)} data-autofocus>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger-solid"
              data-testid="confirm-close-incomplete-btn"
              onClick={() => {
                setOpen(false);
                dispatch({ type: 'CLOSE_INCOMPLETE', ticketId: ticket.id });
                announce(`${ticket.id} closed as incomplete.`);
              }}
            >
              Close as incomplete
            </button>
          </>
        }
      >
        <p>
          <strong>Consequence:</strong> the ticket is set to “Closed incomplete” and becomes read-only. Closed tickets cannot be reopened; the user must submit a new request.
        </p>
        <p>These comments will be posted on the ticket:</p>
        <ol>
          {!f1Posted && <li className="mono">{requestComment(ticket)}</li>}
          <li>{comment}</li>
        </ol>
      </Dialog>
    </Box>
  );
}

function RecordNecessity({ ticket, scenario, primary }: { ticket: Ticket; scenario?: Scenario; primary: boolean }) {
  const { dispatch } = useStore();
  const announce = useAnnounce();
  const pid = useId();
  const rid = useId();
  const [project, setProject] = useState(ticket.necessity?.project ?? scenario?.demo.project ?? '');
  const [reason, setReason] = useState(ticket.necessity?.reason ?? scenario?.demo.reason ?? '');
  const [errors, setErrors] = useState<{ project?: string; reason?: string }>({});
  const submit = () => {
    const e = { project: project.trim() ? undefined : 'Enter the project.', reason: reason.trim() ? undefined : 'Enter why the user needs this access.' };
    setErrors(e);
    if (e.project || e.reason) {
      document.getElementById(e.project ? pid : rid)?.focus();
      return;
    }
    dispatch({ type: 'RECORD_NECESSITY', ticketId: ticket.id, project, reason });
    announce('Project and reason recorded on the ticket.');
  };
  return (
    <Box title="H3 · Access necessity" testId="action-necessity">
      <p>Ask the user which project the access is for and why they need those specific companies. {ticket.necessity ? 'Recorded — you can update it until you send for approval.' : ''}</p>
      <div className="form-grid">
        <Field id={pid} label="Project" error={errors.project}>
          {(d) => <input id={pid} type="text" value={project} onChange={(e) => setProject(e.target.value)} aria-describedby={d} aria-invalid={!!errors.project} data-testid="necessity-project" />}
        </Field>
        <Field id={rid} label="Why the user needs this access" error={errors.reason}>
          {(d) => <textarea id={rid} value={reason} onChange={(e) => setReason(e.target.value)} aria-describedby={d} aria-invalid={!!errors.reason} data-testid="necessity-reason" />}
        </Field>
      </div>
      <ActionButton variant={primary ? 'primary' : 'secondary'} data-testid="record-necessity" onClick={submit}>
        Record on ticket
      </ActionButton>
    </Box>
  );
}

function SetDepartment({ ticket, scenario, primary }: { ticket: Ticket; scenario?: Scenario; primary: boolean }) {
  const { dispatch } = useStore();
  const announce = useAnnounce();
  const id = useId();
  const [value, setValue] = useState(ticket.requestedDepartment ?? scenario?.demo.requestedDepartment ?? '');
  const [error, setError] = useState<string>();
  return (
    <Box title="R12 · Department requested by the user" testId="action-department">
      <p>R12 checks the department the user asked for against the HR record. Edit the value and check again to see a mismatch.</p>
      <div className="form-grid">
        <Field id={id} label="Department the user asked for" error={error}>
          {(d) => <input id={id} type="text" value={value} onChange={(e) => setValue(e.target.value)} aria-describedby={d} aria-invalid={!!error} data-testid="requested-department" />}
        </Field>
      </div>
      <ActionButton
        variant={primary ? 'primary' : 'secondary'}
        data-testid="check-department"
        onClick={() => {
          if (!value.trim()) {
            setError('Enter a department.');
            document.getElementById(id)?.focus();
            return;
          }
          setError(undefined);
          dispatch({ type: 'SET_REQUESTED_DEPARTMENT', ticketId: ticket.id, department: value });
          announce('Department checked against the HR record.');
        }}
      >
        Check against HR record
      </ActionButton>
    </Box>
  );
}

function GroupAdd({ ticket, scenario, primary }: { ticket: Ticket; scenario?: Scenario; primary: boolean }) {
  const { dispatch } = useStore();
  const announce = useAnnounce();
  const name = useId();
  const [from, setFrom] = useState<'Supervisor' | 'Client team'>(scenario?.demo.groupAddFrom ?? 'Supervisor');
  return (
    <Box title="F2 · Dashboard group add" testId="action-group-add">
      <p>Ask someone to add {ticket.requester.email} to the SSO dashboard group so the procurement tile appears. The app records who you asked.</p>
      <fieldset className="field" style={{ marginBottom: 8 }}>
        <legend>Who did you ask?</legend>
        {(['Supervisor', 'Client team'] as const).map((opt) => (
          <label key={opt} className="radio">
            <input type="radio" name={name} value={opt} checked={from === opt} onChange={() => setFrom(opt)} data-testid={`group-add-${opt === 'Supervisor' ? 'supervisor' : 'client-team'}`} />
            {opt === 'Supervisor' ? 'My supervisor' : 'The client team'}
          </label>
        ))}
      </fieldset>
      <ActionButton
        variant={primary ? 'primary' : 'secondary'}
        data-testid="request-group-add"
        onClick={() => {
          dispatch({ type: 'REQUEST_GROUP_ADD', ticketId: ticket.id, from });
          announce('Dashboard group add request recorded.');
        }}
      >
        Record group add request
      </ActionButton>
    </Box>
  );
}

function CloseComplete({ ticket, scenario, enabled, reason, primary }: { ticket: Ticket; scenario?: Scenario; enabled: boolean; reason?: string; primary: boolean }) {
  const { dispatch } = useStore();
  const announce = useAnnounce();
  const id = useId();
  const [text, setText] = useState(scenario?.demo.closingComment ?? 'Access set up as requested. Closing this ticket.');
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement | null>(null);
  return (
    <Box title="Close the ticket" testId="action-close-complete">
      <div className="form-grid">
        <Field id={id} label="Closing comment" error={error} hint="Posted on the ticket when you close it.">
          {(d) => <textarea id={id} value={text} onChange={(e) => setText(e.target.value)} aria-describedby={d} aria-invalid={!!error} data-testid="closing-comment" />}
        </Field>
      </div>
      <ActionButton
        variant={primary ? 'primary' : 'secondary'}
        icon="check"
        disabledReason={enabled ? undefined : reason}
        data-testid="close-complete"
        onClick={(e) => {
          if (!text.trim()) {
            setError('Enter a closing comment.');
            document.getElementById(id)?.focus();
            return;
          }
          setError(undefined);
          btn.current = e.currentTarget;
          setOpen(true);
        }}
      >
        Close ticket as complete
      </ActionButton>
      <Dialog
        open={open}
        title={`Close ${ticket.id} as complete?`}
        onClose={() => setOpen(false)}
        returnFocusTo={btn.current}
        testId="confirm-close-complete"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              data-autofocus
              data-testid="confirm-close-complete-btn"
              onClick={() => {
                setOpen(false);
                dispatch({ type: 'CLOSE_COMPLETE', ticketId: ticket.id, closingComment: text });
                announce(`${ticket.id} closed as complete.`);
              }}
            >
              Close as complete
            </button>
          </>
        }
      >
        <p>
          <strong>Consequence:</strong> the ticket is set to “Closed complete” and becomes read-only. It cannot be reopened.
        </p>
        <p>This closing comment will be posted:</p>
        <blockquote className="quote">{text}</blockquote>
        {needsDashboardGroup(ticket) && <p>Dashboard group add: requested from the {ticket.groupAddRequestedFrom?.toLowerCase()}.</p>}
      </Dialog>
    </Box>
  );
}

export function HumanActions({ ticket, actions, scenario, primaryIndex }: Props) {
  const { dispatch } = useStore();
  const announce = useAnnounce();
  if (!actions.length) return null;
  return (
    <div className="human-actions stack" data-testid="human-actions">
      <h3 className="visually-hidden">Actions for this stage</h3>
      {actions.map((a, i) => {
        const primary = i === primaryIndex;
        const key = `${a.action.type}-${i}`;
        switch (a.action.type) {
          case 'correct_type':
            return <CorrectType key={key} ticket={ticket} suggested={a.action.suggested} scenario={scenario} primary={primary} />;
          case 'close_incomplete':
            return <CloseIncomplete key={key} ticket={ticket} comment={a.action.comment} ruleId={a.action.ruleId} />;
          case 'record_necessity':
            return <RecordNecessity key={key} ticket={ticket} scenario={scenario} primary={primary} />;
          case 'set_department':
            return <SetDepartment key={key} ticket={ticket} scenario={scenario} primary={primary} />;
          case 'request_approval': {
            const kinds = a.action.kinds;
            return (
              <Box key={key} title={`${kinds.join(', ')} · Client team approval`} testId="action-request-approval">
                <p>
                  These items need client team approval before they can be granted:{' '}
                  {kinds
                    .map((k) => (k === 'H1' ? `extra role ${ticket.requestedExtraRoles.join(', ')}` : k === 'H2' ? `extra group ${ticket.requestedExtraGroups.join(', ')}` : `mirror ${ticket.mirrorUserEmail}`))
                    .join('; ')}
                  .
                </p>
                <ActionButton
                  variant={primary ? 'primary' : 'secondary'}
                  icon="send"
                  disabledReason={a.enabled ? undefined : a.disabledReason}
                  data-testid="request-approval"
                  onClick={() => {
                    dispatch({ type: 'REQUEST_APPROVAL', ticketId: ticket.id });
                    announce('Sent for client team approval. The ticket is waiting on the client team.');
                  }}
                >
                  Send for client team approval
                </ActionButton>
              </Box>
            );
          }
          case 'notify_client_team':
            return (
              <Box key={key} title="H5 · Department or group problem" testId="action-notify">
                <p>{a.action.problem} Only the client team can fix this. Notify them; the ticket waits until they respond.</p>
                <ActionButton
                  variant={primary ? 'primary' : 'secondary'}
                  icon="send"
                  data-testid="notify-client-team"
                  onClick={() => {
                    dispatch({ type: 'NOTIFY_CLIENT_TEAM', ticketId: ticket.id });
                    announce('Client team notified. The ticket is waiting on the client team.');
                  }}
                >
                  Notify client team
                </ActionButton>
              </Box>
            );
          case 'post_request_comment':
            return (
              <Box key={key} title="F1 · Request comment" testId="action-post-comment">
                <p>
                  Every ticket gets this comment (label for “{REQUEST_LABELS[effectiveType(ticket)]}”):
                </p>
                <blockquote className="quote mono">{a.action.comment}</blockquote>
                <ActionButton
                  variant={primary ? 'primary' : 'secondary'}
                  icon="comment"
                  data-testid="post-request-comment"
                  onClick={() => {
                    dispatch({ type: 'POST_REQUEST_COMMENT', ticketId: ticket.id });
                    announce('Request comment posted.');
                  }}
                >
                  Post request comment
                </ActionButton>
              </Box>
            );
          case 'request_group_add':
            return <GroupAdd key={key} ticket={ticket} scenario={scenario} primary={primary} />;
          case 'close_complete':
            return <CloseComplete key={key} ticket={ticket} scenario={scenario} enabled={a.enabled} reason={a.disabledReason} primary={primary} />;
        }
      })}
    </div>
  );
}
