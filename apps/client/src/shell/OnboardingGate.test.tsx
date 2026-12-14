import { screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { reader, renderAt, where } from '../../tests/app';
import { demoSettingsApi } from '../data/demoCatalogue';
import type { OnboardingState } from '../data/settingsApi';
import { OnboardingGate, resetOnboardingGate } from './OnboardingGate';

const routes = (
  <>
    <Route
      path="/feed"
      element={
        <OnboardingGate>
          <p>Feed</p>
        </OnboardingGate>
      }
    />
    <Route path="/setup" element={<p>Setup</p>} />
  </>
);

const at = (state: OnboardingState, over: Partial<Parameters<typeof renderAt>[0]> = {}) =>
  renderAt({
    path: '/feed',
    routes,
    settings: demoSettingsApi(false, { state, step: null }),
    ...over,
  });

afterEach(() => resetOnboardingGate());

describe('OnboardingGate (spec 062)', () => {
  it.each(['not_started', 'in_progress'] as const)(
    'sends a reader whose setup is %s to setup',
    async (state) => {
      at(state);
      await waitFor(() => expect(where()).toBe('/setup'));
    },
  );

  it.each(['finished', 'skipped'] as const)('lets a reader who %s setup through', async (state) => {
    at(state);
    expect(await screen.findByText('Feed')).toBeInTheDocument();
  });

  it('asks only once per app start', async () => {
    const first = at('not_started');
    await waitFor(() => expect(where()).toBe('/setup'));
    first.unmount();
    at('not_started');
    expect(screen.getByText('Feed')).toBeInTheDocument();
  });

  it('lets the reader through when the state cannot be read', async () => {
    const settings = demoSettingsApi();
    settings.onboarding = () => Promise.reject(new Error('down'));
    at('finished', { settings });
    expect(await screen.findByText('Feed')).toBeInTheDocument();
  });

  it('does nothing without a signed-in reader or after leaving', async () => {
    at('not_started', { reader: reader({ signedInAs: null }) });
    expect(screen.getByText('Feed')).toBeInTheDocument();
  });

  it('ignores an answer that comes after the screen closed', async () => {
    const settings = demoSettingsApi();
    let answer: (v: { state: OnboardingState; step: null }) => void = () => undefined;
    let fail: (e: Error) => void = () => undefined;
    settings.onboarding = () =>
      new Promise((resolve, reject) => {
        answer = resolve;
        fail = reject;
      });
    const view = at('finished', { settings });
    view.unmount();
    answer({ state: 'not_started', step: null });
    fail(new Error('late'));
    await Promise.resolve();
    expect(where()).toBeUndefined();
  });
});
