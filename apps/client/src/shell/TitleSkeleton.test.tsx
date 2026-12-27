import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TitleSkeleton } from './TitleSkeleton';

describe('TitleSkeleton', () => {
  it('names itself Loading inside the heading it stands in for', () => {
    render(
      <h1>
        <TitleSkeleton />
      </h1>,
    );
    expect(screen.getByRole('heading', { name: 'Loading' })).toBeInTheDocument();
  });
});
