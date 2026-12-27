import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EreaderSwitch, SWITCH_BAR_MS, SWITCH_TEXT } from './EreaderSwitch';

const display = (over: Partial<{ settled: boolean; switched: boolean }> = {}) => ({
  settled: over.settled ?? true,
  switchToEreader: vi.fn(() => over.switched ?? true),
  undoEreader: vi.fn(),
});
const flush = () => act(async () => undefined);

afterEach(() => vi.useRealTimers());

describe('EreaderSwitch', () => {
  it('waits until the mode is settled', async () => {
    const d = display({ settled: false });
    const detect = vi.fn(async () => true);
    const { rerender } = render(<EreaderSwitch display={d} detect={detect} />);
    await flush();
    expect(detect).not.toHaveBeenCalled();
    rerender(<EreaderSwitch display={{ ...d, settled: true }} detect={detect} />);
    await flush();
    expect(d.switchToEreader).toHaveBeenCalledOnce();
    expect(screen.getByText(SWITCH_TEXT)).toBeTruthy();
  });

  it('Undo brings the mode back and hides the bar', async () => {
    const d = display();
    render(<EreaderSwitch display={d} detect={async () => true} />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(d.undoEreader).toHaveBeenCalledOnce();
    expect(screen.queryByText(SWITCH_TEXT)).toBeNull();
  });

  it('Close hides the bar and keeps E-reader on (spec 131)', async () => {
    const d = display();
    render(<EreaderSwitch display={d} detect={async () => true} />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText(SWITCH_TEXT)).toBeNull();
    expect(d.undoEreader).not.toHaveBeenCalled();
  });

  it('hides the bar after a few seconds', async () => {
    vi.useFakeTimers();
    render(<EreaderSwitch display={display()} detect={async () => true} />);
    await flush();
    expect(screen.getByText(SWITCH_TEXT)).toBeTruthy();
    act(() => vi.advanceTimersByTime(SWITCH_BAR_MS));
    expect(screen.queryByText(SWITCH_TEXT)).toBeNull();
  });

  it('changes nothing on a device that is not an e-reader, or that switched before', async () => {
    const phone = display();
    render(<EreaderSwitch display={phone} detect={async () => false} />);
    await flush();
    expect(phone.switchToEreader).not.toHaveBeenCalled();
    const before = display({ switched: false });
    render(<EreaderSwitch display={before} detect={async () => true} />);
    await flush();
    expect(screen.queryByText(SWITCH_TEXT)).toBeNull();
  });

  it('ignores an answer that arrives after leaving the feed', async () => {
    let answer: (yes: boolean) => void = () => undefined;
    const d = display();
    const { unmount } = render(
      <EreaderSwitch display={d} detect={() => new Promise((r) => (answer = r))} />,
    );
    unmount();
    await act(async () => answer(true));
    expect(d.switchToEreader).not.toHaveBeenCalled();
  });
});
