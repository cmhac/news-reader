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

describe('LetterFrame (spec 033, issue #61)', () => {
  it('has Feed, Mark unread and Share in one bar, in both layouts', () => {
    for (const layout of ['stacked', 'toolbar'] as const) {
      const { container, unmount } = render(<LetterFrame {...base(handlers())} layout={layout} />);
      expect(container.querySelectorAll('.nr-frame__bar')).toHaveLength(1);
      expect(container.querySelector('.nr-frame__bar--bottom')).toBeNull();
      expect(controls(container)).toEqual(['Feed', 'Mark unread', 'Share']);
      expect(screen.getByText('Newsletter content')).toBeInTheDocument();
      unmount();
    }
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
    fireEvent.click(screen.getByRole('button', { name: 'Feed' }));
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

  it('shows the image prompt when given one', () => {
    const prompt = {
      state: 'prompting' as const,
      onLoadImages: vi.fn(),
      onAlwaysForSender: vi.fn(),
    };
    const { rerender } = render(<LetterFrame {...base(handlers())} imagePrompt={prompt} />);
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    expect(prompt.onLoadImages).toHaveBeenCalledOnce();
    rerender(<LetterFrame {...base(handlers())} />);
    expect(screen.queryByText('Load images')).toBeNull();
  });

  it('marks the wide layout as a toolbar and the phone layout as stacked', () => {
    const { container, rerender } = render(<LetterFrame {...base(handlers())} layout="toolbar" />);
    expect(container.querySelector('.nr-frame--toolbar')).not.toBeNull();
    rerender(<LetterFrame {...base(handlers())} />);
    expect(container.querySelector('.nr-frame--toolbar')).toBeNull();
  });
});
