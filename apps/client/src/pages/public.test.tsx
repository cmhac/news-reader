import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeClient, googleSession, type FakeClient } from '../../tests/fakes';
import { App } from '../App';
import { demoServices, type Backend } from '../data/backend';
import { EXAMPLE_ITEMS, ignore } from './ExampleFeed';

// The public pages of spec 026, through the whole app.
let fake: FakeClient;

beforeEach(() => {
  window.sessionStorage.clear();
  fake = fakeClient();
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
  );
});

const start = (path: string, backend?: Backend) => {
  window.history.replaceState({}, '', path);
  return render(
    <App backend={backend ?? { kind: 'supabase', client: fake.client, ...demoServices() }} />,
  );
};
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));
const signal = async (session: ReturnType<typeof googleSession> | null) => {
  await act(async () => fake.emit('INITIAL_SESSION', session));
  await settle();
};

describe('landing page (US1)', () => {
  it('shows the name, promise, explanation, sign-in block, example and points', async () => {
    start('/');
    await signal(null);
    expect(screen.getByRole('link', { name: 'News reader' })).toHaveAttribute('href', '/');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Your news outlets and newsletters in one feed',
      }),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/newest first|ranking|algorithm/i);
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    const points = screen.getByRole('region', { name: 'How it works' });
    expect(
      within(points)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['News from the source', 'Newsletters from your Gmail', 'Read at the publisher']);
    expect(points).toHaveTextContent(/official Bluesky accounts/);
    expect(points).toHaveTextContent('Connect Gmail and approve the senders you want.');
    expect(points).not.toHaveTextContent(/read-only/);
    for (const link of screen.getAllByRole('link', { name: 'Privacy policy' })) {
      expect(link).toHaveAttribute('href', '/privacy');
    }
    expect(screen.getByRole('contentinfo')).toHaveTextContent('News reader');
  });

  it('draws an inert example feed from fictional outlets, labelled as an example', async () => {
    start('/');
    await signal(null);
    const example = screen.getByRole('figure', { name: /Sample items/ });
    expect(example).toHaveTextContent('not real stories');
    // No unread count: two of the three sample items are news (spec 059).
    expect(screen.getByText(/^Sample items/)).not.toHaveTextContent(/\d+ unread/);
    expect(example.querySelector('[inert]')).not.toBeNull();
    const sources = new Set(EXAMPLE_ITEMS.map((i) => i.source));
    expect([...sources]).toEqual(['The Example Gazette', 'The Sample Letter', 'Sampletown Herald']);
    expect(EXAMPLE_ITEMS.some((i) => i.read)).toBe(true);
    expect(EXAMPLE_ITEMS.some((i) => !i.read)).toBe(true);
    expect(EXAMPLE_ITEMS.every((i) => !i.image?.src)).toBe(true);
    expect(ignore()).toBeUndefined();
  });

  it('shows the configuration error in place of the sign-in block, and keeps the page', () => {
    start('/', { kind: 'error', message: 'Missing configuration: VITE_SUPABASE_URL' });
    expect(screen.getByRole('alert')).toHaveTextContent('News reader isn’t set up');
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('in one feed');
  });

  it('stays on the landing page in the sample app, so it can be checked', () => {
    start('/', { kind: 'demo', ...demoServices() });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('in one feed');
  });
});

describe('signed-in readers skip the front door (US3)', () => {
  it('shows only the ground while the session is checked', () => {
    const { container } = start('/');
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('sends a signed-in reader from / to the feed', async () => {
    start('/');
    await signal(googleSession());
    expect(window.location.pathname).toBe('/feed');
  });
});

describe('sign-in page (US2)', () => {
  it('is a focused page with a way back to the front page and the policy', async () => {
    start('/sign-in');
    await signal(null);
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'About News reader' })).toHaveAttribute('href', '/');
    expect(screen.getAllByRole('link', { name: 'Privacy policy' })[0]).toHaveAttribute(
      'href',
      '/privacy',
    );
  });

  it('sends a link, sends again, and goes back to an empty form', async () => {
    start('/sign-in');
    await signal(null);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('a@b.co'));
    fireEvent.click(screen.getByRole('button', { name: 'Send again' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('New email sent. Use its link or code.'),
    );
    expect(fake.auth.signInWithOtp).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Use a different email' }));
    expect(screen.getByLabelText('Email address')).toHaveValue('');
    expect(screen.getByLabelText('Email address')).toHaveFocus();
  });

  it('shows the configuration error when the app is not set up', () => {
    start('/sign-in', { kind: 'error', message: 'Missing configuration: X' });
    expect(screen.getByRole('alert')).toHaveTextContent('Missing configuration: X');
  });
});

