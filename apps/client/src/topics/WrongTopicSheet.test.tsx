import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TopicNode } from '../data/topicsApi';
import { WrongTopicSheet } from './WrongTopicSheet';

const TREE: TopicNode[] = [
  { code: 'S', parent: null, level: 1, name: 'Sport' },
  { code: 'F', parent: 'S', level: 2, name: 'Football' },
  { code: 'B', parent: 'S', level: 2, name: 'Basketball' },
  { code: 'C', parent: 'F', level: 3, name: 'College football' },
  { code: 'E', parent: null, level: 1, name: 'Economy' },
  { code: 'H', parent: 'E', level: 2, name: 'Housing' },
];

function open(codes: string[] = ['S', 'F', 'facet:sport-level:pro'], newsletter = false) {
  const onPick = vi.fn();
  const onClose = vi.fn();
  render(
    <WrongTopicSheet
      headline="A story"
      newsletter={newsletter}
      codes={codes}
      tree={TREE}
      onPick={onPick}
      onClose={onClose}
    />,
  );
  const dialog = screen.getByRole('dialog', { name: 'Wrong topic?' });
  return { onPick, onClose, dialog };
}

describe('WrongTopicSheet (spec 113)', () => {
  it('says a news fix may help later, and a newsletter fix stays with the reader', () => {
    const { dialog } = open();
    expect(dialog).toHaveTextContent(
      'Only changes what you see. It may help improve topics later.',
    );
  });

  it('never promises a newsletter fix will train anything', () => {
    const { dialog } = open(['S'], true);
    expect(dialog).toHaveTextContent('Only changes what you see');
    expect(dialog).not.toHaveTextContent('improve');
  });

  it('shows where the item is filed, likely topics, and focuses the search', () => {
    const { dialog, onPick } = open();
    expect(dialog).toHaveTextContent('Now filed under');
    expect(within(dialog).getByText('Sport › Football')).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Right topic' }));
    fireEvent.click(screen.getByRole('button', { name: /^Basketball/ }));
    expect(onPick).toHaveBeenCalledWith('B');
  });

  it('suggests top-level topics for an item with no topic and records None of these fit', () => {
    const { dialog, onPick } = open([]);
    expect(dialog).toHaveTextContent('Not filed under a topic yet');
    expect(screen.getByRole('button', { name: 'Economy' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'None of these fit' }));
    expect(onPick).toHaveBeenCalledWith(null);
  });

  it('searches topic names and says when nothing matches', () => {
    const { onPick } = open();
    const field = screen.getByRole('searchbox', { name: 'Right topic' });
    fireEvent.change(field, { target: { value: 'hous' } });
    fireEvent.click(screen.getByRole('button', { name: /^Housing/ }));
    expect(onPick).toHaveBeenCalledWith('H');
    fireEvent.change(field, { target: { value: 'econ' } });
    // A top-level topic has no path above it.
    fireEvent.click(screen.getByRole('button', { name: 'Economy' }));
    expect(onPick).toHaveBeenCalledWith('E');
    fireEvent.change(field, { target: { value: 'zebra' } });
    expect(screen.getByText('No topic matches “zebra”')).toBeInTheDocument();
  });

  it('browses the tree down and back up', () => {
    const { onPick } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Browse all topics' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sport' }));
    fireEvent.click(screen.getByRole('button', { name: 'Football' }));
    fireEvent.click(screen.getByRole('button', { name: /^College football/ }));
    expect(onPick).toHaveBeenCalledWith('C');
    fireEvent.click(screen.getByRole('button', { name: 'Back from Football' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back from Sport' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Browse all topics' })).toBeInTheDocument();
  });

  it('closes on Escape or the backdrop', () => {
    const { dialog, onClose } = open();
    fireEvent.keyDown(dialog, { key: 'a' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
