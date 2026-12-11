import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LetterFrame, type LetterFrameProps } from './LetterFrame';

const handlers = () => ({
  onBackToFeed: vi.fn(),
  onMarkUnread: vi.fn(),
  onShare: vi.fn(),
});

const base = (h: ReturnType<typeof handlers>): LetterFrameProps => ({
  read: true,
  ...h,
  children: <p>Newsletter content</p>,
});

const controls = (container: HTMLElement) =>
  [...container.querySelectorAll('.nr-frame__bar button')].map(
    (b) => b.getAttribute('aria-label') ?? b.textContent,
  );

const images = (over: Partial<LetterFrameProps['images']> = {}) => ({
  state: 'prompting' as const,
  open: false,
  onOpenChange: vi.fn(),
  onLoadImages: vi.fn(),
  ...over,
});

describe('LetterFrame (spec 033, issue #61; spec 039)', () => {
  it('phone: one bar with back, sender, images, Mark unread and Share, in that order', () => {
    const { container } = render(
      <LetterFrame {...base(handlers())} sender="Platformer" images={images()} />,
    );
    expect(container.querySelectorAll('.nr-frame__bar')).toHaveLength(1);
    const bar = container.querySelector('.nr-frame__bar')!;
    expect([...bar.children].map((c) => c.getAttribute('aria-label') ?? c.textContent)).toEqual([
      'Back to feed',
      'Platformer',
      '',
      'Mark unread',
      'Share',
    ]);
    expect(controls(container)).toEqual(['Back to feed', 'Images hidden', 'Mark unread', 'Share']);
    expect(screen.getByText('Platformer')).toHaveClass('nr-frame__sender');
    expect(screen.getByText('Newsletter content')).toBeInTheDocument();
  });

  it('phone: says "Newsletter" until the sender is known', () => {
    render(<LetterFrame {...base(handlers())} />);
    expect(screen.getByText('Newsletter')).toHaveClass('nr-frame__sender');
  });

  it('desktop: Feed, images, Mark unread and Share, and no sender in the toolbar', () => {
    const { container } = render(
      <LetterFrame {...base(handlers())} layout="toolbar" sender="Platformer" images={images()} />,
    );
    expect(controls(container)).toEqual(['Feed', 'Images hidden', 'Mark unread', 'Share']);
    expect(screen.queryByText('Platformer')).toBeNull();
  });

  it('never shows an images line, in any state or layout', () => {
    for (const layout of ['stacked', 'toolbar'] as const) {
      for (const state of ['notice', 'prompting', 'loaded', 'always'] as const) {
        const { container, unmount } = render(
          <LetterFrame {...base(handlers())} layout={layout} images={images({ state })} />,
        );
        expect(container.querySelector('.nr-image-prompt')).toBeNull();
        expect(screen.queryByText(/Images always load|hidden until/)).toBeNull();
        unmount();
      }
    }
  });

  it('opens the images menu through its owner', () => {
    const onOpenChange = vi.fn();
    render(<LetterFrame {...base(handlers())} images={images({ onOpenChange })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Images hidden' }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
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

  it('fires each callback once', () => {
    const h = handlers();
    render(<LetterFrame {...base(h)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back to feed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark unread' }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    for (const fn of Object.values(h)) expect(fn).toHaveBeenCalledOnce();
  });

  it('uses the compact Mark unread', () => {
    render(<LetterFrame {...base(handlers())} />);
    expect(screen.getByRole('button', { name: 'Mark unread' })).toHaveClass('nr-frame__unread');
  });

  it('does not offer "Mark unread" for an item that is already unread', () => {
    render(<LetterFrame {...base(handlers())} read={false} />);
    expect(screen.getByRole('button', { name: 'Mark unread' })).toBeDisabled();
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
});
