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
      <LetterFrame
        {...base(handlers())}
        sender="Platformer"
        images={images({ state: 'loaded' })}
      />,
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
    expect(controls(container)).toEqual([
      'Back to feed',
      'Images loaded for this newsletter',
      'Mark unread',
      'Share',
    ]);
    expect(screen.getByText('Platformer')).toHaveClass('nr-frame__sender');
    expect(screen.getByText('Newsletter content')).toBeInTheDocument();
  });

  it('phone: says "Newsletter" until the sender is known', () => {
    render(<LetterFrame {...base(handlers())} />);
    expect(screen.getByText('Newsletter')).toHaveClass('nr-frame__sender');
  });

  it('desktop: Feed, images, Mark unread and Share, and no sender in the toolbar', () => {
    const { container } = render(
      <LetterFrame
        {...base(handlers())}
        layout="toolbar"
        sender="Platformer"
        images={images({ state: 'always' })}
      />,
    );
    expect(controls(container)).toEqual([
      'Feed',
      'Images always load from this sender',
      'Mark unread',
      'Share',
    ]);
    expect(screen.queryByText('Platformer')).toBeNull();
  });

  // Spec 047 (issue #84): images hidden -> the banner under the bar and no images button.
  for (const layout of ['stacked', 'toolbar'] as const) {
    for (const state of ['prompting', 'notice'] as const) {
      it(`${layout}, ${state}: the banner under the bar, before notices, and no images button`, () => {
        const { container } = render(
          <LetterFrame
            {...base(handlers())}
            layout={layout}
            images={images({ state })}
            notices={<p role="alert">Not saved</p>}
          />,
        );
        const banner = screen.getByRole('region', { name: 'Remote images hidden' });
        expect(screen.queryByRole('button', { name: /^Images/ })).toBeNull();
        expect(banner.previousElementSibling).toHaveClass('nr-frame__bar');
        expect(banner.nextElementSibling).toHaveClass('nr-frame__notices');
        expect(banner.classList.contains('nr-images-banner--compact')).toBe(layout === 'stacked');
        expect(container.querySelector('.nr-frame__bar .nr-images')).toBeNull();
      });
    }
  }

  it('the banner choices reach the owner', () => {
    const onLoadImages = vi.fn();
    const onAlwaysForSender = vi.fn();
    render(
      <LetterFrame
        {...base(handlers())}
        layout="toolbar"
        images={images({ onLoadImages, onAlwaysForSender })}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    fireEvent.click(screen.getByRole('button', { name: 'Always for this sender' }));
    expect(onLoadImages).toHaveBeenCalledTimes(1);
    expect(onAlwaysForSender).toHaveBeenCalledTimes(1);
  });

  it('images shown: the button, never the banner, in either layout', () => {
    for (const layout of ['stacked', 'toolbar'] as const) {
      for (const state of ['loaded', 'always'] as const) {
        const { unmount } = render(
          <LetterFrame {...base(handlers())} layout={layout} images={images({ state })} />,
        );
        expect(screen.queryByRole('region', { name: 'Remote images hidden' })).toBeNull();
        expect(screen.getByRole('button', { name: /^Images/ })).toBeInTheDocument();
        unmount();
      }
    }
  });

  it('no remote images: neither the banner nor the button', () => {
    render(<LetterFrame {...base(handlers())} images={images({ state: 'hidden' })} />);
    expect(screen.queryByRole('region', { name: 'Remote images hidden' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Images/ })).toBeNull();
  });

  it('opens the images menu through its owner', () => {
    const onOpenChange = vi.fn();
    render(
      <LetterFrame {...base(handlers())} images={images({ state: 'loaded', onOpenChange })} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Images loaded for this newsletter' }));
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