describe('privacy policy: newsletter model and Gmail search (spec 095 FR-021)', () => {
  it('says the app’s own model picks senders and the Gmail search keeps nothing', async () => {
    start('/privacy', { kind: 'demo', ...demoServices() });
    const part = (await screen.findByRole('heading', { name: 'How the app picks newsletters' }))
      .parentElement as HTMLElement;
    expect(part).toHaveTextContent('its own model, which runs on its own servers');
    expect(part).toHaveTextContent('Nothing is kept about senders it does not suggest.');
    expect(part).toHaveTextContent('Nothing is kept about the senders you do not add.');
  });
});

describe('privacy policy: topics and stories (spec 113)', () => {
  it('says the model runs on our servers and credits IPTC Media Topics', async () => {
    start('/privacy', { kind: 'demo', ...demoServices() });
    expect(await screen.findByRole('heading', { name: 'Topics and stories' })).toBeInTheDocument();
    expect(
      screen.getByText(/No outside AI service sees your mail\. The topics/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'IPTC Media Topics' })).toHaveAttribute(
      'href',
      'https://iptc.org/standards/media-topics/',
    );
    expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by/4.0/',
    );
  });
});

describe('privacy policy (US4)', () => {
  it('keeps every section, names Settings for disconnecting and links back', () => {
    start('/privacy', { kind: 'demo', ...demoServices() });
    const text = document.body.textContent ?? '';
    // Spec 115: the permission is broader than reading, and the page says what is done with it.
    expect(text).not.toMatch(/read-only access/);
    expect(text).toMatch(/permission to read and\s+change your mail/);
    expect(text).toMatch(
      /also covers sending\s+email, but News reader never sends or\s+deletes anything/,
    );
    // Spec 118: moving is the reader's choice, named as the Settings row names it.
    expect(text).toMatch(
      /If you turn on Move newsletters out of my inbox in Settings, it\s+also takes newsletters from senders you approved out of your inbox/,
    );
    expect(text).toMatch(/adds a “News reader” label/);
    expect(text).toMatch(/deleted at once, except any\s+you saved/);
    expect(text).toMatch(/your newsletters \(including saved ones\)/);
    expect(text).toMatch(/never looks at mail in Gmail’s Spam folder/);
    expect(text).toMatch(/Only\s+newsletters from senders you approve are stored/);
    expect(text).toMatch(/up to five of its newest emails/);
    expect(text).toMatch(/deleted as soon as you approve or reject the sender/);
    expect(text).toMatch(
      /Pictures in newsletters from senders you approve load when you open them/,
    );
    expect(text).toMatch(
      /Tiny tracking pictures and pictures loaded by a newsletter’s style rules\s+are\s+always blocked/,
    );
    expect(text).toMatch(/visitors see its pictures hidden until they choose to load them/);
    expect(text).not.toMatch(/stay hidden until you allow them/);
    expect(text).toMatch(/Choose Disconnect Gmail in Settings/);
    expect(text).not.toMatch(/sign-in page/);
    expect(text).toMatch(/deletes\s+the\s+stored\s+credential/);
    expect(text).toMatch(/unverified app/);
    expect(text).toMatch(
      /scrambled\s+form\s+of\s+their\s+Bluesky\s+account\s+ID\s+for\s+up\s+to\s+7\s+days/,
    );
    expect(text).toMatch(/contains\s+the\s+public\s+account\s+ID\s+of\s+one\s+person/);
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← News reader' })).toHaveAttribute('href', '/');
  });

  it('never redirects a signed-in reader', async () => {
    start('/privacy');
    await signal(googleSession());
    expect(window.location.pathname).toBe('/privacy');
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeInTheDocument();
  });
});
