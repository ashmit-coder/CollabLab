import { ComponentType, SVGProps, useEffect, useState } from "react";
import type { Tool } from "../board/shapes";
import {
  ClearIcon,
  EllipseIcon,
  EraserIcon,
  LineIcon,
  PenIcon,
  RectIcon,
  SelectIcon,
  TextIcon,
  TriangleIcon,
} from "./Icons";

const TOOLS: { tool: Tool; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { tool: "select", label: "Select", Icon: SelectIcon },
  { tool: "pen", label: "Pen", Icon: PenIcon },
  { tool: "eraser", label: "Eraser", Icon: EraserIcon },
  { tool: "rect", label: "Rectangle", Icon: RectIcon },
  { tool: "ellipse", label: "Ellipse", Icon: EllipseIcon },
  { tool: "triangle", label: "Triangle", Icon: TriangleIcon },
  { tool: "line", label: "Line", Icon: LineIcon },
  { tool: "text", label: "Text", Icon: TextIcon },
];

interface Props {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  onClear: () => void;
}

export default function Toolbar({ tool, onToolChange, onClear }: Props) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!confirmClear) return;
    const t = setTimeout(() => setConfirmClear(false), 3000);
    return () => clearTimeout(t);
  }, [confirmClear]);

  return (
    <nav className="toolbar panel" aria-label="Drawing tools">
      {TOOLS.map(({ tool: t, label, Icon }, i) => (
        <button
          key={t}
          className={`tool-btn${tool === t ? " is-active" : ""}`}
          onClick={() => onToolChange(t)}
          aria-pressed={tool === t}
          aria-label={label}
          data-tip={`${label}  ${i + 1}`}
        >
          <Icon />
        </button>
      ))}
      <span className="toolbar-divider" />
      <button
        className={`tool-btn tool-btn--danger${confirmClear ? " is-confirming" : ""}`}
        onClick={() => {
          if (confirmClear) {
            onClear();
            setConfirmClear(false);
          } else {
            setConfirmClear(true);
          }
        }}
        aria-label={confirmClear ? "Click again to clear the board for everyone" : "Clear board"}
        data-tip={confirmClear ? "Click again to clear for everyone" : "Clear board"}
      >
        <ClearIcon />
      </button>
    </nav>
  );
}
