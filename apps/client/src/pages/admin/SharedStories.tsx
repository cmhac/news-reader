import { Button } from '@news-reader/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  SHARE_MINIMUMS,
  type AdminOutlet,
  type SharedCount,
  type SharedMode,
  type AdminSharedStory,
} from '../../data/adminApi';
import type { ReadyState } from '../../shell/AppContext';
import type { AdminStore, Loaded } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { when } from '../sources/when';
import { ConfirmSheet } from './ConfirmSheet';
import { Failed } from './Failed';
import { storiesADay } from './format';
import { OutletPage } from './OutletPage';

const MODES: { id: SharedMode; label: string; about: string }[] = [
  { id: 'off', label: 'Off', about: 'Only its own accounts add stories' },
  { id: 'trial', label: 'Trial', about: 'Counts shares, but adds nothing to the feed' },
  { id: 'on', label: 'On', about: 'Adds stories to the feed of everyone who follows it' },
];

/** Stories shown before Show more, and added by each press. */
const PAGE = 20;
/** The most stories the server lists. */
const MOST = 200;
/** How long after a trial starts it may still be waiting for its first count. */
const FIRST_COUNT = 20 * 60_000;

interface Shares {
  counts: SharedCount[];
  stories: AdminSharedStory[];
}

function emptyText(outlet: AdminOutlet, now: Date): string {
  if (outlet.sharedLinks === 'on') return 'No stories added yet';
  const since = outlet.sharedSince === null ? now.getTime() : Date.parse(outlet.sharedSince);
  return now.getTime() - since < FIRST_COUNT
    ? 'No stories yet. The first count takes about 10 minutes.'
    : `No story reached ${outlet.shareMinimum} people in the past 7 days`;
}

