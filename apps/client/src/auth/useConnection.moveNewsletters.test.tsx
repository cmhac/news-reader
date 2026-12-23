import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeClient, googleSession } from '../../tests/fakes';
import { useConnection } from './useConnection';

async function connected() {
  const fake = fakeClient();
  fake.setRow({ email: 'a@gmail.com', connected_at: 't', sync_enabled_at: 's' });
  const hook = renderHook(() => useConnection(fake.client));
  await act(async () => fake.emit('INITIAL_SESSION', googleSession()));
  await waitFor(() => expect(hook.result.current.connection).not.toBeNull());
  return { fake, hook };
}

describe('moving newsletters out of the inbox (spec 118)', () => {
  it('shows the choice at once and keeps it when saved', async () => {
    const { fake, hook } = await connected();
    let finish: (value: { error: null }) => void = () => undefined;
    fake.rpc.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    let saved: Promise<boolean> | undefined;
    act(() => void (saved = hook.result.current.setMoveNewsletters(true)));
    expect(hook.result.current.connection?.movesNewsletters).toBe(true);
    await act(async () => finish({ error: null }));
    expect(await saved).toBe(true);
    expect(hook.result.current.connection?.movesNewsletters).toBe(true);
    expect(fake.rpc).toHaveBeenCalledWith('set_move_newsletters', { p_on: true });
  });

  it('goes back to the earlier choice when it could not be saved', async () => {
    const { fake, hook } = await connected();
    fake.rpc.mockResolvedValueOnce({ error: { message: 'no' } });
    await act(async () => expect(await hook.result.current.setMoveNewsletters(true)).toBe(false));
    expect(hook.result.current.connection?.movesNewsletters).toBe(false);
  });
});
