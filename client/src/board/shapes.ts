import { fabric } from "fabric";
import { newObjectId } from "../lib/ids";
import type { BoardObject } from "../lib/protocol";

export type Tool = "select" | "pen" | "eraser" | "rect" | "ellipse" | "triangle" | "line" | "text";
export type ShapeTool = "rect" | "ellipse" | "triangle" | "line";
export type FillMode = "none" | "tint" | "solid";

export interface Style {
  stroke: string;
  fill: FillMode;
  width: number;
}

export const SHAPE_TOOLS: readonly Tool[] = ["rect", "ellipse", "triangle", "line"];
export const isShapeTool = (tool: Tool): tool is ShapeTool => SHAPE_TOOLS.includes(tool);

export const FONT_FAMILY = "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif";

type WithId = fabric.Object & { id?: string };

export function getId(obj: fabric.Object): string | undefined {
  return (obj as WithId).id;
}

export function setId(obj: fabric.Object, id = newObjectId()) {
  (obj as WithId).id = id;
  return id;
}

export function serialize(obj: fabric.Object): BoardObject {
  return obj.toObject(["id"]) as BoardObject;
}

export function fillColor(style: Style) {
  if (style.fill === "solid") return style.stroke;
  if (style.fill === "tint") return `${style.stroke}2e`; // ~18% alpha
  return "transparent";
}

const common: fabric.IObjectOptions = {
  strokeUniform: true,
  strokeLineJoin: "round",
  strokeLineCap: "round",
  objectCaching: false,
};

export function createShape(tool: ShapeTool, x: number, y: number, style: Style): fabric.Object {
  const base = { ...common, left: x, top: y, stroke: style.stroke, strokeWidth: style.width };
  let obj: fabric.Object;
  switch (tool) {
    case "rect":
      obj = new fabric.Rect({ ...base, width: 0, height: 0, rx: 6, ry: 6, fill: fillColor(style) });
      break;
    case "ellipse":
      obj = new fabric.Ellipse({ ...base, rx: 0, ry: 0, fill: fillColor(style) });
      break;
    case "triangle":
      obj = new fabric.Triangle({ ...base, width: 0, height: 0, fill: fillColor(style) });
      break;
    case "line":
      obj = new fabric.Line([x, y, x, y], { ...base, fill: style.stroke, padding: 6 });
      break;
  }
  setId(obj);
  return obj;
}

/** Resizes a shape that is being dragged out from (x0, y0) to (x, y). */
export function resizeShape(obj: fabric.Object, tool: ShapeTool, x0: number, y0: number, x: number, y: number) {
  if (tool === "line") {
    obj.set({ x2: x, y2: y } as Partial<fabric.Line>);
  } else {
    const left = Math.min(x0, x);
    const top = Math.min(y0, y);
    const width = Math.abs(x - x0);
    const height = Math.abs(y - y0);
    if (tool === "ellipse") {
      obj.set({ left, top, rx: width / 2, ry: height / 2 } as Partial<fabric.Ellipse>);
    } else {
      obj.set({ left, top, width, height });
    }
  }
  obj.setCoords();
}

/** Turns a click (no drag) into a reasonably sized default shape. */
export function applyDefaultSize(obj: fabric.Object, tool: ShapeTool, x: number, y: number) {
  if (tool === "line") resizeShape(obj, tool, x, y, x + 160, y);
  else resizeShape(obj, tool, x - 70, y - 50, x + 70, y + 50);
}

export function createText(x: number, y: number, style: Style) {
  const text = new fabric.Textbox("", {
    left: x,
    top: y - 14,
    width: 220,
    fontSize: 24,
    fontFamily: FONT_FAMILY,
    fill: style.stroke,
    objectCaching: false,
  });
  setId(text);
  return text;
}

/** Applies a style to an existing object, respecting what each object type supports. */
export function applyStyle(obj: fabric.Object, style: Style) {
  if (obj.type === "textbox" || obj.type === "i-text" || obj.type === "text") {
    obj.set({ fill: style.stroke });
  } else if (obj.type === "path" || obj.type === "line") {
    obj.set({ stroke: style.stroke, strokeWidth: style.width });
    if (obj.type === "line") obj.set({ fill: style.stroke });
  } else {
    obj.set({ stroke: style.stroke, strokeWidth: style.width, fill: fillColor(style) });
  }
}
