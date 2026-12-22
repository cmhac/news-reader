import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { NOW, renderAt } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { DEMO_SHARED_TOKEN, demoShareApi, type ShareApi } from '../data/shareApi';
import { startTextSize } from '../settings/useTextSize';
import { AppStateProvider } from '../shell/AppContext';
import { render } from '@testing-library/react';
import { MemoryRouter, Routes } from 'react-router-dom';
import {
  SHARED_FAILED,
  SHARED_FOOTER,
  SHARED_GONE,
  SHARED_GONE_BODY,
  SHARED_IMAGES,
  SharedLetter,
} from './SharedLetter';

const routes = <Route path="/shared/:token" element={<SharedLetter />} />;
const open = (token: string, shares: ShareApi = demoShareApi(demoFeedApi(NOW))) =>
  renderAt({ path: `/shared/${token}`, routes, shares });

describe('SharedLetter (spec 057)', () => {
  it('shows the email as sent, whatever this device\u2019s app size (spec 114)', async () => {
    localStorage.setItem('nr.textSize', 'xlarge');
    startTextSize();
    open(DEMO_SHARED_TOKEN);
    const frame = await screen.findByTitle(/^Newsletter:/);
    expect(frame.getAttribute('srcdoc')).toContain('font:15px/1.55');
    localStorage.clear();
    startTextSize();
  });

  it('shows the sender, long date, subject as the h1, and the newsletter in a sandboxed frame', async () => {
    open(DEMO_SHARED_TOKEN);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sample newsletter subject line' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Platformer')).toHaveClass('nr-shared__sender');
    expect(screen.getByText(/^December \d+, 2026$/)).toHaveAttribute('dateTime');
    const frame = screen.getByTitle('Newsletter: Sample newsletter subject line');
    expect(frame).toHaveAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
    expect(frame).toHaveAttribute('referrerPolicy', 'no-referrer');
    expect(frame.getAttribute('srcdoc')).not.toContain('<script');
    expect(frame.getAttribute('srcdoc')).not.toContain('open.gif');
    const home = screen.getAllByRole('link', { name: 'News reader' });
    expect(home.map((a) => a.getAttribute('href'))).toEqual(['/', '/']);
    expect(screen.getByText('Shared newsletter')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(SHARED_FOOTER.replace('.', '\\.')))).toBeInTheDocument();
    // No app navigation, no reader details.
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByText(/reader@example.com/)).toBeNull();
  });

  it('hides remote images until Load images, for this visit only', async () => {
    const first = open(DEMO_SHARED_TOKEN);
    const frame = await screen.findByTitle(/^Newsletter:/);
    expect(frame.getAttribute('srcdoc')).not.toContain('newsletter-hero.svg"');
    const banner = screen.getByRole('region', { name: 'Remote images hidden' });
    expect(banner).toHaveTextContent(SHARED_IMAGES);
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    await waitFor(() =>
      expect(screen.getByTitle(/^Newsletter:/).getAttribute('srcdoc')).toContain(
        'newsletter-hero.svg',
      ),
    );
    expect(screen.queryByRole('region', { name: 'Remote images hidden' })).toBeNull();
    first.unmount();
    open(DEMO_SHARED_TOKEN);
    expect(await screen.findByRole('region', { name: 'Remote images hidden' })).toBeInTheDocument();
  });

  it('says the same thing for a link that was turned off or never existed', async () => {
    const shares = demoShareApi(demoFeedApi(NOW));
    await shares.remove('demo-letter-1');
    const off = open(DEMO_SHARED_TOKEN, shares);
    expect(await screen.findByRole('heading', { level: 1, name: SHARED_GONE })).toBeInTheDocument();
    expect(screen.getByText(SHARED_GONE_BODY)).toBeInTheDocument();
    const offText = off.container.querySelector('main')?.textContent;
    off.unmount();
    const never = open('ab'.repeat(32));
    await screen.findByRole('heading', { level: 1, name: SHARED_GONE });
    expect(never.container.querySelector('main')?.textContent).toBe(offText);
  });

  it('shows a skeleton while loading, then offers Try again after a failure', async () => {
    let fail: (e: Error) => void = () => undefined;
    const shares: ShareApi = {
      link: vi.fn(),
      create: vi.fn(),
      remove: vi.fn(),
      shared: vi
        .fn()
        .mockImplementationOnce(() => new Promise((_, no) => (fail = no)))
        .mockImplementationOnce(() => demoShareApi(demoFeedApi(NOW)).shared(DEMO_SHARED_TOKEN)),
    };
    const view = open(DEMO_SHARED_TOKEN, shares);
    expect(view.container.querySelector('[aria-busy="true"]')).not.toBeNull();
    fail(new Error('offline'));
    expect(
      await screen.findByRole('heading', { level: 1, name: SHARED_FAILED }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sample newsletter subject line' }),
    ).toBeInTheDocument();
  });

  it('asks search engines and referrers not to keep the address while it shows', async () => {
    const view = open(DEMO_SHARED_TOKEN);
    await screen.findByTitle(/^Newsletter:/);
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex,noarchive',
    );
    expect(document.head.querySelector('meta[name="referrer"]')).toHaveAttribute(
      'content',
      'no-referrer',
    );
    view.unmount();
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('shows a newsletter without a date', async () => {
    const shares = demoShareApi(demoFeedApi(NOW));
    vi.spyOn(shares, 'shared').mockResolvedValue({
      senderName: 'S',
      subject: 'Sub',
      sentAt: null,
      html: '<p>x</p>',
    });
    open(DEMO_SHARED_TOKEN, shares);
    expect(await screen.findByRole('heading', { level: 1, name: 'Sub' })).toBeInTheDocument();
    expect(document.querySelector('time')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Remote images hidden' })).toBeNull();
  });

  it('fails plainly when the app has no backend', async () => {
    render(
      <AppStateProvider value={{ kind: 'error', message: 'x' }}>
        <MemoryRouter initialEntries={[`/shared/${DEMO_SHARED_TOKEN}`]}>
          <Routes>{routes}</Routes>
        </MemoryRouter>
      </AppStateProvider>,
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: SHARED_FAILED }),
    ).toBeInTheDocument();
  });
});
