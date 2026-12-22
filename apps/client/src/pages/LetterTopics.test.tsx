import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { demoShareApi } from '../data/shareApi';
import { elementWithText } from '../feed/findInLetter';
import { Letter } from './Letter';

// Spec 113: Wrong topic… in the letter's ⋯ menu (FR-018), and opening at a section (FR-019, FR-028).
vi.mock('../ereader/letterPages', async (actual) => {
  const real = await actual<typeof import('../ereader/letterPages')>();
  return { ...real, layOutPages: vi.fn(() => ({ total: 3, width: 400 })), showPage: vi.fn() };
});

const NOW = new Date('2026-12-10T19:00:00Z');

class FakeImage {
  onload: (() => void) | null = null;
  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

async function show(over: { startAt?: string | null; paged?: boolean; onWrongTopic?: () => void }) {
  const feed = demoFeedApi(NOW);
  const entry = (await feed.entry('demo-letter-1')) ?? undefined;
  const props = {
    id: 'demo-letter-1',
    api: feed,
    senders: demoNewsletterApi(NOW),
    shares: demoShareApi(feed),
    entry,
    wide: false,
    onBack: () => undefined,
    onMarkRead: () => undefined,
    onStopped: () => undefined,
    kind: 'browser' as const,
  };
  const view = render(<Letter {...props} {...over} />);
  return { ...view, props };
}

/** jsdom does not load srcdoc: fill the final frame's document and say it loaded. */
async function load(html: string) {
  await waitFor(() =>
    expect(screen.getByTitle(/^Newsletter:/).getAttribute('srcdoc') ?? '').not.toContain(
      'Remote image hidden',
    ),
  );
  const frame = screen.getByTitle(/^Newsletter:/) as HTMLIFrameElement;
  const doc = frame.contentDocument!;
  doc.body.innerHTML = html;
  const target = doc.querySelector('#target') as HTMLElement | null;
  const scroll = vi.fn();
  if (target) target.scrollIntoView = scroll;
  await act(async () => fireEvent.load(frame));
  return { doc, scroll };
}

const HTML =
  '<div><p>Opening note.</p><section><h2>Bus   lanes</h2><p id="target">A link inside the email, read on.</p></section></div>';

describe('Letter topics (spec 113)', () => {
  it('offers Wrong topic… in the ⋯ menu only when the host gives it', async () => {
    const onWrongTopic = vi.fn();
    const { rerender, props } = await show({});
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Wrong topic…' })).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    rerender(<Letter {...props} onWrongTopic={onWrongTopic} />);
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Wrong topic…' }));
    expect(onWrongTopic).toHaveBeenCalledOnce();
  });

  it('starts at the section with the given opening words, once', async () => {
    await show({ startAt: 'a link inside  the email' });
    const { scroll } = await load(HTML);
    expect(scroll).toHaveBeenCalledWith({ block: 'start', inline: 'nearest' });
    await act(async () => fireEvent.load(screen.getByTitle(/^Newsletter:/)));
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('starts there when the words arrive after the letter loaded', async () => {
    const { rerender, props } = await show({});
    const { scroll } = await load(HTML);
    expect(scroll).not.toHaveBeenCalled();
    rerender(<Letter {...props} startAt="A link inside the email" />);
    expect(scroll).toHaveBeenCalledOnce();
  });

  it('turns to the page holding the section in E-reader, and stays put when the words are gone', async () => {
    await show({ startAt: 'A link inside the email', paged: true });
    await load(HTML);
    expect(screen.getByText(/^Page 1 of 3$/)).toBeInTheDocument();
    const missing = await show({ startAt: 'Words that are not there' });
    expect(missing.container).toBeTruthy();
  });
});

describe('elementWithText (spec 113)', () => {
  it('finds the smallest element holding the words, and nothing for empty words', () => {
    const doc = document.implementation.createHTMLDocument('t');
    doc.body.innerHTML = HTML;
    expect(elementWithText(doc, 'A link inside the email')?.id).toBe('target');
    expect(elementWithText(doc, '   ')).toBeNull();
    expect(elementWithText(doc, 'nowhere')).toBeNull();
  });
});
