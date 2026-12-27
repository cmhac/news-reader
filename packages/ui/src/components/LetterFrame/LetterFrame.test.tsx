import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LetterFrame, type LetterFrameProps } from './LetterFrame';

const handlers = () => ({
  onBackToFeed: vi.fn(),
});

const more = (over: Partial<LetterFrameProps['more']> = {}): LetterFrameProps['more'] => ({
  items: [{ label: 'Mark unread', onSelect: vi.fn() }],
  open: false,
  onOpenChange: vi.fn(),
  ...over,
});

const base = (h: ReturnType<typeof handlers>): LetterFrameProps => ({
  ...h,
  more: more(),
  children: <p>Newsletter content</p>,
});

const controls = (container: HTMLElement) =>
  [...container.querySelectorAll('.nr-frame__bar button')].map(
    (b) => b.getAttribute('aria-label') ?? b.textContent,
  );

describe('LetterFrame (spec 033, issue #61; spec 039)', () => {
  it('phone: one bar with back, sender and ⋯, in that order, and no images controls (spec 081)', () => {
    const { container } = render(<LetterFrame {...base(handlers())} sender="Platformer" />);
    expect(container.querySelectorAll('.nr-frame__bar')).toHaveLength(1);
    const bar = container.querySelector('.nr-frame__bar')!;
    expect([...bar.children].map((c) => c.getAttribute('aria-label') ?? c.textContent)).toEqual([
      'Back to feed',
      'Platformer',
      '',
    ]);
    expect(controls(container)).toEqual(['Back to feed', 'More actions']);
    expect(screen.getByText('Platformer')).toHaveClass('nr-frame__sender');
    expect(screen.getByText('Newsletter content')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Remote images hidden' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Images/ })).toBeNull();
  });

  it('phone: says "Newsletter" until the sender is known', () => {
    render(<LetterFrame {...base(handlers())} />);
    expect(screen.getByText('Newsletter')).toHaveClass('nr-frame__sender');
  });

  it('desktop: Feed and ⋯, and no sender in the toolbar (spec 057)', () => {
    const { container } = render(
      <LetterFrame {...base(handlers())} layout="toolbar" sender="Platformer" />,
    );
    expect(controls(container)).toEqual(['Feed', 'More actions']);
    expect(screen.queryByText('Platformer')).toBeNull();
  });

  it('puts notices between the bar and the newsletter', () => {
    const { container } = render(
      <LetterFrame {...base(handlers())} notices={<p role="alert">Not saved</p>} />,
    );
    const notices = container.querySelector('.nr-frame__notices')!;
    expect(notices.previousElementSibling).toHaveClass('nr-frame__bar');
    expect(notices.nextElementSibling).toHaveClass('nr-frame__content');
    expect(notices).toHaveTextContent('Not saved');
  });

  it('has no notices area without notices', () => {
    const { container } = render(<LetterFrame {...base(handlers())} />);
    expect(container.querySelector('.nr-frame__notices')).toBeNull();
  });

  it('has none of the browser furniture', () => {
    const { container } = render(<LetterFrame {...base(handlers())} />);
    for (const name of ['Back in page', 'Forward', 'Refresh', 'Open in browser']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(container.querySelector('.nr-frame__pill')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('has no Mark unread button and no Share icon in the bar (spec 057)', () => {
    render(<LetterFrame {...base(handlers())} />);
    expect(screen.queryByRole('button', { name: 'Mark unread' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  });

  it('opens the ⋯ menu through its owner and shows its entries', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <LetterFrame {...base(handlers())} more={more({ onOpenChange })} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    rerender(<LetterFrame {...base(handlers())} more={more({ onOpenChange, open: true })} />);
    expect(screen.getByRole('menuitem', { name: 'Mark unread' })).toBeInTheDocument();
  });

  it('fires Back to feed once', () => {
    const h = handlers();
    render(<LetterFrame {...base(h)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back to feed' }));
    expect(h.onBackToFeed).toHaveBeenCalledOnce();
  });

  it('fires Feed from the desktop toolbar', () => {
    const h = handlers();
    render(<LetterFrame {...base(h)} layout="toolbar" />);
    fireEvent.click(screen.getByRole('button', { name: 'Feed' }));
    expect(h.onBackToFeed).toHaveBeenCalledOnce();
  });

  it('marks the wide layout as a toolbar and the phone layout as stacked', () => {
    const { container, rerender } = render(<LetterFrame {...base(handlers())} layout="toolbar" />);
    expect(container.querySelector('.nr-frame--toolbar')).not.toBeNull();
    rerender(<LetterFrame {...base(handlers())} />);
    expect(container.querySelector('.nr-frame--toolbar')).toBeNull();
  });

  describe('save bookmark (spec 100)', () => {
    it('sits directly left of ⋯, named Save, not pressed and outlined when not saved', () => {
      const onToggle = vi.fn();
      const { container } = render(
        <LetterFrame {...base(handlers())} sender="Platformer" save={{ saved: false, onToggle }} />,
      );
      expect(controls(container)).toEqual(['Back to feed', 'Save', 'More actions']);
      const button = screen.getByRole('button', { name: 'Save' });
      expect(button).toHaveAttribute('aria-pressed', 'false');
      expect(button.querySelector('[data-icon="bookmark"]')).toHaveAttribute('fill', 'none');
      fireEvent.click(button);
      expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('is pressed and filled when saved, on the desktop toolbar too', () => {
      const { container } = render(
        <LetterFrame
          {...base(handlers())}
          layout="toolbar"
          save={{ saved: true, onToggle: vi.fn() }}
        />,
      );
      expect(controls(container)).toEqual(['Feed', 'Save', 'More actions']);
      const button = screen.getByRole('button', { name: 'Save' });
      expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(button.querySelector('[data-icon="bookmark-filled"]')).toHaveAttribute(
        'fill',
        'currentColor',
      );
    });

    it('is left out without a save prop (public links)', () => {
      render(<LetterFrame {...base(handlers())} />);
      expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    });
  });

  it('names the place the back control returns to (spec 126)', () => {
    const h = handlers();
    const { unmount } = render(<LetterFrame {...base(h)} backLabel="Collections" />);
    fireEvent.click(screen.getByRole('button', { name: 'Back to collections' }));
    expect(h.onBackToFeed).toHaveBeenCalledTimes(1);
    unmount();
    render(<LetterFrame {...base(handlers())} layout="toolbar" backLabel="Collections" />);
    expect(screen.getByRole('button', { name: 'Collections' })).toBeInTheDocument();
  });

  it('shows the find bar (spec 109) right under the top bar and above notices', () => {
    const { container } = render(
      <LetterFrame
        {...base(handlers())}
        find={<div data-testid="find">find</div>}
        notices={<p>notice</p>}
      />,
    );
    const order = [...container.querySelector('.nr-frame')!.children].map(
      (c) => c.getAttribute('data-testid') ?? c.className,
    );
    expect(order).toEqual(['nr-frame__bar', 'find', 'nr-frame__notices', 'nr-frame__content']);
  });
});
