import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { reader } from '../../tests/app';
import { WaitingContext } from '../senders/useWaitingCount';
import { SettingsGmail } from './SettingsGmail';

const CONNECTED = {
  email: 'reader@example.com',
  connectedAt: '2026-12-08T12:00:00Z',
  needsReconnectSince: null,
};

const show = (count: number, r = reader({ connection: CONNECTED })) =>
  render(
    <WaitingContext.Provider value={{ count, set: () => undefined }}>
      <MemoryRouter>
        <SettingsGmail reader={r} />
      </MemoryRouter>
    </WaitingContext.Provider>,
  );

describe('SettingsGmail', () => {
  it('keeps the senders row out of Settings (it lives in Sources)', () => {
    show(92);
    expect(screen.queryByRole('link', { name: /Newsletter senders/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Disconnect Gmail' })).toBeVisible();
  });

  it('asks before disconnecting, even outside a screen', () => {
    const r = reader({ connection: CONNECTED });
    show(0, r);
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect Gmail' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Disconnect Gmail?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Disconnect' }));
    expect(r.disconnect).toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('offers to keep Gmail in step while the grant is read-only (spec 040)', () => {
    const r = reader({ connection: CONNECTED, turnOnSync: vi.fn() });
    show(0, r);
    expect(screen.getByText('Keep Gmail in step: off')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(r.turnOnSync).toHaveBeenCalledOnce();
  });

  it('says Gmail is in step once it is on, with no button', () => {
    show(0, reader({ connection: { ...CONNECTED, syncEnabled: true }, turnOnSync: vi.fn() }));
    expect(screen.getByText('Keep Gmail in step: on')).toBeVisible();
    expect(screen.getByText(/never deletes, moves or archives mail/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Turn on' })).toBeNull();
  });

  it('leaves the offer out while Google needs a reconnect', () => {
    show(
      0,
      reader({ connection: { ...CONNECTED, needsReconnectSince: 'x' }, turnOnSync: vi.fn() }),
    );
    expect(screen.queryByText(/Keep Gmail in step/)).toBeNull();
  });
});
