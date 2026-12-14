import { useEffect, type ReactNode } from 'react';
import '../fonts.css';
import '../tokens/tokens.css';
import { Button } from '../components/Button/Button';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { ErrorState } from '../components/ErrorState/ErrorState';
import { FeedItem } from '../components/FeedItem/FeedItem';
import { NavSidebar } from '../components/NavSidebar/NavSidebar';
import { NavTabs } from '../components/NavTabs/NavTabs';
import { RadioRow } from '../components/RadioRow/RadioRow';
import { SignInPanel } from '../components/SignInPanel/SignInPanel';
import { SourceRow } from '../components/SourceRow/SourceRow';
import { Switch } from '../components/Switch/Switch';
import { LetterFrame, type LetterFrameProps } from '../components/LetterFrame/LetterFrame';
import type { ActionMenuProps } from '../components/ActionMenu/ActionMenu';
import {
  LinkOffIcon,
  MailOpenIcon,
  MailUnreadIcon,
  Share,
  StopFollowingIcon,
} from '../components/icons';
import { applyMode, readMode } from '../tokens/mode';
import {
  atlantic,
  bluesky,
  feed,
  longOne,
  noop,
  npr,
  platformer,
  post,
  rtl,
  signInStates,
  sources,
  wsj,
} from './fixtures';
import { NewsletterPage } from './Publisher';
import { SampleScreen } from './SampleScreen';
import './snapshots.css';

const Section = ({
  label,
  children,
  wide,
  padded,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
  padded?: boolean;
}) => (
  <section className="nr-snap__section" aria-label={label}>
    <p className="nr-snap__label">{label}</p>
    <div
      className={`nr-snap__box${wide ? ' nr-snap__wide' : ''}${padded ? ' nr-snap__padded' : ''}`}
    >
      {children}
    </div>
  </section>
);

/** The ⋯ menu of an open newsletter (spec 057), as the client builds it. */
const dots = ({ open = false, read = true, shared = false } = {}): ActionMenuProps => ({
  open,
  onOpenChange: noop,
  items: [
    read
      ? { label: 'Mark unread', icon: <MailUnreadIcon />, onSelect: noop }
      : { label: 'Mark read', icon: <MailOpenIcon />, onSelect: noop },
    { label: 'Stop following this newsletter', icon: <StopFollowingIcon />, onSelect: noop },
    ...(shared
      ? [
          { label: 'Share public link', icon: <Share />, onSelect: noop },
          { label: 'Stop sharing', icon: <LinkOffIcon />, onSelect: noop },
        ]
      : [{ label: 'Share', icon: <Share />, onSelect: noop }]),
  ],
});

const frame = (over: Partial<LetterFrameProps> & { children: ReactNode }): LetterFrameProps => ({
  sender: 'Platformer',
  onBackToFeed: noop,
  more: dots(),
  ...over,
});

const images = (state: 'prompting' | 'loaded' | 'always' | 'hidden' | 'notice', open = false) => ({
  state,
  sender: 'Platformer',
  open,
  onOpenChange: noop,
  onLoadImages: noop,
  onAlwaysForSender: noop,
  onStop: noop,
});

