import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SourceLabel } from './SourceLabel';

describe('SourceLabel', () => {
  it('shows the source name', () => {
    render(<SourceLabel source="NPR" />);
    expect(screen.getByText('NPR')).toBeInTheDocument();
  });

  it('shows an optional suffix after the name', () => {
    render(<SourceLabel source="The Atlantic" suffix="· 9 min" />);
    expect(screen.getByText('· 9 min')).toBeInTheDocument();
  });
});
