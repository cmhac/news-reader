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

  it('renders nothing once images are loaded or when there is nothing to hide', () => {
    for (const state of ['loaded', 'hidden'] as const) {
      const { container } = render(
        <ImagePrompt state={state} onLoadImages={() => {}} onAlwaysForSender={() => {}} />,
      );
      expect(container).toBeEmptyDOMElement();
    }
  });

  it('shows a one-line notice with no buttons in the notice state', () => {
    render(<ImagePrompt state="notice" />);
    expect(screen.getByRole('note')).toHaveTextContent('Remote images and trackers are hidden.');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