const pages: Record<string, { title: string; body: () => ReactNode }> = {
  'feed-item': {
    title: 'Feed item',
    body: () => (
      <>
        <Section label="Article lead, unread" padded>
          <FeedItem {...atlantic} onOpen={noop} />
        </Section>
        <Section label="Article compact, unread and read, and with no image" padded>
          <FeedItem {...post} onOpen={noop} />
          <FeedItem {...npr} onOpen={noop} />
          <FeedItem {...wsj} onOpen={noop} />
        </Section>
        <Section label="Newsletter, unread and read" padded>
          <FeedItem {...platformer} onOpen={noop} />
          <FeedItem {...platformer} read time="9:02a" onOpen={noop} />
        </Section>
        <Section label="Bluesky, unread and read" padded>
          <FeedItem {...bluesky} onOpen={noop} />
          <FeedItem {...bluesky} read time="8:40a" onOpen={noop} />
        </Section>
        <Section label="Long headline and long source name" padded>
          <FeedItem {...longOne} onOpen={noop} />
        </Section>
        <Section label="Right-to-left headline" padded>
          <FeedItem {...rtl} dir="rtl" onOpen={noop} />
        </Section>
      </>
    ),
  },
  'letter-frame': {
    title: 'Newsletter frame',
    body: () => (
      <>
        <Section label="Phone: images hidden, the banner under the bar (spec 047)">
          <LetterFrame {...frame({ images: images('prompting'), children: <NewsletterPage /> })} />
        </Section>
        <Section label="Phone: images menu open, loaded for this newsletter">
          <LetterFrame
            {...frame({
              images: images('loaded', true),
              children: <NewsletterPage headline="What the transit map leaves out" />,
            })}
          />
        </Section>
        <Section label="Phone: images menu open, sender set to always">
          <LetterFrame
            {...frame({
              images: images('always', true),
              children: <NewsletterPage headline="What the transit map leaves out" />,
            })}
          />
        </Section>
        <Section label="Phone: long sender name, a message under the bar">
          <LetterFrame
            {...frame({
              sender: 'The Very Long Name of a Weekly Regional Policy Newsletter',
              images: images('loaded'),
              notices: (
                <p role="status" className="nr-snap__notice">
                  That setting was not saved. Try again; images load for this newsletter only.
                </p>
              ),
              children: <NewsletterPage />,
            })}
          />
        </Section>
        <Section label="Phone: ⋯ menu open on a read newsletter (spec 057)">
          <LetterFrame
            {...frame({
              images: images('loaded'),
              more: dots({ open: true }),
              children: <NewsletterPage headline="What the transit map leaves out" />,
            })}
          />
        </Section>
        <Section label="Phone: ⋯ menu open, unread and already shared (spec 057)">
          <LetterFrame
            {...frame({
              more: dots({ open: true, read: false, shared: true }),
              children: <NewsletterPage headline="What the transit map leaves out" />,
            })}
          />
        </Section>
        {/* One banner per page: its region name must stay unique (axe landmark-unique). The
            desktop banner is checked on /feed/letter at 1280 px. */}
        <Section label="Desktop: one toolbar with the ⋯ menu open (spec 057)" wide>
          <LetterFrame
            {...frame({
              layout: 'toolbar',
              images: images('loaded'),
              more: dots({ open: true }),
              children: <NewsletterPage headline="What the transit map leaves out" />,
            })}
          />
        </Section>
        <Section label="Desktop: one toolbar with the images menu open" wide>
          <LetterFrame
            {...frame({
              layout: 'toolbar',
              images: images('always', true),
              children: <NewsletterPage headline="What the transit map leaves out" />,
            })}
          />
        </Section>
      </>
    ),
  },
  nav: {
    title: 'Navigation',
    body: () => (
      <>
        <Section label="Bottom tabs (phone)">
          <NavTabs active="feed" onChange={noop} label="Main, tabs" />
        </Section>
        <Section label="Bottom tabs with a count on Sources (phone)">
          <NavTabs
            active="sources"
            onChange={noop}
            label="Main, tabs with a count"
            badges={{ sources: 92 }}
            badgeLabel={(_p, n) => `${n} senders waiting`}
          />
        </Section>
        <Section label="Sidebar with a count on Sources (desktop)">
          <NavSidebar
            active="feed"
            onChange={noop}
            label="Main, sidebar with a count"
            badges={{ sources: 120 }}
            badgeLabel={(_p, n) => `${n} senders waiting`}
          />
        </Section>
        <Section label="Sidebar with source filter (desktop)">
          <NavSidebar active="sources" onChange={noop} label="Main, sidebar">
            {sources.map((s) => (
              <SourceRow key={s.name} {...s} onToggle={noop} />
            ))}
          </NavSidebar>
        </Section>
      </>
    ),
  },
  'source-row': {
    title: 'Source rows',
    body: () => (
      <Section label="Sources">
        {sources.map((s) => (
          <SourceRow key={s.name} {...s} onToggle={noop} />
        ))}
      </Section>
    ),
  },
  switch: {
    title: 'Switch',
    body: () => (
      <Section label="On, off, and disabled while saving" padded>
        <Switch label="Show Chicago Tribune in your feed" checked onChange={noop} />
        <Switch label="Show Tampa Bay Times in your feed" checked={false} onChange={noop} />
        <Switch label="Show Newsday in your feed" checked disabled onChange={noop} />
      </Section>
    ),
  },
  'radio-row': {
    title: 'Radio rows',
    body: () => (
      <Section label="Display mode" padded>
        <div role="radiogroup" aria-label="Display mode">
          <RadioRow
            name="mode"
            value="system"
            checked={false}
            onChange={noop}
            title="Follow device"
            description="Light or dark, as the device is set"
          />
          <RadioRow
            name="mode"
            value="light"
            checked
            onChange={noop}
            title="Light"
            description="Paper grey ground"
          />
          <RadioRow name="mode" value="eink" checked={false} onChange={noop} title="E-ink" />
        </div>
      </Section>
    ),
  },
  states: {
    title: 'Empty and error states',
    body: () => (
      <>
        <Section label="Empty">
          <EmptyState
            title="That is everything."
            body="Nothing has come in since 2:41 PM. Pull down to check again, or filter by a different source."
            actions={
              <>
                <Button variant="primary">Check now</Button>
                <Button>All sources</Button>
              </>
            }
          />
        </Section>
        <Section label="Error, inline">
          <ErrorState
            tone="inline"
            title="The Wall Street Journal did not answer."
            body="Last good check was 1:12 PM. Everything else is current."
            actions={
              <>
                <Button variant="primary">Try again</Button>
                <Button>Details</Button>
              </>
            }
          />
        </Section>
        <Section label="Error, page">
          <ErrorState
            title="You are offline."
            body="The 40 items already on this device still open. New ones arrive when the connection comes back."
          />
        </Section>
      </>
    ),
  },
  'sample-screen': {
    title: 'Sample screen (built only from the system)',
    body: () => (
      <div className="nr-snap__wide">
        <SampleScreen />
      </div>
    ),
  },
  feed: {
    title: 'Feed list',
    body: () => (
      <Section label="Lead, unread and read, yesterday" padded>
        {feed.map((item) => (
          <FeedItem key={item.headline} {...item} onOpen={noop} />
        ))}
      </Section>
    ),
  },
  'sign-in': {
    title: 'Sign-in block (every state)',
    body: () => (
      <>
        {signInStates.map(([label, state]) => (
          <Section key={label} label={label} padded>
            <div className="nr-snap__signin">
              <SignInPanel
                {...state}
                onGoogle={noop}
                onEmailChange={noop}
                onSend={noop}
                onSendAgain={noop}
                onChangeEmail={noop}
                onCodeChange={noop}
                onVerify={noop}
                onCancelGoogle={state.phase === 'browser' ? noop : undefined}
              />
            </div>
          </Section>
        ))}
      </>
    ),
  },
};

/** Snapshot pages for every component, in the mode given by ?mode= (light, dark or e-ink). */
export default function SnapshotApp() {
  const name = window.location.pathname.replace(/^\/__ui\//, '').replace(/\/$/, '');
  const mode = readMode(window.location.search);
  useEffect(() => {
    applyMode(document.documentElement, mode);
  }, [mode]);
  const page = pages[name];
  if (!page) {
    return (
      <main className="nr-snap">
        <h1>Design system snapshots</h1>
        <ul>
          {Object.entries(pages).map(([key, p]) => (
            <li key={key}>
              <a href={`/__ui/${key}${window.location.search}`}>{p.title}</a>
            </li>
          ))}
        </ul>
      </main>
    );
  }
  return (
    <main className="nr-snap">
      <h1>{page.title}</h1>
      {page.body()}
    </main>
  );
}
