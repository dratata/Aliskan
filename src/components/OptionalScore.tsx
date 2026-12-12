import { Field } from "./UI";

export function OptionalScore({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (score: string) => void;
}) {
  return (
    <Field label={label}>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Değerlendirmedim</option>
        {Array.from({ length: 11 }, (_, n) => (
          <option key={n} value={n}>{n} / 10</option>
        ))}
      </select>
    </Field>
  );
}
