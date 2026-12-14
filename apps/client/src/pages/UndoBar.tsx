import { Button } from '@news-reader/ui';

/** A short bar offering to undo the last action, such as hiding an item (spec 043). */
export function UndoBar({ text, onUndo }: { text: string; onUndo: () => void }) {
  return (
    <div role="status" className="nr-undo">
      <span>{text}</span>
      <Button onClick={onUndo}>Undo</Button>
    </div>
  );
}
