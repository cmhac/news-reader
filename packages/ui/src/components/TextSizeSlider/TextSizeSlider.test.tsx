import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TextSizeSlider } from './TextSizeSlider';

const STEPS = ['Small', 'Default', 'Large', 'Extra large'];

describe('TextSizeSlider', () => {
  it('is a labelled range with four stops and the step name as its value', () => {
    render(<TextSizeSlider value={2} steps={STEPS} onChange={() => undefined} />);
    const input = screen.getByRole('slider', { name: 'Text size' });
    expect(input).toHaveAttribute('min', '0');
    expect(input).toHaveAttribute('max', '3');
    expect(input).toHaveAttribute('step', '1');
    expect(input).toHaveAttribute('aria-valuetext', 'Large');
    expect(screen.getByText('Large', { selector: '.nr-text-size__value' })).toBeInTheDocument();
  });

  it('reports the step the slider moves to', () => {
    const onChange = vi.fn();
    render(<TextSizeSlider value={1} steps={STEPS} onChange={onChange} label="Font size" />);
    fireEvent.change(screen.getByRole('slider', { name: 'Font size' }), { target: { value: '3' } });
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('draws one mark per step and hides the decorative letters from readers', () => {
    const { container } = render(
      <TextSizeSlider value={0} steps={STEPS} onChange={() => undefined} />,
    );
    expect(container.querySelectorAll('.nr-text-size__tick')).toHaveLength(4);
    expect(container.querySelectorAll('.nr-text-size__a[aria-hidden="true"]')).toHaveLength(2);
  });
});
