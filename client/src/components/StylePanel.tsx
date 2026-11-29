import type { CSSProperties } from "react";
import type { FillMode, Style } from "../board/shapes";
import { TrashIcon } from "./Icons";

const COLORS = ["#1f2937", "#e5484d", "#f76b15", "#ffb224", "#30a46c", "#0090ff", "#6e56cf", "#d6409f"];
const WIDTHS = [
  { value: 2, label: "Thin" },
  { value: 4, label: "Medium" },
  { value: 8, label: "Bold" },
];
const FILLS: { value: FillMode; label: string }[] = [
  { value: "none", label: "No fill" },
  { value: "tint", label: "Tinted fill" },
  { value: "solid", label: "Solid fill" },
];

interface Props {
  style: Style;
  onChange: (patch: Partial<Style>) => void;
  hasSelection: boolean;
  onDelete: () => void;
}

export default function StylePanel({ style, onChange, hasSelection, onDelete }: Props) {
  const isCustom = !COLORS.includes(style.stroke);

  return (
    <div className="style-panel panel" aria-label="Style">
      <div className="style-group" role="radiogroup" aria-label="Color">
        {COLORS.map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={style.stroke === c}
            aria-label={`Color ${c}`}
            className={`swatch${style.stroke === c ? " is-active" : ""}`}
            style={{ "--swatch": c } as CSSProperties}
            onClick={() => onChange({ stroke: c })}
          />
        ))}
        <label
          className={`swatch swatch--custom${isCustom ? " is-active" : ""}`}
          style={{ "--swatch": isCustom ? style.stroke : "transparent" } as CSSProperties}
          title="Custom color"
        >
          <input
            type="color"
            value={style.stroke}
            onChange={(e) => onChange({ stroke: e.target.value })}
            aria-label="Custom color"
          />
        </label>
      </div>

      <span className="style-divider" />

      <div className="style-group" role="radiogroup" aria-label="Stroke width">
        {WIDTHS.map((w) => (
          <button
            key={w.value}
            role="radio"
            aria-checked={style.width === w.value}
            aria-label={w.label}
            title={w.label}
            className={`chip${style.width === w.value ? " is-active" : ""}`}
            onClick={() => onChange({ width: w.value })}
          >
            <span className="width-dot" style={{ width: w.value + 4, height: w.value + 4 }} />
          </button>
        ))}
      </div>

      <span className="style-divider" />

      <div className="style-group" role="radiogroup" aria-label="Fill">
        {FILLS.map((f) => (
          <button
            key={f.value}
            role="radio"
            aria-checked={style.fill === f.value}
            aria-label={f.label}
            title={f.label}
            className={`chip${style.fill === f.value ? " is-active" : ""}`}
            onClick={() => onChange({ fill: f.value })}
          >
            <span
              className={`fill-preview fill-preview--${f.value}`}
              style={{ "--swatch": style.stroke } as CSSProperties}
            />
          </button>
        ))}
      </div>

      {hasSelection && (
        <>
          <span className="style-divider" />
          <button className="chip chip--danger" onClick={onDelete} aria-label="Delete selection" title="Delete (Del)">
            <TrashIcon width={18} height={18} />
          </button>
        </>
      )}
    </div>
  );
}
