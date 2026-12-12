import { useNavigate } from 'react-router-dom';
import { SCENARIOS } from '../fixtures/scenarios';
import { useStore, usePauseReason, usePicker } from '../state/store';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

export function ScenarioPicker() {
  const picker = usePicker();
  const { state, dispatch } = useStore();
  const pause = usePauseReason();
  const navigate = useNavigate();

  const choose = (scenarioId: string) => {
    if (pause) return;
    const id = `REQ-${state.nextTicketNumber}`;
    dispatch({ type: 'CREATE_TICKET', scenarioId });
    picker.close();
    navigate(`/ticket/${id}`);
  };

  return (
    <Dialog open={picker.isOpen} title="Start guided demo" onClose={picker.close} wide returnFocusTo={picker.trigger} testId="scenario-picker">
      <p>
        Pick a scenario and I’ll open a fresh fictional ticket with a guide beside it. You make every decision; the guide tells you what the
        scenario expects, and the app follows whatever you choose.
      </p>
      {pause && (
        <p className="disabled-reason" role="status">
          <Icon name="lock" />
          {pause}
        </p>
      )}
      <ul className="scenario-grid">
        {SCENARIOS.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className="scenario-card"
              data-testid={`scenario-${s.id}`}
              aria-disabled={pause ? true : undefined}
              onClick={() => choose(s.id)}
              data-autofocus={s.number === 1 ? true : undefined}
            >
              <span className="t">
                {s.number}. {s.title}
              </span>
              <span>{s.description}</span>
              <span className="p">Path: {s.path}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
