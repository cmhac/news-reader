import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reader } from '../../tests/app';
import { SYNC_OFF, SYNC_ON } from '../auth/useConnection';
import { SyncNotice } from './SyncNotice';
import {
  canOfferSync,
  DISMISS_KEY,
  dismissOffer,
  offerDismissed,
  showFeedNotice,
} from './syncOffer';

const READ_ONLY = {
  email: 'reader@example.com',
  connectedAt: '2026-12-08T12:00:00Z',
  needsReconnectSince: null,
};

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('when the offer shows (contracts/ui-states.md)', () => {
  it.each([
    [null, false, false],
    [{ ...READ_ONLY, needsReconnectSince: 'x' }, false, false],
    [READ_ONLY, false, true],
    [READ_ONLY, true, false],
    [{ ...READ_ONLY, syncEnabled: true }, false, false],
  ])('connection %o, dismissed %s -> notice %s', (connection, dismissed, shown) => {
    expect(showFeedNotice(connection, dismissed)).toBe(shown);
  });

  it('offers in Settings even after Not now', () => {
    expect(canOfferSync(READ_ONLY)).toBe(true);
    expect(canOfferSync(null)).toBe(false);
  });

  it('remembers Not now on this device, and copes without storage', () => {
    expect(offerDismissed()).toBe(false);
    dismissOffer();
    expect(window.localStorage.getItem(DISMISS_KEY)).toBe('1');
    expect(offerDismissed()).toBe(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('off');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('off');
    });
    expect(offerDismissed()).toBe(false);
    expect(() => dismissOffer()).not.toThrow();
  });
});

describe('SyncNotice', () => {
  it('offers one button straight to Google', () => {
    const r = reader({ connection: READ_ONLY, turnOnSync: vi.fn() });
    render(<SyncNotice reader={r} />);
    const notice = screen.getByRole('complementary', { name: 'Keep Gmail in sync' });
    expect(notice).toHaveTextContent('Label your newsletters “News reader” in Gmail');
    expect(notice).not.toHaveTextContent(/in step/);
    // Spec 090: marked read in Gmail on arrival; they stay unread in the app until read here.
    expect(notice).toHaveTextContent('mark them read there as they arrive');
    expect(notice).toHaveTextContent('They stay unread here until you read them');
    expect(notice).not.toHaveTextContent(/both places/);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(r.turnOnSync).toHaveBeenCalledOnce();
  });

  it('Not now hides it for good on this device', () => {
    const r = reader({ connection: READ_ONLY, turnOnSync: vi.fn() });
    const { unmount } = render(<SyncNotice reader={r} />);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('complementary')).toBeNull();
    unmount();
    render(<SyncNotice reader={r} />);
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('shows nothing without a way to turn sync on, or once it is on', () => {
    const { container, rerender } = render(
      <SyncNotice reader={reader({ connection: READ_ONLY })} />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(
      <SyncNotice
        reader={reader({ connection: { ...READ_ONLY, syncEnabled: true }, turnOnSync: vi.fn() })}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('says how the trip to Google ended', () => {
    const { rerender } = render(<SyncNotice reader={reader({ syncOutcome: 'on' })} />);
    expect(screen.getByRole('status')).toHaveTextContent(SYNC_ON);
    rerender(<SyncNotice reader={reader({ syncOutcome: 'off', connection: READ_ONLY })} />);
    expect(screen.getByRole('alert')).toHaveTextContent(SYNC_OFF);
  });
});
