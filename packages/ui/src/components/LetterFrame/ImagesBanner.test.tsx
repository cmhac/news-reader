import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ImagesBanner } from './ImagesBanner';

describe('ImagesBanner (spec 047, issue #84)', () => {
  it('wide: a named region with the full sentence and both full buttons', () => {
    const onLoadImages = vi.fn();
    const onAlwaysForSender = vi.fn();
    render(<ImagesBanner onLoadImages={onLoadImages} onAlwaysForSender={onAlwaysForSender} />);
    const region = screen.getByRole('region', { name: 'Remote images hidden' });
    expect(region).toHaveTextContent('Remote images and trackers are hidden until you load them.');
    expect(region).not.toHaveClass('nr-images-banner--compact');
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    expect(onLoadImages).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Always for this sender' }));
    expect(onAlwaysForSender).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Load images' })).toHaveClass(
      'nr-images-banner__load',
    );
  });

  it('compact: "Images hidden." with Load images and Always, named for the sender', () => {
    const onAlwaysForSender = vi.fn();
    render(
      <ImagesBanner
        compact
        sender="Platformer"
        onLoadImages={vi.fn()}
        onAlwaysForSender={onAlwaysForSender}
      />,
    );
    const region = screen.getByRole('region', { name: 'Remote images hidden' });
    expect(region).toHaveClass('nr-images-banner--compact');
    expect(region).toHaveTextContent('Images hidden.');
    expect(region).not.toHaveTextContent('until you load them');
    const always = screen.getByRole('button', { name: 'Always load images from Platformer' });
    expect(always).toHaveTextContent(/^Always$/);
    fireEvent.click(always);
    expect(onAlwaysForSender).toHaveBeenCalledTimes(1);
  });

  it('compact without a sender name still names Always', () => {
    render(<ImagesBanner compact onLoadImages={vi.fn()} onAlwaysForSender={vi.fn()} />);
    expect(
      screen.getByRole('button', { name: 'Always load images from this sender' }),
    ).toBeInTheDocument();
  });

  it('offers Load images only when the sender is unknown', () => {
    render(<ImagesBanner onLoadImages={vi.fn()} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Load images']);
  });

  it('shows text only when no choice is offered (notice)', () => {
    render(<ImagesBanner />);
    expect(screen.getByRole('region', { name: 'Remote images hidden' })).toHaveTextContent(
      'Remote images and trackers are hidden.',
    );
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('has no close control and is not announced as an alert', () => {
    render(<ImagesBanner onLoadImages={vi.fn()} onAlwaysForSender={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /close|dismiss/i })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
