import { Button } from '@news-reader/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  SHARE_MINIMUMS,
  type AdminOutlet,
  type SharedCount,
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

/** Stories shown before Show more, and added by each press. */
const PAGE = 20;
/** The most stories the server lists. */
const MOST = 200;

interface Shares {
  counts: SharedCount[];
  stories: AdminSharedStory[];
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
  const { id } = outlet;
  // What was just chosen shows at once, while it is being saved.
  const [asked, setAsked] = useState<number | null>(null);
  const minimum = asked ?? outlet.shareMinimum;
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
    try {
      const [counts, stories] = await Promise.all([api.sharedCounts(id), api.sharedStories(id)]);
      if (turn === latest.current) setShares({ counts, stories });
    } catch {
      if (turn === latest.current) setShares('error');
    }
  }, [api, id]);
  useEffect(() => {
    void load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  const save = async (people: number) => {
    setBusy(true);
    setProblem(null);
    setAsked(people);
    try {
      await api.setShareMinimum(id, people);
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
  const stories = found?.stories ?? [];
  return (
    <div className="nr-admin-form">
      <Link to={`/admin/outlets/${id}`} className="nr-back">
        ‹ {outlet.name}
      </Link>
      <h2 className="nr-page__title">Shared links</h2>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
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
                onChange={() => void save(n)}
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
          {found ? `Added · ${stories.length >= MOST ? `last ${MOST}` : stories.length}` : 'Added'}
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
        {found && stories.length === 0 ? <p className="nr-text">No stories added yet</p> : null}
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

/** Shared links for one outlet: how many people it takes, and the stories they added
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
