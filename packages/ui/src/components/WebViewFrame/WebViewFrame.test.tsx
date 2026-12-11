import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WebViewFrame, type WebViewFrameProps } from './WebViewFrame';

const handlers = () => ({
  onBackToFeed: vi.fn(),
  onRefresh: vi.fn(),
  onPageBack: vi.fn(),
  onPageForward: vi.fn(),
  onMarkUnread: vi.fn(),
  onShare: vi.fn(),
});

const base = (h: ReturnType<typeof handlers>): WebViewFrameProps => ({
  host: 'theatlantic.com',
  secure: true,
  kind: 'page',
  canGoBack: true,
  canGoForward: false,
  read: true,
  ...h,
  children: <p>Publisher content</p>,
});

describe('WebViewFrame', () => {
  it('has every control and shows the content slot', () => {
    render(<WebViewFrame {...base(handlers())} />);
    for (const name of ['Feed', 'Refresh', 'Back in page', 'Forward', 'Mark unread', 'Share']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.getByText('theatlantic.com')).toBeInTheDocument();
    expect(screen.getByText('Publisher content')).toBeInTheDocument();
  });

  it('fires each callback once', () => {
    const h = handlers();
    render(<WebViewFrame {...base(h)} canGoForward />);
    fireEvent.click(screen.getByRole('button', { name: 'Feed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back in page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark unread' }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    for (const fn of Object.values(h)) expect(fn).toHaveBeenCalledOnce();
  });

  it('disables page back and forward when there is nowhere to go, without relying on colour', () => {
    render(<WebViewFrame {...base(handlers())} canGoBack={false} />);
    expect(screen.getByRole('button', { name: 'Back in page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Forward' })).toBeDisabled();
  });

  it('shows a lock only for secure pages', () => {
    const { container, rerender } = render(<WebViewFrame {...base(handlers())} />);
    expect(container.querySelector('.nr-frame__pill [data-icon="lock"]')).not.toBeNull();
    rerender(<WebViewFrame {...base(handlers())} secure={false} />);
    expect(container.querySelector('.nr-frame__pill [data-icon="lock"]')).toBeNull();
    expect(screen.getByText('Not secure')).toHaveClass('nr-sr-only');
  });

  it('does not offer "Mark unread" for an item that is already unread', () => {
    render(<WebViewFrame {...base(handlers())} read={false} />);
    expect(screen.getByRole('button', { name: 'Mark unread' })).toBeDisabled();
  });

  it('shows the image prompt only for newsletters that are prompting', () => {
    const prompt = {
      state: 'prompting' as const,
      onLoadImages: vi.fn(),
      onAlwaysForSender: vi.fn(),
    };
    const { rerender } = render(<WebViewFrame {...base(handlers())} imagePrompt={prompt} />);
    expect(screen.queryByText('Load images')).toBeNull();
    rerender(
      <WebViewFrame
        {...base(handlers())}
        kind="newsletter"
        host="Platformer · newsletter"
        imagePrompt={prompt}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    expect(prompt.onLoadImages).toHaveBeenCalledOnce();
    rerender(<WebViewFrame {...base(handlers())} kind="newsletter" host="Platformer" />);
    expect(screen.queryByText('Load images')).toBeNull();
  });

  it('can lay out as one toolbar for wide windows', () => {
    const { container } = render(<WebViewFrame {...base(handlers())} layout="toolbar" />);
    expect(container.querySelector('.nr-frame--toolbar')).not.toBeNull();
    expect(container.querySelectorAll('.nr-frame__bar')).toHaveLength(1);
  });

  it('uses the stacked layout with a top and a bottom bar by default', () => {
    const { container } = render(<WebViewFrame {...base(handlers())} />);
    expect(container.querySelectorAll('.nr-frame__bar')).toHaveLength(2);
  });

  it('offers Open in browser for a page in both layouts, after Share on phones', () => {
    const open = vi.fn();
    const { rerender } = render(<WebViewFrame {...base(handlers())} onOpenExternal={open} />);
    const bottom = document.querySelector('.nr-frame__bar--bottom') as HTMLElement;
    const names = [...bottom.querySelectorAll('button')].map(
      (b) => b.getAttribute('aria-label') ?? b.textContent,
    );
    expect(names.slice(-2)).toEqual(['Open in browser', 'Share']);
    fireEvent.click(screen.getByRole('button', { name: 'Open in browser' }));
    expect(open).toHaveBeenCalledOnce();
    rerender(<WebViewFrame {...base(handlers())} onOpenExternal={open} layout="toolbar" />);
    expect(screen.getByRole('button', { name: 'Open in browser' })).toBeInTheDocument();
  });

  it('never offers Open in browser for a newsletter or without a handler', () => {
    const { rerender } = render(<WebViewFrame {...base(handlers())} />);
    expect(screen.queryByRole('button', { name: 'Open in browser' })).toBeNull();
    rerender(<WebViewFrame {...base(handlers())} kind="newsletter" onOpenExternal={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Open in browser' })).toBeNull();
  });

  it('shows a loading line under the top bar only while loading', () => {
    const { rerender } = render(<WebViewFrame {...base(handlers())} loading />);
    expect(screen.getByRole('progressbar', { name: 'Loading page' })).toBeInTheDocument();
    rerender(<WebViewFrame {...base(handlers())} loading={false} layout="toolbar" />);
    expect(screen.queryByRole('progressbar')).toBeNull();
    rerender(<WebViewFrame {...base(handlers())} loading layout="toolbar" />);
    expect(screen.getByRole('progressbar', { name: 'Loading page' })).toBeInTheDocument();
  });
});
