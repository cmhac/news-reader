import './SourceLabel.css';

export interface SourceLabelProps {
  source: string;
  /** Lower-case detail after the name, such as "· 9 min". */
  suffix?: string;
}

export function SourceLabel({ source, suffix }: SourceLabelProps) {
  return (
    <span className="nr-source">
      {source}
      {suffix ? <span className="nr-source__suffix"> {suffix}</span> : null}
    </span>
  );
}
