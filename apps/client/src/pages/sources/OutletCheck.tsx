/** An outlet's "in my feed" checkbox (spec 062), on Sources and in setup. A real checkbox, styled. */
export function OutletCheck({
  name,
  checked,
  disabled = false,
  onChange,
}: {
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <input
      type="checkbox"
      className="nr-check"
      aria-label={`${name} in your feed`}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
    />
  );
}
