import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Sender } from '../data/sendersApi';
import { useSenderSettings } from './SenderSettings';

const sender = (over: Partial<Sender> = {}): Sender => ({
  id: 's1',
  address: 'cooking@nytimes.example.test',
  display_name: 'NYT Cooking',
  detected_as: 'other',
  status: 'approved',
  first_seen_at: '2026-12-01T00:00:00Z',
  decided_at: '2026-12-02T00:00:00Z',
  always_load_remote_images: true,
  ...over,
});

function Row({ s, save }: { s: Sender; save: (id: string, on: boolean) => void }) {
  const { caret, panel } = useSenderSettings(s, save);
  return (
    <li>
      {caret}
      {panel}
    </li>
  );
}

describe('useSenderSettings', () => {
  it('starts closed with no switch, and opens to show the setting with its value', () => {
    render(
      <ul>
        <Row s={sender()} save={vi.fn()} />
      </ul>,
    );
    const caret = screen.getByRole('button', { name: 'Settings for NYT Cooking' });
    expect(caret).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText('Always load images')).toBeNull();
    fireEvent.click(caret);
    expect(caret).toHaveAttribute('aria-expanded', 'true');
    const group = screen.getByRole('group', { name: 'NYT Cooking' });
    expect(group.id).toBe(caret.getAttribute('aria-controls'));
    expect(screen.getByRole('switch', { name: 'Always load images' })).toBeChecked();
    fireEvent.click(caret);
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('saves a flip the same way as before', () => {
    const save = vi.fn();
    render(
      <ul>
        <Row s={sender({ always_load_remote_images: false })} save={save} />
      </ul>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Settings for NYT Cooking' }));
    const toggle = screen.getByRole('switch', { name: 'Always load images' });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(save).toHaveBeenCalledWith('s1', true);
  });

  it('opens each sender on its own', () => {
    render(
      <ul>
        <Row s={sender()} save={vi.fn()} />
        <Row s={sender({ id: 's2', display_name: 'Heatmap News' })} save={vi.fn()} />
      </ul>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Settings for Heatmap News' }));
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    expect(screen.getByRole('group', { name: 'Heatmap News' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Settings for NYT Cooking' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
