import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PageBar } from './PageBar';

describe('PageBar', () => {
  it('names the bar and its buttons and announces the page', () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    render(
      <PageBar
        label="Feed pages"
        prev="Newer"
        next="Older"
        page="Page 2"
        onPrev={onPrev}
        onNext={onNext}
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Feed pages' })).toBeTruthy();
    expect(screen.getByText('Page 2').getAttribute('aria-live')).toBe('polite');
    fireEvent.click(screen.getByRole('button', { name: 'Newer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Older' }));
    expect(onPrev).toHaveBeenCalledOnce();
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('shows what it is given between the buttons and keeps the page for screen readers', () => {
    render(
      <PageBar
        label="Feed pages"
        prev="Newer"
        next="Older"
        page="Page 2"
        onPrev={() => undefined}
        onNext={() => undefined}
      >
        <span>Topics</span>
      </PageBar>,
    );
    expect(screen.getByText('Topics')).toBeTruthy();
    expect(screen.getByText('Page 2').className).toBe('nr-sr-only');
    expect(screen.getByText('Page 2').getAttribute('aria-live')).toBe('polite');
  });

  it('disables a direction with nowhere to go', () => {
    render(
      <PageBar
        label="Newsletter pages"
        prev="Previous"
        next="Back to feed"
        page="Page 1 of 1"
        prevDisabled
        nextDisabled
        onPrev={() => undefined}
        onNext={() => undefined}
      />,
    );
    expect((screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(
      (screen.getByRole('button', { name: 'Back to feed' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
