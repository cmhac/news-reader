import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLOCK_ATTR, MEASURE_ROWS, useFeedPager } from './useFeedPager';

/** Rows are laid out top to bottom with their data-h heights; the list is `pageHeight` tall. */
let pageHeight = 300;
const rectOf = (el: Element) => {
  if (el.hasAttribute(BLOCK_ATTR)) {
    let bottom = 0;
    let node: Element | null = el;
    while (node) {
      if (node.hasAttribute('data-h')) bottom += Number(node.getAttribute('data-h'));
      node = node.previousElementSibling;
    }
    return { top: bottom - Number(el.getAttribute('data-h')), bottom } as DOMRect;
  }
  return { top: 0, bottom: pageHeight } as DOMRect;
};

let observers: (() => void)[] = [];
beforeEach(() => {
  pageHeight = 300;
  observers = [];
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this);
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => pageHeight);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private cb: () => void) {}
      observe() {
        observers.push(this.cb);
      }
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

interface Row {
  key: string;
  h: number;
}
const rows = (n: number, h = 100, from = 0): Row[] =>
  Array.from({ length: n }, (_, i) => ({ key: `r${i + from}`, h }));

function Harness(props: {
  rows: Row[];
  enabled?: boolean;
  resetKey?: string;
  hasMore?: boolean;
  loadMore?: () => Promise<void>;
  /** Height of a notice drawn above the rows on page 1. */
  notice?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [row, setRow] = useState('');
  const pager = useFeedPager({
    keys: props.rows.map((r) => r.key),
    enabled: props.enabled ?? true,
    container: ref,
    resetKey: props.resetKey ?? 'a',
    hasMore: props.hasMore ?? false,
    loadMore: props.loadMore ?? (async () => undefined),
  });
  const shown = pager.visible
    ? props.rows.filter((r) => pager.visible?.includes(r.key))
    : props.rows;
  return (
    <>
      <div ref={ref} data-testid="list">
        {props.notice && pager.page === 1 ? <p data-h={props.notice}>notice</p> : null}
        {shown.map((r) => (
          <div key={r.key} {...{ [BLOCK_ATTR]: r.key }} data-h={r.h}>
            {r.key}
          </div>
        ))}
      </div>
      <p data-testid="state">
        {pager.page}|{String(pager.canPrev)}|{String(pager.canNext)}|{String(pager.loading)}
      </p>
      <button onClick={pager.next}>next</button>
      <button onClick={pager.prev}>prev</button>
      <input aria-label="row" value={row} onChange={(e) => setRow(e.target.value)} />
      <button onClick={() => pager.goTo(row)}>go</button>
    </>
  );
}

const shownKeys = () =>
  [...screen.getByTestId('list').children].map((c) => c.textContent).filter((t) => t !== 'notice');
const state = () => screen.getByTestId('state').textContent;

describe('useFeedPager', () => {
  it('draws every row when E-reader is off', () => {
    render(<Harness rows={rows(5)} enabled={false} />);
    expect(shownKeys()).toHaveLength(5);
    expect(state()).toBe('1|false|false|false');
  });

  it('shows only the rows that fit whole, and turns forward and back', () => {
    render(<Harness rows={rows(7)} />);
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
    expect(state()).toBe('1|false|true|false');
    fireEvent.click(screen.getByText('next'));
    expect(shownKeys()).toEqual(['r3', 'r4', 'r5']);
    expect(state()).toBe('2|true|true|false');
    fireEvent.click(screen.getByText('next'));
    expect(shownKeys()).toEqual(['r6']);
    expect(state()).toBe('3|true|false|false');
    fireEvent.click(screen.getByText('next'));
    expect(shownKeys()).toEqual(['r6']);
    fireEvent.click(screen.getByText('prev'));
    fireEvent.click(screen.getByText('prev'));
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
    fireEvent.click(screen.getByText('prev'));
    expect(state()).toBe('1|false|true|false');
  });

  it('gives a row taller than the page a page of its own', () => {
    render(<Harness rows={[{ key: 'big', h: 500 }, ...rows(2)]} />);
    expect(shownKeys()).toEqual(['big']);
    fireEvent.click(screen.getByText('next'));
    expect(shownKeys()).toEqual(['r0', 'r1']);
  });

  it('never draws more than the measuring limit at once', () => {
    pageHeight = 100000;
    render(<Harness rows={rows(MEASURE_ROWS + 5, 10)} />);
    expect(shownKeys()).toHaveLength(MEASURE_ROWS);
  });

  it('loads more items past the last loaded page, then shows them', async () => {
    let more: () => void = () => undefined;
    const loadMore = vi.fn(() => new Promise<void>((resolve) => (more = resolve)));
    const { rerender } = render(<Harness rows={rows(3)} hasMore loadMore={loadMore} />);
    expect(state()).toBe('1|false|true|false');
    fireEvent.click(screen.getByText('next'));
    expect(loadMore).toHaveBeenCalledOnce();
    expect(state()).toBe('1|false|true|true');
    fireEvent.click(screen.getByText('next'));
    expect(loadMore).toHaveBeenCalledOnce();
    rerender(
      <Harness rows={[...rows(3), ...rows(2, 100, 3)]} hasMore={false} loadMore={loadMore} />,
    );
    await act(async () => more());
    expect(shownKeys()).toEqual(['r3', 'r4']);
    expect(state()).toBe('2|true|false|false');
  });

  it('goes back to page 1 when the list changes', () => {
    const { rerender } = render(<Harness rows={rows(7)} />);
    fireEvent.click(screen.getByText('next'));
    rerender(<Harness rows={rows(7)} resetKey="b" />);
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
    expect(state()).toBe('1|false|true|false');
  });

  it('keeps the page rows when one is hidden, until a page turn', () => {
    const all = rows(7);
    const { rerender } = render(<Harness rows={all} />);
    rerender(<Harness rows={all.filter((r) => r.key !== 'r1')} />);
    expect(shownKeys()).toEqual(['r0', 'r2']);
    fireEvent.click(screen.getByText('next'));
    expect(shownKeys()).toEqual(['r3', 'r4', 'r5']);
  });

  it('starts where it was when the first row of the page leaves the list', () => {
    const all = rows(7);
    const { rerender } = render(<Harness rows={all} />);
    fireEvent.click(screen.getByText('next'));
    rerender(<Harness rows={all.filter((r) => r.key !== 'r3')} resetKey="a" />);
    expect(shownKeys()).toEqual(['r4', 'r5']);
  });

  it('lays the page out again from the same first row when the size changes', () => {
    render(<Harness rows={rows(7)} />);
    fireEvent.click(screen.getByText('next'));
    pageHeight = 200;
    act(() => observers.forEach((cb) => cb()));
    expect(shownKeys()).toEqual(['r3', 'r4']);
  });

  it('keeps its page while the list is hidden (height 0)', () => {
    render(<Harness rows={rows(7)} />);
    pageHeight = 0;
    act(() => observers.forEach((cb) => cb()));
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
  });

  it('lays the page out again when a shown row grows past the list, never cutting it off', () => {
    render(<Harness rows={rows(7)} />);
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
    act(() => observers.forEach((cb) => cb()));
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
    const second = document.querySelector(`[${BLOCK_ATTR}="r1"]`) as HTMLElement;
    second.setAttribute('data-h', '150');
    act(() => observers.forEach((cb) => cb()));
    expect(shownKeys()).toEqual(['r0', 'r1']);
    expect(screen.getByTestId('state').textContent).toBe('1|false|true|false');
  });

  it('leaves page 1 to the notices when the first row only fits a page of its own', () => {
    render(<Harness rows={[{ key: 'tall', h: 250 }, ...rows(3)]} notice={100} />);
    expect(shownKeys()).toEqual([]);
    expect(state()).toBe('1|false|true|false');
    fireEvent.click(screen.getByText('next'));
    expect(shownKeys()).toEqual(['tall']);
    expect(state()).toBe('2|true|true|false');
    fireEvent.click(screen.getByText('prev'));
    expect(shownKeys()).toEqual([]);
  });

  it('shows a row taller than any page under the notices, alone', () => {
    render(<Harness rows={[{ key: 'huge', h: 400 }, ...rows(3)]} notice={100} />);
    expect(shownKeys()).toEqual(['huge']);
  });

  it('keeps a single row taller than the list on its own page', () => {
    render(<Harness rows={[{ key: 'big', h: 500 }, ...rows(3)]} />);
    expect(shownKeys()).toEqual(['big']);
    act(() => observers.forEach((cb) => cb()));
    expect(shownKeys()).toEqual(['big']);
  });

  it('waits for the list to have a height before measuring', () => {
    pageHeight = 0;
    render(<Harness rows={rows(4)} />);
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2', 'r3']);
    expect(state()).toBe('1|false|false|false');
  });

  it('waits for rows before measuring', () => {
    const { rerender } = render(<Harness rows={[]} />);
    expect(state()).toBe('1|false|false|false');
    rerender(<Harness rows={rows(4)} />);
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
  });
});

describe('useFeedPager layout changes', () => {
  function Laid({ layoutKey, extra }: { layoutKey: string; extra: number }) {
    const ref = useRef<HTMLDivElement>(null);
    const all = rows(7);
    const pager = useFeedPager({
      keys: all.map((r) => r.key),
      enabled: true,
      container: ref,
      resetKey: 'a',
      layoutKey,
      hasMore: false,
      loadMore: async () => undefined,
    });
    const shown = all.filter((r) => pager.visible?.includes(r.key));
    return (
      <div ref={ref} data-testid="list">
        {shown.map((r, i) => (
          <div key={r.key} {...{ [BLOCK_ATTR]: r.key }} data-h={r.h + (i === 0 ? extra : 0)}>
            {r.key}
          </div>
        ))}
      </div>
    );
  }

  it('lays the same page out again when something above the rows changes', () => {
    const { rerender } = render(<Laid layoutKey="" extra={0} />);
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
    rerender(<Laid layoutKey="notice" extra={50} />);
    expect(shownKeys()).toEqual(['r0', 'r1']);
  });
});

describe('rows that join while paging (spec 116)', () => {
  const shown = () =>
    [...screen.getByTestId('list').querySelectorAll(`[${BLOCK_ATTR}]`)].map((e) => e.textContent);
  const press = (name: string) => act(() => void fireEvent.click(screen.getByText(name)));

  it('takes a new row onto page 1', () => {
    const { rerender } = render(<Harness rows={rows(9)} />);
    expect(shown()).toEqual(['r0', 'r1', 'r2']);
    rerender(<Harness rows={[{ key: 'new', h: 100 }, ...rows(9)]} />);
    expect(shown()).toEqual(['new', 'r0', 'r1']);
  });

  it('leaves a later page as it is, and pages back to the newest row', () => {
    const { rerender } = render(<Harness rows={rows(9)} />);
    press('next');
    press('next');
    expect(shown()).toEqual(['r6', 'r7', 'r8']);
    rerender(
      <Harness
        rows={[{ key: 'new', h: 100 }, ...rows(7), { key: 'mid', h: 100 }, ...rows(2, 100, 7)]}
      />,
    );
    expect(shown()).toEqual(['r6', 'r7', 'r8']);
    expect(screen.getByTestId('state').textContent).toMatch(/^3\|/);
    press('prev');
    press('prev');
    expect(shown()).toEqual(['new', 'r0', 'r1']);
  });
});

describe('useFeedPager: turning to a row (spec 137)', () => {
  const go = (key: string) => {
    fireEvent.change(screen.getByLabelText('row'), { target: { value: key } });
    fireEvent.click(screen.getByText('go'));
  };

  it('turns forward to the page that holds the row, with the pages before it behind', () => {
    render(<Harness rows={rows(10)} />);
    go('r7');
    expect(shownKeys()).toEqual(['r6', 'r7', 'r8']);
    expect(state()).toBe('3|true|true|false');
    fireEvent.click(screen.getByText('prev'));
    expect(shownKeys()).toEqual(['r3', 'r4', 'r5']);
    fireEvent.click(screen.getByText('prev'));
    expect(state()).toBe('1|false|true|false');
  });

  it('turns back to the page that held the row', () => {
    render(<Harness rows={rows(10)} />);
    go('r9');
    expect(state()).toBe('4|true|false|false');
    go('r4');
    expect(shownKeys()).toEqual(['r3', 'r4', 'r5']);
    expect(state()).toBe('2|true|true|false');
    go('r0');
    expect(shownKeys()).toEqual(['r0', 'r1', 'r2']);
    expect(state()).toBe('1|false|true|false');
  });

  it('stays on this page for a row that is on it or not in the feed', () => {
    render(<Harness rows={rows(10)} />);
    go('r2');
    go('gone');
    expect(state()).toBe('1|false|true|false');
  });

  it('goes on past the rows measured at once', () => {
    render(<Harness rows={rows(MEASURE_ROWS * 2 + 10)} />);
    go(`r${MEASURE_ROWS * 2 + 4}`);
    expect(shownKeys()).toContain(`r${MEASURE_ROWS * 2 + 4}`);
    expect(shownKeys()).toHaveLength(3);
  });

  it('goes on when every measured row fits on one page', () => {
    pageHeight = 100000;
    render(<Harness rows={rows(MEASURE_ROWS + 5, 10)} />);
    fireEvent.click(screen.getByText('next'));
    fireEvent.click(screen.getByText('prev'));
    go(`r${MEASURE_ROWS + 2}`);
    expect(shownKeys()).toEqual(rows(5, 10, MEASURE_ROWS).map((r) => r.key));
    expect(state()).toBe('2|true|false|false');
  });
});
