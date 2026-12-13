import { useNavigate } from 'react-router-dom';
import { SCENARIOS, SCENARIO_GROUPS, START_HERE } from '../fixtures/scenarios';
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
        scenario expects, and the app follows whatever you choose. New here? Start with scenario {START_HERE}.
      </p>
      {pause && (
        <p className="disabled-reason" role="status">
          <Icon name="lock" />
          {pause}
        </p>
      )}
      {SCENARIO_GROUPS.map((g) => (
        <section key={g.id} className="scenario-group" aria-labelledby={`sg-${g.id}`} data-testid={`scenario-group-${g.id}`}>
          <h3 id={`sg-${g.id}`}>{g.title}</h3>
          <p className="small muted">{g.description}</p>
          <ul className="scenario-grid">
            {g.numbers.map((n) => {
              const s = SCENARIOS.find((x) => x.number === n)!;
              const start = n === START_HERE;
              return (
                <li key={s.id} className={`scenario-card ${start ? 'is-start' : ''}`}>
                  <button
                    type="button"
                    className="scenario-pick"
                    data-testid={`scenario-${s.id}`}
                    aria-disabled={pause ? true : undefined}
                    aria-describedby={`sd-${s.id}`}
                    onClick={() => choose(s.id)}
                    data-autofocus={start ? true : undefined}
                  >
                    <span className="t">
                      {s.number}. {s.title}
                    </span>
                    {start && (
                      <span className="start-here" data-testid="start-here">
                        <Icon name="arrowRight" />
                        Start here
                      </span>
                    )}
                  </button>
                  <span id={`sd-${s.id}`} className="d">
                    {s.description}
                  </span>
                  <details className="scenario-path">
                    <summary>
                      Show path<span className="visually-hidden"> for scenario {s.number}</span>
                    </summary>
                    <p className="p">{s.path}</p>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Dialog>
  );
}
