import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { Sender, SenderPreview } from '../data/sendersApi';
import { PREVIEWS_INTRO, useSenderPreviews, type PreviewLinks } from './SenderPreviews';

const openLink = vi.hoisted(() => vi.fn(async () => true));
vi.mock('../native/openLink', () => ({ openLink }));
const shows = vi.hoisted(() => ({ value: true }));
vi.mock('./gmailMessageLink', async (real) => ({
  ...(await real<typeof import('./gmailMessageLink')>()),
  showsPreviewLinks: () => shows.value,
}));

const sender: Sender = {
  id: 's1',
  address: 'news@letters.example.test',
  display_name: 'Morning Letter',
  detected_as: 'other',
  status: 'pending',
  first_seen_at: '2026-12-10T00:00:00Z',
  decided_at: null,
  always_load_remote_images: false,
};

const NOW = new Date('2026-12-12T12:00:00Z');
const preview = (i: number, over: Partial<SenderPreview> = {}): SenderPreview => ({
  id: `p${i}`,
  subject: `Subject ${i}`,
  snippet: `First line ${i}`,
  received_at: new Date(NOW.getTime() - i * 3_600_000).toISOString(),
  message_id: `m${i}`,
  ...over,
});

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

function SenderPreviews(props: {
  sender: Sender;
  load: (id: string) => Promise<SenderPreview[]>;
  links?: PreviewLinks;
}) {
  const { caret, panel } = useSenderPreviews(props.sender, props.load, props.links);
  return (
    <>
      {caret}
      {panel}
    </>
  );
}

const ACCOUNT = 'reader@example.test';

const show = (
  load: (id: string) => Promise<SenderPreview[]>,
  links: PreviewLinks = { account: ACCOUNT },
) =>
  render(
    <ul>
      <li>
        <SenderPreviews sender={sender} load={load} links={links} />
      </li>
    </ul>,
  );

const caret = () => screen.getByRole('button', { name: 'Recent emails from Morning Letter' });

describe('SenderPreviews', () => {
  it('starts closed and loads nothing until opened', () => {
    const load = vi.fn(async () => []);
    show(load);
    expect(caret()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(PREVIEWS_INTRO)).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('opens the list: intro, loading, then subject, time and first line, newest first', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    onTestFinished(() => void vi.useRealTimers());
    const wait = deferred<SenderPreview[]>();
    const load = vi.fn(() => wait.promise);
    show(load);
    fireEvent.click(caret());
    expect(caret()).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(caret().getAttribute('aria-controls')!)).toHaveTextContent(
      PREVIEWS_INTRO,
    );
    expect(screen.getByRole('status', { name: 'Loading recent emails' })).toBeInTheDocument();
    wait.resolve([preview(1), preview(2, { subject: '  ', snippet: '' }), preview(3)]);
    const list = await screen.findByRole('list', { name: 'Recent emails' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Subject 1');
    expect(items[0]).toHaveTextContent('1 hour ago');
    expect(items[0]).toHaveTextContent('First line 1');
    expect(items[1]).toHaveTextContent('(no subject)');
    expect(items[1]?.querySelector('.nr-preview__snippet')).toBeNull();
    expect(load).toHaveBeenCalledWith('s1');
  });

  it('loads once: closing and opening again keeps the list', async () => {
    const load = vi.fn(async () => [preview(1)]);
    show(load);
    fireEvent.click(caret());
    await screen.findByRole('list', { name: 'Recent emails' });
    fireEvent.click(caret());
    expect(caret()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('list', { name: 'Recent emails' })).toBeNull();
    fireEvent.click(caret());
    expect(screen.getByRole('list', { name: 'Recent emails' })).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('says when there are no recent emails yet', async () => {
    show(async () => []);
    fireEvent.click(caret());
    expect(await screen.findByText('No recent emails to show yet.')).toBeVisible();
  });

  it('says when they did not load, and Try again loads them', async () => {
    const load = vi
      .fn<(id: string) => Promise<SenderPreview[]>>()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce([preview(1)]);
    show(load);
    fireEvent.click(caret());
    expect(await screen.findByText('Recent emails did not load.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('list', { name: 'Recent emails' })).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('opens two senders’ lists independently', async () => {
    const other = { ...sender, id: 's2', display_name: 'Evening Letter' };
    render(
      <ul>
        <li>
          <SenderPreviews sender={sender} load={async () => [preview(1)]} />
        </li>
        <li>
          <SenderPreviews sender={other} load={async () => []} />
        </li>
      </ul>,
    );
    fireEvent.click(caret());
    fireEvent.click(screen.getByRole('button', { name: 'Recent emails from Evening Letter' }));
    expect(await screen.findByRole('list', { name: 'Recent emails' })).toBeInTheDocument();
    expect(await screen.findByText('No recent emails to show yet.')).toBeVisible();
    expect(screen.getAllByText(PREVIEWS_INTRO)).toHaveLength(2);
  });

  it('gives every preview an Open in Gmail link to that email in the connected account', async () => {
    openLink.mockClear();
    show(async () => [preview(1), preview(2, { subject: ' ', snippet: '' }), preview(3)]);
    fireEvent.click(caret());
    const list = await screen.findByRole('list', { name: 'Recent emails' });
    const links = within(list).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('aria-label'))).toEqual([
      'Open in Gmail: Subject 1',
      'Open in Gmail: (no subject)',
      'Open in Gmail: Subject 3',
    ]);
    expect(links[0]).toHaveTextContent('Open in Gmail');
    expect(links[0]).toHaveAttribute(
      'href',
      'https://mail.google.com/mail/?authuser=reader%40example.test#all/m1',
    );
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
    // A preview with no first line still has its link, on the same row.
    expect(links[1]?.closest('.nr-preview__line')).not.toBeNull();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    links[2]!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(openLink).toHaveBeenCalledWith(
      'https://mail.google.com/mail/?authuser=reader%40example.test#all/m3',
    );
  });

  it('keeps the rest of a preview plain text', async () => {
    show(async () => [preview(1)]);
    fireEvent.click(caret());
    const item = within(await screen.findByRole('list', { name: 'Recent emails' })).getByRole(
      'listitem',
    );
    expect(within(item).getAllByRole('link')).toHaveLength(1);
    expect(within(item).queryByRole('button')).toBeNull();
  });

  it('leaves the link out without a connected account or a message id', async () => {
    show(async () => [preview(1)], { account: null });
    fireEvent.click(caret());
    await screen.findByRole('list', { name: 'Recent emails' });
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('leaves the link out for a preview with no message id', async () => {
    show(async () => [preview(1, { message_id: '' }), preview(2)]);
    fireEvent.click(caret());
    const list = await screen.findByRole('list', { name: 'Recent emails' });
    expect(within(list).getAllByRole('link')).toHaveLength(1);
  });

  it('shows no links on phones (clarify Q1 B)', async () => {
    show(async () => [preview(1), preview(2)], { account: ACCOUNT, show: false });
    fireEvent.click(caret());
    const list = await screen.findByRole('list', { name: 'Recent emails' });
    expect(within(list).queryByRole('link')).toBeNull();
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('First line 1');
  });

  it('asks the device whether to show links when not told', async () => {
    shows.value = false;
    onTestFinished(() => void (shows.value = true));
    show(async () => [preview(1)], { account: ACCOUNT });
    fireEvent.click(caret());
    await screen.findByRole('list', { name: 'Recent emails' });
    expect(screen.queryByRole('link')).toBeNull();
  });
});
