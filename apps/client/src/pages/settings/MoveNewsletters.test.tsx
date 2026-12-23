import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { reader } from '../../../tests/app';
import type { Connection } from '../../auth/google';
import { MoveNewsletters } from './MoveNewsletters';

const NAME = 'Move newsletters out of my inbox';
const CONNECTED: Connection = {
  email: 'reader@example.com',
  connectedAt: '2026-12-08T12:00:00Z',
  needsReconnectSince: null,
  syncEnabled: true,
};

const show = (over: Partial<Connection> = {}, r = reader()) => {
  const at = (more: Partial<Connection> = {}) => (
    <MoveNewsletters reader={r} connection={{ ...CONNECTED, ...over, ...more }} />
  );
  const view = render(at());
  return { r, update: (more: Partial<Connection>) => view.rerender(at(more)) };
};
const tap = () => act(async () => void fireEvent.click(screen.getByRole('switch', { name: NAME })));

describe('MoveNewsletters (spec 118)', () => {
  it('is off until chosen, and says what it does', () => {
    show();
    expect(screen.getByRole('switch', { name: NAME })).not.toBeChecked();
    expect(screen.getByText(/including older ones, to your News reader label/)).toBeVisible();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('turns on and says when moving starts, then turns off quietly', async () => {
    const { r, update } = show();
    await tap();
    expect(r.setMoveNewsletters).toHaveBeenCalledWith(true);
    update({ movesNewsletters: true });
    expect(screen.getByRole('switch', { name: NAME })).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('Moving starts within 10 minutes');
    await tap();
    expect(r.setMoveNewsletters).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says so when it could not save, and clears that on the next try', async () => {
    const setMoveNewsletters = vi.fn(async () => true).mockResolvedValueOnce(false);
    show({}, reader({ setMoveNewsletters }));
    await tap();
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    await tap();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores a second tap while saving', async () => {
    const setMoveNewsletters = vi.fn(() => new Promise<boolean>(() => undefined));
    show({}, reader({ setMoveNewsletters }));
    await tap();
    await tap();
    expect(setMoveNewsletters).toHaveBeenCalledTimes(1);
  });

  it('promises no start time while Gmail needs a reconnect', async () => {
    show({ needsReconnectSince: 'x' });
    await tap();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('asks for permission instead when News reader can only read Gmail', () => {
    const turnOnSync = vi.fn();
    show({ syncEnabled: false }, reader({ turnOnSync }));
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByText('News reader needs permission to change your Gmail')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Allow' }));
    expect(turnOnSync).toHaveBeenCalled();
  });

  it('leaves a read-only connection that must reconnect to the Connect Gmail button', () => {
    show({ syncEnabled: false, needsReconnectSince: 'x' });
    expect(screen.queryByText(NAME)).toBeNull();
  });
});