function Screen({
  app,
  store,
  outlet,
}: {
  app: ReadyState;
  store: AdminStore;
  outlet: AdminOutlet;
}) {
  const api = app.adminApi;
  const { id, sharedLinks, shareMinimum } = outlet;
  // What was just chosen shows at once, while it is being saved.
  const [asked, setAsked] = useState<{ mode: SharedMode; minimum: number } | null>(null);
  const { mode, minimum } = asked ?? { mode: sharedLinks, minimum: shareMinimum };
  const [shares, setShares] = useState<Loaded<Shares>>(null);
  const [showing, setShowing] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [removing, setRemoving] = useState<AdminSharedStory | null>(null);
  const [sheetProblem, setSheetProblem] = useState<string | null>(null);
  const latest = useRef(0);
  const now = new Date();

  const load = useCallback(async () => {
    const turn = ++latest.current;
    if (sharedLinks === 'off') return;
    try {
      const [counts, stories] = await Promise.all([
        api.sharedCounts(id),
        api.sharedStories(id, shareMinimum),
      ]);
      if (turn === latest.current) setShares({ counts, stories });
    } catch {
      if (turn === latest.current) setShares('error');
    }
  }, [api, id, sharedLinks, shareMinimum]);
  useEffect(() => {
    void load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  const save = async (nextMode: SharedMode, nextMinimum: number) => {
    setBusy(true);
    setProblem(null);
    setAsked({ mode: nextMode, minimum: nextMinimum });
    try {
      await api.setSharedLinks(id, nextMode, nextMinimum);
      setShowing(PAGE);
      await store.loadCatalogue();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setAsked(null);
      setBusy(false);
    }
  };
  const remove = async (story: AdminSharedStory) => {
    setBusy(true);
    setSheetProblem(null);
    try {
      await api.removeSharedStory(story.id);
      setRemoving(null);
      store.say('Story removed');
      await load();
    } catch (error) {
      setSheetProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const found = shares !== null && shares !== 'error' ? shares : null;
  // A higher minimum shortens the list at once; a lower one waits for the server's.
  const stories = found?.stories.filter((s) => s.state === 'added' || s.people >= minimum) ?? [];
  // The list stops at the server's limit, but a trial's count of the week doesn't.
  const total =
    mode === 'trial'
      ? found?.counts.find((c) => c.minimum === minimum)?.stories
      : found && stories.length;
  const heading = mode === 'trial' ? 'Would be added' : 'Added';
  return (
    <div className="nr-admin-form">
      <Link to={`/admin/outlets/${id}`} className="nr-back">
        ‹ {outlet.name}
      </Link>
      <h2 className="nr-page__title">Shared links</h2>
      <div className="nr-segments nr-admin-modes" role="group" aria-label="Shared links">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className="nr-segments__tab"
            aria-pressed={m.id === mode}
            disabled={busy}
            onClick={() => {
              if (m.id !== mode) void save(m.id, minimum);
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="nr-text" role="status">
        {MODES.find((m) => m.id === mode)?.about}
      </p>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
      {mode === 'off' ? null : (
        <>
          <fieldset className="nr-admin-radios">
            <legend className="nr-field">People who must share a story</legend>
            {SHARE_MINIMUMS.map((n) => {
              const count = found?.counts.find((c) => c.minimum === n);
              return (
                <label key={n} className="nr-admin-radio nr-admin-radio--line">
                  <input
                    type="radio"
                    name="nr-share-minimum"
                    checked={n === minimum}
                    disabled={busy}
                    onChange={() => void save(mode, n)}
                  />
                  {n} people
                  {count ? (
                    <span className="nr-admin-radio__side">{storiesADay(count.perDay)}</span>
                  ) : null}
                </label>
              );
            })}
          </fieldset>
          <section className="nr-admin-section" aria-labelledby="nr-shared-stories">
            <h3 className="nr-label nr-admin__rule" id="nr-shared-stories">
              {total == null
                ? heading
                : `${heading} · ${mode === 'on' && total >= MOST ? `last ${MOST}` : total}`}
            </h3>
            {shares === null ? <FeedSkeleton /> : null}
            {shares === 'error' ? (
              <Failed
                what="shared links"
                onRetry={() => {
                  setShares(null);
                  void load();
                }}
              />
            ) : null}
            {found && stories.length === 0 ? (
              <p className="nr-text">{emptyText(outlet, now)}</p>
            ) : null}
            {stories.length > 0 ? (
              <ul className="nr-admin-headlines">
                {stories.slice(0, showing).map((story) => (
                  <li key={story.id} className="nr-admin-line">
                    <span className="nr-admin-line__text">
                      <span className="nr-admin-headlines__title">{story.title}</span>
                      <span className="nr-admin-row__meta">
                        {story.people} people · {when(story.firstSharedAt, now)}
                      </span>
                    </span>
                    {story.state === 'added' ? (
                      <Button
                        aria-label={`Remove ${story.title}`}
                        disabled={busy}
                        onClick={() => {
                          setSheetProblem(null);
                          setRemoving(story);
                        }}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {stories.length > showing ? (
              <div className="nr-actions">
                <Button onClick={() => setShowing((n) => n + PAGE)}>Show more</Button>
              </div>
            ) : null}
          </section>
        </>
      )}
      {removing ? (
        <ConfirmSheet
          title="Remove this story?"
          confirmLabel="Remove story"
          busy={busy}
          problem={sheetProblem}
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(null)}
        >
          <p className="nr-admin-sheet__subject">{removing.title}</p>
          This deletes it for every reader. It comes back only if {outlet.name} posts it.
        </ConfirmSheet>
      ) : null}
    </div>
  );
}

/** Shared links for one outlet: off, trial or on, how many people it takes, and the stories
 * (spec 124 US3 to US5). */
export function SharedStories({
  app,
  store,
  id,
}: {
  app: ReadyState;
  store: AdminStore;
  id: string;
}) {
  return (
    <OutletPage store={store} id={id}>
      {(outlet) => <Screen key={outlet.id} app={app} store={store} outlet={outlet} />}
    </OutletPage>
  );
}
