import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ImagesButton, type ImagesButtonProps, type ImagesState } from './ImagesButton';

/** Keeps the open state like Letter does. */
function Harness(props: Omit<ImagesButtonProps, 'open' | 'onOpenChange'> & { start?: boolean }) {
  const [open, setOpen] = useState(props.start ?? false);
  return (
    <div className="nr-frame__bar">
      <ImagesButton {...props} open={open} onOpenChange={setOpen} />
      <button type="button">Elsewhere</button>
    </div>
  );
}

const button = () => screen.getByRole('button', { name: /^Images/ });

// data-model.md, "Images state of an open newsletter": one row per state.
const ROWS: [ImagesState, string, string, string[], boolean][] = [
  ['notice', 'Images hidden', 'Remote images and trackers are hidden.', [], true],
  [
    'prompting',
    'Images hidden',
    'Remote images and trackers are hidden until you load them.',
    ['Load images', 'Always for this sender'],
    true,
  ],
  [
    'loaded',
    'Images loaded for this newsletter',
    'Images loaded for this newsletter.',
    ['Always for this sender'],
    false,
  ],
  [
    'always',
    'Images always load from Platformer',
    'Images always load from Platformer.',
    ['Stop loading images from Platformer'],
    false,
  ],
];

const all = { onLoadImages: vi.fn(), onAlwaysForSender: vi.fn(), onStop: vi.fn() };

describe('ImagesButton (spec 039)', () => {
  it.each(ROWS)('%s: icon, dot, name, menu text and actions', (state, name, text, actions, dot) => {
    const { container } = render(<Harness state={state} sender="Platformer" {...all} />);
    const b = screen.getByRole('button', { name });
    expect(b).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('.nr-images__dot') !== null).toBe(dot);
    expect(b.querySelector('[data-icon]')?.getAttribute('data-icon')).toBe(
      dot ? 'image-off' : 'image',
    );
    expect(screen.queryByText(text)).toBeNull();
    fireEvent.click(b);
    expect(b).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('group', { name: 'Images' });
    expect(b).toHaveAttribute('aria-controls', menu.id);
    expect(menu).toHaveTextContent(text);
    const names = [...menu.querySelectorAll('button')].map(
      (x) => x.getAttribute('aria-label') ?? x.textContent,
    );
    expect(names).toEqual(actions);
  });

  it('renders nothing when there are no remote images', () => {
    const { container } = render(<Harness state="hidden" />);
    expect(container.querySelector('.nr-images')).toBeNull();
  });

  it('shows only the actions it is given', () => {
    render(<Harness state="prompting" onLoadImages={vi.fn()} start />);
    expect(screen.getByRole('button', { name: 'Load images' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Always for this sender' })).toBeNull();
  });

  it('runs a choice once and closes', () => {
    const onLoadImages = vi.fn();
    const onAlwaysForSender = vi.fn();
    const onStop = vi.fn();
    const { rerender } = render(
      <Harness
        state="prompting"
        onLoadImages={onLoadImages}
        onAlwaysForSender={onAlwaysForSender}
      />,
    );
    fireEvent.click(button());
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    expect(onLoadImages).toHaveBeenCalledOnce();
    expect(screen.queryByRole('group')).toBeNull();
    fireEvent.click(button());
    fireEvent.click(screen.getByRole('button', { name: 'Always for this sender' }));
    expect(onAlwaysForSender).toHaveBeenCalledOnce();
    rerender(<Harness state="always" sender="Platformer" onStop={onStop} />);
    fireEvent.click(button());
    fireEvent.click(screen.getByRole('button', { name: 'Stop loading images from Platformer' }));
    expect(onStop).toHaveBeenCalledOnce();
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('toggles closed from its own button', () => {
    render(<Harness state="notice" />);
    fireEvent.click(button());
    fireEvent.click(button());
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('closes on Escape and gives focus back to the button', () => {
    render(<Harness state="prompting" onLoadImages={vi.fn()} />);
    button().focus();
    fireEvent.click(button());
    screen.getByRole('button', { name: 'Load images' }).focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group')).toBeNull();
    expect(button()).toHaveFocus();
  });

  it('ignores other keys', () => {
    render(<Harness state="notice" start />);
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(screen.getByRole('group')).toBeInTheDocument();
  });

  it('closes on a press outside, but not on a press inside', () => {
    render(<Harness state="prompting" onLoadImages={vi.fn()} start />);
    fireEvent.pointerDown(screen.getByRole('group'));
    expect(screen.getByRole('group')).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('closes when the window loses focus (a tap into the newsletter)', () => {
    render(<Harness state="notice" start />);
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('moves focus into the menu when opened from elsewhere', () => {
    render(<Harness state="prompting" onLoadImages={vi.fn()} start />);
    expect(screen.getByRole('button', { name: 'Load images' })).toHaveFocus();
  });

  it('focuses the menu itself when it has no actions', () => {
    render(<Harness state="notice" start />);
    expect(screen.getByRole('group')).toHaveFocus();
  });

  it('says "this sender" when the name is unknown', () => {
    render(<Harness state="always" start />);
    expect(screen.getByRole('group')).toHaveTextContent('Images always load from this sender.');
  });
});
