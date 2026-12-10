import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ImagePrompt } from './ImagePrompt';

describe('ImagePrompt', () => {
  it('offers both choices while prompting and reports each', () => {
    const onLoadImages = vi.fn();
    const onAlwaysForSender = vi.fn();
    render(
      <ImagePrompt
        state="prompting"
        onLoadImages={onLoadImages}
        onAlwaysForSender={onAlwaysForSender}
      />,
    );
    expect(screen.getByText(/hidden until you load them/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    fireEvent.click(screen.getByRole('button', { name: 'Always for this sender' }));
    expect(onLoadImages).toHaveBeenCalledOnce();
    expect(onAlwaysForSender).toHaveBeenCalledOnce();
  });

  it('offers only Load images when the sender is unknown', () => {
    render(<ImagePrompt state="prompting" onLoadImages={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Load images' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Always for this sender' })).toBeNull();
  });

  it('renders nothing when there is nothing to hide', () => {
    const { container } = render(<ImagePrompt state="hidden" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says images are loaded and still offers Always for this sender', () => {
    const onAlwaysForSender = vi.fn();
    const { rerender } = render(
      <ImagePrompt state="loaded" onAlwaysForSender={onAlwaysForSender} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Images loaded for this newsletter.');
    fireEvent.click(screen.getByRole('button', { name: 'Always for this sender' }));
    expect(onAlwaysForSender).toHaveBeenCalledOnce();
    rerender(<ImagePrompt state="loaded" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('names the sender whose images always load and offers Stop', () => {
    const onStop = vi.fn();
    const { rerender } = render(<ImagePrompt state="always" sender="Platformer" onStop={onStop} />);
    expect(screen.getByRole('status')).toHaveTextContent('Images always load from Platformer.');
    fireEvent.click(screen.getByRole('button', { name: 'Stop loading images from Platformer' }));
    expect(onStop).toHaveBeenCalledOnce();
    rerender(<ImagePrompt state="always" />);
    expect(screen.getByRole('status')).toHaveTextContent('Images always load from this sender.');
  });

  it('shows a one-line notice with no buttons in the notice state', () => {
    render(<ImagePrompt state="notice" />);
    expect(screen.getByRole('note')).toHaveTextContent('Remote images and trackers are hidden.');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
