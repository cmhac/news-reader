import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SourceFilter, type SourceFilterProps } from './SourceFilter';
import type { Filter, SourceCount } from '../data/feedApi';
import { setCoarse } from '../test-setup';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));

describe('SourceFilter: Show hidden items (spec 043)', () => {
  it('ends with the switch row and its hint, and toggles it', () => {
    const onShowHidden = vi.fn();
    const { rerender } = render(
      <SourceFilter
        filter={{ kind: 'all' }}
        counts={[]}
        total={0}
        onChoose={() => {}}
        onClose={() => {}}
        showHidden={false}
        onShowHidden={onShowHidden}
      />,
    );
    const toggle = screen.getByRole('switch', { name: 'Show hidden items' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Turns off again next time you open the app')).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(onShowHidden).toHaveBeenCalledWith(true);
    rerender(
      <SourceFilter
        filter={{ kind: 'all' }}
        counts={[]}
        total={0}
        onChoose={() => {}}
        onClose={() => {}}
        showHidden
        onShowHidden={onShowHidden}
      />,
    );
    expect(screen.getByRole('switch', { name: 'Show hidden items' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

const sources: SourceCount[] = [
  count('nl-1', 'Ben Lippett - How I Cook', 'newsletter', 2),
  count('nl-2', 'Chinese Cooking Demystified', 'newsletter', 1),
  count('nl-3', 'Money Stuff', 'newsletter', 3),
  count('nl-4', 'NYT Cooking', 'newsletter', 4),
  count('nl-5', 'Hidden Cook Letter', 'newsletter', 1, true),
  count('o-1', 'Chicago Tribune', 'outlet', 12),
];

function count(
  id: string,
  name: string,
  kind: SourceCount['kind'],
  unread: number,
  hidden = false,
): SourceCount {
  const filter: Filter = kind === 'outlet' ? { kind: 'source', id } : { kind: 'sender', id };
  return {
    key: `${filter.kind}:${id}`,
    name,
    kind,
    unread,
    total: unread + 1,
    hidden,
    avatar: null,
    filter,
  };
}

function panel(props: Partial<SourceFilterProps> = {}) {
  const onChoose = vi.fn();
  const onClose = vi.fn();
  const view = render(
    <SourceFilter
      filter={{ kind: 'all' }}
      counts={sources}
      total={22}
      onChoose={onChoose}
      onClose={onClose}
      showHidden={false}
      onShowHidden={() => {}}
      {...props}
    />,
  );
  const box = () => screen.getByRole('searchbox', { name: 'Search sources' });
  const names = () =>
    screen
      .getAllByRole('option')
      .map((o) => o.querySelector('.nr-option__name')?.firstChild?.textContent);
  return { ...view, onChoose, onClose, box, names };
}

describe('SourceFilter: search (spec 058 US1)', () => {
  it('starts with an empty "Search sources" box and every source', () => {
    const { box } = panel();
    expect(box()).toHaveValue('');
    expect(box()).toHaveAttribute('placeholder', 'Search sources');
    expect(screen.getAllByRole('option')).toHaveLength(6);
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('narrows to names containing the text, any case, trimmed, keeping order and All sources first', () => {
    const { box } = panel();
    fireEvent.change(box(), { target: { value: '  COOK ' } });
    const options = screen.getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringContaining('All sources'),
      expect.stringContaining('Ben Lippett - How I Cook'),
      expect.stringContaining('Chinese Cooking Demystified'),
      expect.stringContaining('NYT Cooking'),
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('3 sources match “COOK”');
  });

  it('shows the matching part strong', () => {
    const { box } = panel();
    fireEvent.change(box(), { target: { value: 'money' } });
    const option = screen.getByRole('option', { name: /Money Stuff/ });
    expect(within(option).getByText('Money', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 source matches “money”');
  });

  it('chooses a narrowed source like the full list does', () => {
    const { box, onChoose } = panel();
    fireEvent.change(box(), { target: { value: 'tribune' } });
    fireEvent.click(screen.getByRole('option', { name: /Chicago Tribune/ }));
    expect(onChoose).toHaveBeenCalledWith({ kind: 'source', id: 'o-1' });
  });

  it('clears with the clear button and puts focus back in the box', () => {
    const { box } = panel();
    fireEvent.change(box(), { target: { value: 'money' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(box()).toHaveValue('');
    expect(box()).toHaveFocus();
    expect(screen.getAllByRole('option')).toHaveLength(6);
  });

  it('starts empty again when the panel opens again', () => {
    const { box, unmount } = panel();
    fireEvent.change(box(), { target: { value: 'money' } });
    unmount();
    const again = panel();
    expect(again.box()).toHaveValue('');
  });

  it('hides the chosen source when it does not match, without changing the filter', () => {
    const { box, onChoose } = panel({ filter: { kind: 'source', id: 'o-1' } });
    fireEvent.change(box(), { target: { value: 'money' } });
    expect(screen.queryByRole('option', { name: /Chicago Tribune/ })).toBeNull();
    expect(onChoose).not.toHaveBeenCalled();
  });
});

describe('SourceFilter: no match (spec 058 US2)', () => {
  it('says so, keeps All sources, and Clear search brings the list back', () => {
    const { box } = panel();
    fireEvent.change(box(), { target: { value: 'zzz' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('No sources match “zzz”');
    const clears = within(status).getByRole('button', { name: 'Clear search' });
    fireEvent.click(clears);
    expect(box()).toHaveValue('');
    expect(screen.getAllByRole('option')).toHaveLength(6);
  });

  it('treats spaces alone as no search', () => {
    const { box } = panel();
    fireEvent.change(box(), { target: { value: '   ' } });
    expect(screen.getAllByRole('option')).toHaveLength(6);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('never finds a source hidden from the feed (clarify Q2 A)', () => {
    const { box } = panel();
    fireEvent.change(box(), { target: { value: 'hidden cook' } });
    expect(screen.getByRole('status')).toHaveTextContent('No sources match “hidden cook”');
  });
});

describe('SourceFilter: keyboard (spec 058 US3)', () => {
  it('puts focus in the box on a computer (clarify Q1 B)', () => {
    const { box } = panel();
    expect(box()).toHaveFocus();
  });

  it('leaves focus on the chosen option on a phone', () => {
    setCoarse(true);
    const { box } = panel();
    expect(box()).not.toHaveFocus();
    expect(screen.getByRole('option', { name: /All sources/ })).toHaveFocus();
  });

  it('Escape clears the text first, then closes (clarify Q3 B)', () => {
    const { box, onClose } = panel();
    fireEvent.change(box(), { target: { value: 'money' } });
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(box()).toHaveValue('');
    expect(box()).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('other keys in the box do nothing special', () => {
    const { box, onClose } = panel();
    fireEvent.keyDown(box(), { key: 'a' });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('SourceFilter: counts for newsletters only (spec 059, #111)', () => {
  const row = (key: string, kind: SourceCount['kind'], unread: number): SourceCount => ({
    key,
    filter: { kind: kind === 'newsletter' ? 'sender' : 'source', id: key },
    name: key,
    kind,
    unread,
    total: 5,
    hidden: false,
    avatar: null,
  });
  const show = (total: number, counts: SourceCount[]) =>
    render(
      <SourceFilter
        filter={{ kind: 'all' }}
        counts={counts}
        total={total}
        onChoose={() => {}}
        onClose={() => {}}
        showHidden={false}
        onShowHidden={() => {}}
      />,
    );

  it('gives outlets no count, newsletters theirs, and All sources the newsletter total', () => {
    show(3, [row('Tribune', 'outlet', 40), row('Platformer', 'newsletter', 3)]);
    const list = screen.getByRole('listbox');
    expect(within(list).getByRole('option', { name: /All sources/ })).toHaveTextContent(
      'All sources3 unread newsletters',
    );
    expect(within(list).getByRole('option', { name: /Tribune/ })).not.toHaveTextContent(/unread/);
    expect(within(list).getByRole('option', { name: /Platformer/ })).toHaveTextContent('3 unread');
  });

  it('shows no All sources count when no newsletter is unread, and the singular for one', () => {
    const { unmount } = show(0, [row('Tribune', 'outlet', 40)]);
    expect(screen.getByRole('option', { name: /All sources/ })).not.toHaveTextContent(/unread/);
    unmount();
    show(1, [row('Platformer', 'newsletter', 1), row('Money', 'newsletter', 0)]);
    expect(screen.getByRole('option', { name: /Money/ })).toHaveTextContent('0 unread');
    expect(screen.getByRole('option', { name: /All sources/ })).toHaveTextContent(
      '1 unread newsletter',
    );
  });
});

describe('SourceFilter: closes on any outside click (spec 077)', () => {
  function open() {
    const onClose = vi.fn();
    const toggle = document.createElement('button');
    toggle.setAttribute('data-nr-filter-toggle', '');
    const outside = document.createElement('a');
    document.body.append(toggle, outside);
    const view = render(
      <SourceFilter
        filter={{ kind: 'all' }}
        counts={[]}
        total={0}
        onChoose={() => {}}
        onClose={onClose}
        showHidden={false}
        onShowHidden={() => {}}
      />,
    );
    return { onClose, toggle, outside, view };
  }
  const press = (el: Element) => {
    const event = new Event('pointerdown', { bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  };

  it('closes on a press outside the panel, and leaves the press alone', () => {
    const { onClose, outside } = open();
    const event = press(outside);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(false);
  });

  it('stays open for a press inside the panel or on the Sources button', () => {
    const { onClose, toggle } = open();
    press(screen.getByRole('switch', { name: 'Show hidden items' }));
    press(toggle);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('leaves a press on the dimmed area to its own click, so the tap is not passed on (spec 104)', () => {
    const { onClose } = open();
    const backdrop = screen.getByRole('button', { name: 'Close the source list' });
    press(backdrop);
    expect(onClose).not.toHaveBeenCalled();
    backdrop.click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the window loses focus to a frame, not to anything else', () => {
    const { onClose } = open();
    window.dispatchEvent(new Event('blur'));
    expect(onClose).not.toHaveBeenCalled();
    const frame = document.createElement('iframe');
    document.body.append(frame);
    frame.focus();
    window.dispatchEvent(new Event('blur'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stops listening once closed', () => {
    const { onClose, outside, view } = open();
    view.unmount();
    press(outside);
    window.dispatchEvent(new Event('blur'));
    expect(onClose).not.toHaveBeenCalled();
  });
});
