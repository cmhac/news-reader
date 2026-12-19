import { Button } from '@news-reader/ui';
import { useEffect, useId, useRef, useState } from 'react';
import { CollectionNameTaken, NAME_MAX, checkName } from '../data/collectionsApi';

export const NAME_HINT = 'Up to 40 characters. Only you can see your collections.';
export const NAME_FAILED = 'Couldn’t save the name. Check your connection and try again.';

export interface CollectionNameProps {
  /** Rename shows the current name; New collection starts empty. */
  current?: { id: string; name: string };
  /** The reader's other collections, so a taken name is caught before saving. */
  others: readonly { id: string; name: string }[];
  /** Stores the name; rejects with CollectionNameTaken when the server finds it taken. */
  onSave: (name: string) => Promise<void>;
  onCancel: () => void;
}

/** The New collection and Rename collection sheet (spec 110 contracts/ui.md, name sheet). */
export function CollectionName({ current, others, onSave, onCancel }: CollectionNameProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(current?.name ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => input.current?.focus(), []);
  const rename = Boolean(current);
  const title = rename ? 'Rename collection' : 'New collection';

  const save = () => {
    const { name, error } = checkName(value, others, current?.id);
    if (error) {
      setProblem(error);
      return;
    }
    if (rename && name === current?.name) {
      onCancel();
      return;
    }
    setBusy(true);
    setProblem(null);
    onSave(name).then(
      () => setBusy(false),
      (failure: unknown) => {
        setBusy(false);
        setProblem(failure instanceof CollectionNameTaken ? failure.message : NAME_FAILED);
      },
    );
  };

  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onCancel} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <h2 className="nr-panel__title" id={`${id}-title`}>
          {title}
        </h2>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="nr-name-field">
            <label htmlFor={`${id}-name`}>Name</label>
            <input
              ref={input}
              id={`${id}-name`}
              maxLength={NAME_MAX}
              autoComplete="off"
              value={value}
              aria-describedby={`${id}-hint`}
              aria-invalid={problem ? true : undefined}
              onChange={(e) => {
                setValue(e.target.value);
                setProblem(null);
              }}
            />
            {problem ? (
              <small role="alert" id={`${id}-hint`}>
                {problem}
              </small>
            ) : (
              <small id={`${id}-hint`}>{NAME_HINT}</small>
            )}
          </div>
          <div className="nr-actions">
            <Button type="submit" variant="primary" disabled={busy || value.trim() === ''}>
              {rename ? 'Save name' : 'Create'}
            </Button>
            <Button onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
