import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { NOW } from '../../../tests/app';
import { demoNewsletterApi } from '../../data/demoApi';
import type { NewsletterApi } from '../../data/sendersApi';
import type { FirstPassProgress } from '../../gmail/firstPass/runFirstPass';
import { dayOf, progressText } from './progressText';
import { StepReview } from './StepReview';

const CONNECTED = {
  email: 'r@example.com',
  connectedAt: 't',
  needsReconnectSince: null,
  syncEnabled: false,
};
const pass = (over: Partial<FirstPassProgress>): FirstPassProgress => ({
  status: 'done',
  checked: 290,
  senders: 21,
  backTo: '2026-11-30T12:00:00Z',
  ...over,
});

const empty = (over: Partial<NewsletterApi> = {}): NewsletterApi => ({
  ...demoNewsletterApi(NOW),
  list: async () => [],
  ...over,
});

const show = (api: NewsletterApi, progress: FirstPassProgress | null) =>
  render(
    <MemoryRouter>
      <StepReview api={api} connection={CONNECTED} progress={progress} />
    </MemoryRouter>,
  );

describe('progressText (research R6)', () => {
  it('words each state', () => {
    expect(dayOf('2026-12-03T12:00:00Z')).toBe('Dec 3');
    expect(progressText(pass({ status: 'running', checked: 0, backTo: null }))).toEqual({
      title: 'Checking your newest mail…',
      detail: null,
    });
    expect(
      progressText(pass({ status: 'running', checked: 1, senders: 1, backTo: null })).detail,
    ).toBe('Checked 1 email · 1 sender so far');
    expect(progressText(pass({}))).toEqual({
      title: 'Checked back to Nov 30',
      detail: '290 emails checked, 21 senders found. Still checking the rest of your last 30 days.',
    });
    expect(progressText(pass({ backTo: null })).title).toBe('Checked your newest mail');
    expect(progressText(pass({ status: 'failed' })).title).toBe('Couldn’t check Gmail');
  });
});

describe('StepReview', () => {
  it('shows a finished pass with a full bar', async () => {
    show(demoNewsletterApi(NOW), pass({}));
    expect(screen.getByText('Checked back to Nov 30')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Gmail check' })).toHaveAttribute('value', '60');
    expect(await screen.findByRole('list', { name: 'Waiting senders' })).toBeInTheDocument();
  });

  it('says when Gmail could not be checked', () => {
    show(empty(), pass({ status: 'failed' }));
    expect(screen.getByText('Couldn’t check Gmail')).toBeInTheDocument();
    expect(screen.getByText(/will appear in Sources/)).toBeInTheDocument();
  });

  it('says senders appear as found while running, and nothing waits when done', async () => {
    const first = show(empty(), pass({ status: 'running', senders: 0 }));
    expect(await screen.findByText('Looking for newsletters…')).toBeInTheDocument();
    first.unmount();
    show(empty(), null);
    expect(await screen.findByText(/^No newsletters to review/)).toBeInTheDocument();
  });

  it('shows loading until the list arrives', () => {
    show(empty({ list: () => new Promise(() => undefined) }), null);
    expect(screen.getByLabelText('Loading senders')).toBeInTheDocument();
  });

  it('reads the list again as the pass finds senders', async () => {
    const api = empty();
    const list = vi.spyOn(api, 'list');
    const view = show(api, pass({ status: 'running', senders: 1 }));
    await screen.findByText('Looking for newsletters…');
    const before = list.mock.calls.length;
    view.rerender(
      <MemoryRouter>
        <StepReview
          api={api}
          connection={CONNECTED}
          progress={pass({ status: 'running', senders: 2 })}
        />
      </MemoryRouter>,
    );
    await vi.waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(before));
  });

  it('leaves out the detail line before the first email is checked', () => {
    show(empty(), pass({ status: 'running', checked: 0, backTo: null }));
    expect(screen.getByText('Checking your newest mail…')).toBeInTheDocument();
    expect(document.querySelector('.nr-setup__progressdetail')).toBeNull();
  });

  it('says when a decision is not saved, with no Undo', async () => {
    const api = demoNewsletterApi(NOW);
    api.decide = () => Promise.reject(new Error('down'));
    show(api, null);
    const approve = (await screen.findAllByRole('button', { name: /^Approve / }))[0] as HTMLElement;
    approve.click();
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    // Spec 131: an error popup stays until it is closed.
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
