import type { FeedEntry } from '@news-reader/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MAX_EDGES, Pile } from './Pile';

const entry = (n: number, kind: 'outlet' | 'newsletter' = 'outlet', image: string | null = null) =>
  ({
    id: `i${n}`,
    source_kind: kind,
    item: { title: `Story ${n}`, image_url: image },
  }) as unknown as FeedEntry;
const edges = () => [...document.querySelectorAll<HTMLElement>('.nr-pile__edge')];

describe('Pile (spec 149)', () => {
  it('shows one item in full, with no edges', () => {
    const onOpen = vi.fn();
    render(<Pile entries={[entry(1)]} onOpen={onOpen} />);
    expect(edges()).toHaveLength(0);
    expect(document.querySelector('img')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'In your queue Story 1' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('shows an edge for each item after it, the nearest one lowest and widest', () => {
    render(<Pile entries={[entry(1), entry(2, 'newsletter'), entry(3)]} onOpen={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Next of 3 Story 1' })).toBeInTheDocument();
    expect(edges().map((e) => e.dataset.kind)).toEqual(['outlet', 'newsletter']);
    const widths = edges().map((e) => parseFloat(e.style.inlineSize));
    expect(widths[1]).toBeGreaterThan(widths[0] as number);
  });

  it('stops at six edges and keeps the true number', () => {
    render(<Pile entries={Array.from({ length: 12 }, (_, i) => entry(i))} onOpen={vi.fn()} />);
    expect(edges()).toHaveLength(MAX_EDGES);
    expect(screen.getByText('Next of 12')).toBeInTheDocument();
  });

  it('shows the picture, unless it cannot be loaded', () => {
    const { rerender } = render(
      <Pile entries={[entry(1, 'outlet', 'https://example.com/a.jpg')]} onOpen={vi.fn()} />,
    );
    const picture = document.querySelector('img') as HTMLImageElement;
    expect(picture).toHaveAttribute('src', 'https://example.com/a.jpg');
    fireEvent.error(picture);
    expect(document.querySelector('img')).toBeNull();
    rerender(<Pile entries={[entry(2, 'outlet', 'https://example.com/b.jpg')]} onOpen={vi.fn()} />);
    expect(document.querySelector('img')).not.toBeNull();
  });
});
