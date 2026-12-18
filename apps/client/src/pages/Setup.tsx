import { Button } from '@news-reader/ui';
import type { AlertChoices } from '../alerts/alertsApi';
import { useAlertsContext } from '../alerts/useAlerts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Outlet } from '../data/catalogueApi';
import type { OnboardingState, OnboardingStep } from '../data/settingsApi';
import { useFirstPass } from '../gmail/firstPass/useFirstPass';
import { AFTER_SIGN_IN, useApp, type ReadyState } from '../shell/AppContext';
import { answerAsk } from './alerts/AlertsSheet';
import { ASK_START } from './alerts/notes';
import { SetupFrame } from './setup/SetupFrame';
import { StepAlerts } from './setup/StepAlerts';
import { StepGmail } from './setup/StepGmail';
import { StepOutlets, type OutletChoice } from './setup/StepOutlets';
import { StepReview } from './setup/StepReview';
import { StepWelcome } from './setup/StepWelcome';
import './setup/setup.css';

export const SETUP_PATH = '/setup';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Guided setup, option A (spec 062): welcome, outlets, Gmail, the newsletter review, then alerts (spec 102). */
export function Setup() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  return <SetupScreen app={app} />;
}

function SetupScreen({ app }: { app: ReadyState }) {
  const { settings, catalogue, feed, senders, reader } = app;
  const navigate = useNavigate();
  const [step, setStep] = useState<OnboardingStep | null>(null);
  const [choices, setChoices] = useState<OutletChoice[] | null>(null);
  const [outletsFailed, setOutletsFailed] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const existing = useRef(false);
  const progress = useFirstPass(reader.firstPass, senders, reader.connection !== null);
  const alerts = useAlertsContext();
  const [alertChoices, setAlertChoices] = useState<AlertChoices | null>(null);
  useEffect(() => {
    if (alerts?.loaded && alerts.support && !alertChoices) setAlertChoices(ASK_START(alerts));
  }, [alerts, alertChoices]);

  const save = useCallback(
    (state: OnboardingState, next: OnboardingStep | null = null) =>
      settings.saveOnboarding(state, next).catch(() => undefined),
    [settings],
  );

  useEffect(() => {
    settings.onboarding().then(
      (saved) => {
        const start = saved.state === 'in_progress' && saved.step ? saved.step : 1;
        setStep(start);
        void save('in_progress', start);
      },
      () => setStep(1),
    );
  }, [settings, save]);

  useEffect(() => {
    Promise.all([catalogue.outlets(), feed.unreadCounts()]).then(
      ([outlets, counts]) => {
        const byKey = new Map(counts.map((c) => [c.key, c]));
        const list = outlets.map((outlet) => {
          const count = byKey.get(`source:${outlet.id}`);
          return {
            outlet,
            logo: count?.avatar ?? null,
            chosen: count?.hidden === false,
            busy: false,
          };
        });
        existing.current = list.some((c) => c.chosen);
        setChoices(list);
      },
      () => {
        setOutletsFailed(true);
        setChoices([]);
      },
    );
  }, [catalogue, feed]);

  const go = (next: OnboardingStep) => {
    setProblem(null);
    setStep(next);
    void save('in_progress', next);
  };

  const end = async (state: 'finished' | 'skipped') => {
    await save(state);
    navigate('/feed', { replace: true });
  };

  const mark = (id: string, change: Partial<OutletChoice>) =>
    // Only called for a row on screen, so the list has loaded.
    setChoices((list) =>
      (list as OutletChoice[]).map((c) => (c.outlet.id === id ? { ...c, ...change } : c)),
    );

  const choose = async (outlet: Outlet, chosen: boolean) => {
    setProblem(null);
    mark(outlet.id, { chosen, busy: true });
    try {
      await catalogue.setChosen(outlet.id, chosen);
      mark(outlet.id, { busy: false });
    } catch {
      mark(outlet.id, { chosen: !chosen, busy: false });
      setProblem(`${outlet.name} could not be changed. Try again.`);
    }
  };

  const connect = () => {
    // Google brings the reader back to the review step, where the first pass shows.
    sessionStorage.setItem(AFTER_SIGN_IN, SETUP_PATH);
    setStep(4);
    void save('in_progress', 4).then(() => reader.connect());
  };

  // Spec 096: back from Google with another account's Gmail, the reader returns to the Gmail step,
  // which says why and keeps Not now.
  const notOwn = reader.gmailNotOwn ?? null;
  useEffect(() => {
    if (notOwn && step === 4 && reader.connection === null) setStep(3);
  }, [notOwn, step, reader.connection]);

  if (step === null) return <div className="nr-setup" aria-busy="true" />;

  const chosenCount = choices?.filter((c) => c.chosen).length ?? 0;
  const back = step > 1 ? () => go((step - 1) as OnboardingStep) : null;
  const skip = () => void end('skipped');
  let body: React.ReactNode;
  let footer: React.ReactNode;
  if (step === 1) {
    body = <StepWelcome />;
    footer = (
      <Button variant="primary" className="nr-setup__wide" onClick={() => go(2)}>
        Get started
      </Button>
    );
  } else if (step === 2) {
    body = (
      <StepOutlets
        choices={choices}
        existing={existing.current}
        failed={outletsFailed}
        onChoose={(outlet, next) => void choose(outlet, next)}
      />
    );
    footer = (
      <Button variant="primary" className="nr-setup__wide" onClick={() => go(3)}>
        {chosenCount > 0
          ? `Continue with ${plural(chosenCount, 'outlet', 'outlets')}`
          : 'Continue without outlets'}
      </Button>
    );
  } else if (step === 3) {
    body = <StepGmail connection={reader.connection} onConnect={connect} notOwn={notOwn} />;
    footer = reader.connection ? (
      <Button variant="primary" className="nr-setup__wide" onClick={() => go(4)}>
        Continue
      </Button>
    ) : (
      <button type="button" className="nr-linkbutton nr-setup__notnow" onClick={() => go(4)}>
        Not now
      </button>
    );
  } else if (step === 4) {
    body = <StepReview api={senders} connection={reader.connection} progress={progress} />;
    footer = (
      <Button variant="primary" className="nr-setup__wide" onClick={() => go(5)}>
        {progress?.status === 'running' ? 'Continue, keep checking in the background' : 'Continue'}
      </Button>
    );
  } else {
    // Step 5 (spec 102): Finish saves the alert choices as the answer; Skip does not answer.
    body =
      alerts && alertChoices ? (
        <StepAlerts alerts={alerts} choices={alertChoices} onChange={setAlertChoices} />
      ) : (
        <div aria-busy="true" />
      );
    footer = (
      <Button
        variant="primary"
        className="nr-setup__wide"
        onClick={() => {
          const answered =
            alerts && alertChoices ? answerAsk(alerts, alertChoices) : Promise.resolve(null);
          void answered.catch(() => null).then(() => end('finished'));
        }}
      >
        Finish
      </Button>
    );
  }
  const message = problem ?? (step >= 3 && !notOwn ? reader.message : null);
  return (
    <SetupFrame step={step} onBack={back} onSkip={skip} footer={footer}>
      {message ? (
        <p role="status" className="nr-message">
          {message}
        </p>
      ) : null}
      {body}
    </SetupFrame>
  );
}
