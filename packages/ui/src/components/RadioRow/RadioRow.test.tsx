import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RadioRow } from './RadioRow';

describe('RadioRow', () => {
  it('is a labelled radio input with a description', () => {
    const onChange = vi.fn();
    render(
      <>
        <RadioRow name="m" value="light" checked onChange={onChange} title="Light" />
        <RadioRow
          name="m"
          value="dark"
          checked={false}
          onChange={onChange}
          title="Dark"
          description="True black"
        />
      </>,
    );
    expect(screen.getByRole('radio', { name: /Light/ })).toBeChecked();
    expect(screen.getByText('True black')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Dark/ }));
    expect(onChange).toHaveBeenCalledWith('dark');
  });
});
