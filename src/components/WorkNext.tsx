import { useNavigate } from 'react-router-dom';
import { nextTicketToWork, workNextLabel } from '../state/metrics';
import { useStore } from '../state/store';
import type { Ticket } from '../rules/types';
import { ActionButton } from './ActionButton';
import { Icon } from './Icon';

/** "Resume REQ-1041" (your ticket in progress) or "Pick up REQ-1042" (the oldest unassigned one). */
export function WorkNextButton({ tickets, testId }: { tickets: Ticket[]; testId: string }) {
  const { dispatch } = useStore();
  const navigate = useNavigate();
  const next = nextTicketToWork(tickets);
  if (!next) return null;
  const resume = next.mode === 'resume';
  return (
    <ActionButton
      variant="primary"
      ignorePause={resume}
      data-testid={testId}
      data-mode={next.mode}
      onClick={() => {
        if (!resume) dispatch({ type: 'PICK_UP', ticketId: next.ticket.id });
        navigate(`/ticket/${next.ticket.id}`);
      }}
    >
      {workNextLabel(next)}
      <Icon name="arrowRight" />
    </ActionButton>
  );
}
