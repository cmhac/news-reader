import type { ShortTopic } from '../../topics/shortTopics';

/** Step 3: topics to follow, none ticked for a new reader (spec 121 FR-016). */
export function StepTopics({
  topics,
  followed,
  onToggle,
}: {
  topics: readonly Pick<ShortTopic, 'id' | 'name'>[];
  /** Null until loaded. */
  followed: readonly string[] | null;
  onToggle: (topic: string) => void;
}) {
  return (
    <>
      <h1 className="nr-setup__title">Choose your topics</h1>
      <p className="nr-setup__dek">They come first in your topic bar</p>
      {followed === null ? (
        <div className="nr-skeleton__bar" aria-busy="true" aria-label="Loading topics" />
      ) : (
        <ul className="nr-setup__outlets">
          {topics.map(({ id, name }) => (
            <li key={id}>
              <label className="nr-setup__outlet">
                <input
                  type="checkbox"
                  className="nr-check"
                  checked={followed.includes(id)}
                  onChange={() => onToggle(id)}
                />
                <span className="nr-setup__outletname">{name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
