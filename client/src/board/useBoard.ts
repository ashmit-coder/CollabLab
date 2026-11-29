import { fabric } from "fabric";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BoardObject, Peer } from "../lib/protocol";
import { BoardSocket, createSocket, throttle } from "../lib/socket";
import {
  ShapeTool,
  Style,
  Tool,
  applyDefaultSize,
  applyStyle,
  createShape,
  createText,
  getId,
  isShapeTool,
  resizeShape,
  serialize,
  setId,
} from "./shapes";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "offline";
export type Cursor = { x: number; y: number };

const DEFAULT_STYLE: Style = { stroke: "#1f2937", fill: "none", width: 4 };

/**
 * Owns the fabric.js canvas and its real-time sync with the CollabLab server.
 * Every object carries a stable `id`; local changes are sent as serialized objects,
 * and remote changes are applied by id.
 */
export function useBoard(roomId: string, name: string | null, token: string | null = null) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<fabric.Canvas | null>(null);
  const socketRef = useRef<BoardSocket | null>(null);
  const toolRef = useRef<Tool>("select");
  const styleRef = useRef<Style>(DEFAULT_STYLE);

  const [tool, setToolState] = useState<Tool>("select");
  const [style, setStyleState] = useState<Style>(DEFAULT_STYLE);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [self, setSelf] = useState<Peer | null>(null);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [cursors, setCursors] = useState<Record<string, Cursor>>({});
  const [hasSelection, setHasSelection] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // ---- helpers that only touch refs (stable across renders) ----

  const sendUpsert = useCallback((objs: fabric.Object[]) => {
    const canvas = canvasRef.current;
    if (!canvas || objs.length === 0) return;
    socketRef.current?.emit("object:upsert", snapshotAbsolute(canvas, objs));
  }, []);

  const sendRemove = useCallback((objs: fabric.Object[]) => {
    const ids = objs.map(getId).filter((id): id is string => Boolean(id));
    if (ids.length) socketRef.current?.emit("object:remove", ids);
  }, []);

  const applyToolMode = useCallback((next: Tool) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const selecting = next === "select";
    canvas.isDrawingMode = next === "pen";
    canvas.selection = selecting;
    canvas.skipTargetFind = !(selecting || next === "eraser");
    canvas.defaultCursor = selecting ? "default" : "crosshair";
    canvas.hoverCursor = next === "eraser" ? "crosshair" : "move";
    canvas.getObjects().forEach((o) => (o.selectable = selecting));
    if (!selecting) canvas.discardActiveObject();
    syncBrush(canvas, styleRef.current);
    canvas.requestRenderAll();
  }, []);

  const setTool = useCallback(
    (next: Tool) => {
      toolRef.current = next;
      setToolState(next);
      applyToolMode(next);
    },
    [applyToolMode],
  );

  const setStyle = useCallback(
    (patch: Partial<Style>) => {
      const next = { ...styleRef.current, ...patch };
      styleRef.current = next;
      setStyleState(next);
      const canvas = canvasRef.current;
      if (!canvas) return;
      syncBrush(canvas, next);
      const selected = canvas.getActiveObjects();
      if (selected.length) {
        selected.forEach((o) => applyStyle(o, next));
        canvas.requestRenderAll();
        sendUpsert(selected);
      }
    },
    [sendUpsert],
  );

  const deleteSelected = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const selected = canvas.getActiveObjects();
    if (!selected.length) return;
    canvas.discardActiveObject();
    canvas.remove(...selected);
    canvas.requestRenderAll();
    sendRemove(selected);
  }, [sendRemove]);

  const clearBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.discardActiveObject();
    canvas.remove(...canvas.getObjects());
    canvas.requestRenderAll();
    socketRef.current?.emit("board:clear");
  }, []);

  const exportPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const objects = canvas.getObjects();
    if (!objects.length) return;
    canvas.discardActiveObject();
    const bounds = objects
      .map((o) => o.getBoundingRect(true, true))
      .reduce((a, b) => ({
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        width: Math.max(a.left + a.width, b.left + b.width) - Math.min(a.left, b.left),
        height: Math.max(a.top + a.height, b.top + b.height) - Math.min(a.top, b.top),
      }));
    const pad = 32;
    const previousBg = canvas.backgroundColor;
    canvas.backgroundColor = "#ffffff";
    const url = canvas.toDataURL({
      format: "png",
      multiplier: 2,
      left: bounds.left - pad,
      top: bounds.top - pad,
      width: bounds.width + pad * 2,
      height: bounds.height + pad * 2,
    });
    canvas.backgroundColor = previousBg;
    canvas.requestRenderAll();
    const a = document.createElement("a");
    a.href = url;
    a.download = `collablab-${roomId}.png`;
    a.click();
  }, [roomId]);

  // ---- canvas + socket lifecycle ----

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !name) return;

    // Create the <canvas> imperatively so fabric's DOM wrapping never fights React.
    const el = document.createElement("canvas");
    host.appendChild(el);
    const canvas = new fabric.Canvas(el, {
      width: host.clientWidth,
      height: host.clientHeight,
      preserveObjectStacking: true,
      renderOnAddRemove: false,
      selectionColor: "rgba(79, 70, 229, 0.08)",
      selectionBorderColor: "#4f46e5",
      selectionLineWidth: 1,
    });
    canvasRef.current = canvas;
    fabric.Object.prototype.set({
      borderColor: "#4f46e5",
      cornerColor: "#ffffff",
      cornerStrokeColor: "#4f46e5",
      cornerStyle: "circle",
      cornerSize: 10,
      transparentCorners: false,
      borderScaleFactor: 1.5,
    });
    canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
    (canvas.freeDrawingBrush as fabric.PencilBrush).decimate = 2;
    applyToolMode(toolRef.current);

    const resize = new ResizeObserver(() => {
      canvas.setDimensions({ width: host.clientWidth, height: host.clientHeight });
    });
    resize.observe(host);

    const socket = createSocket(token);
    socketRef.current = socket;

    const liveUpsert = throttle((obj: fabric.Object) => sendUpsert([obj]), 40);
    const sendCursor = throttle((pos: Cursor | null) => socket.emit("cursor", pos), 40);

    // --- applying remote changes ---

    const findById = (id: string) => canvas.getObjects().find((o) => getId(o) === id);

    const prepare = (obj: fabric.Object) => {
      obj.selectable = toolRef.current === "select";
      obj.objectCaching = false;
    };

    const applyUpsert = (list: BoardObject[]) => {
      for (const data of list) {
        const existing = findById(data.id);
        if (existing?.group) canvas.discardActiveObject();
        if (existing && existing.type === data.type && data.type !== "path") {
          if ((existing as fabric.Textbox).isEditing) continue;
          existing.set(data as Partial<fabric.Object>);
          existing.setCoords();
          continue;
        }
        fabric.util.enlivenObjects(
          [data],
          ([obj]: fabric.Object[]) => {
            if (!obj) return;
            prepare(obj);
            const current = findById(data.id);
            if (current) {
              const index = canvas.getObjects().indexOf(current);
              canvas.remove(current);
              canvas.insertAt(obj, index, false);
            } else {
              canvas.add(obj);
            }
            canvas.requestRenderAll();
          },
          "",
        );
      }
      canvas.requestRenderAll();
    };

    const applyRemove = (ids: string[]) => {
      const idSet = new Set(ids);
      if (canvas.getActiveObjects().some((o) => idSet.has(getId(o) ?? ""))) canvas.discardActiveObject();
      canvas.remove(...canvas.getObjects().filter((o) => idSet.has(getId(o) ?? "")));
      canvas.requestRenderAll();
    };

    const loadSnapshot = (objects: BoardObject[]) => {
      canvas.discardActiveObject();
      canvas.remove(...canvas.getObjects());
      fabric.util.enlivenObjects(
        objects,
        (objs: fabric.Object[]) => {
          objs.forEach(prepare);
          if (objs.length) canvas.add(...objs);
          canvas.requestRenderAll();
        },
        "",
      );
      canvas.requestRenderAll();
    };

    // --- local drawing interactions ---

    let drawing: { obj: fabric.Object; tool: ShapeTool; x0: number; y0: number } | null = null;
    let erasing = false;

    const eraseTarget = (target: fabric.Object | undefined) => {
      if (!target) return;
      canvas.remove(target);
      canvas.requestRenderAll();
      sendRemove([target]);
    };

    canvas.on("mouse:down", (opt) => {
      const current = toolRef.current;
      const p = canvas.getPointer(opt.e);
      if (current === "eraser") {
        erasing = true;
        eraseTarget(opt.target);
      } else if (current === "text") {
        const text = createText(p.x, p.y, styleRef.current);
        canvas.add(text);
        setTool("select");
        canvas.setActiveObject(text);
        text.enterEditing();
        canvas.requestRenderAll();
      } else if (isShapeTool(current)) {
        const obj = createShape(current, p.x, p.y, styleRef.current);
        obj.selectable = false;
        canvas.add(obj);
        drawing = { obj, tool: current, x0: p.x, y0: p.y };
      }
    });

    canvas.on("mouse:move", (opt) => {
      const p = canvas.getPointer(opt.e);
      sendCursor({ x: Math.round(p.x), y: Math.round(p.y) });
      if (erasing) eraseTarget(opt.target);
      if (drawing) {
        resizeShape(drawing.obj, drawing.tool, drawing.x0, drawing.y0, p.x, p.y);
        canvas.requestRenderAll();
        liveUpsert(drawing.obj);
      }
    });

    canvas.on("mouse:up", (opt) => {
      erasing = false;
      if (!drawing) return;
      const { obj, tool: shapeTool, x0, y0 } = drawing;
      drawing = null;
      const p = canvas.getPointer(opt.e);
      if (Math.hypot(p.x - x0, p.y - y0) < 4) applyDefaultSize(obj, shapeTool, x0, y0);
      sendUpsert([obj]);
      setTool("select");
      canvas.setActiveObject(obj);
      canvas.requestRenderAll();
    });

    canvas.on("path:created", (opt) => {
      const path = (opt as unknown as { path: fabric.Path }).path;
      setId(path);
      prepare(path);
      sendUpsert([path]);
    });

    canvas.on("object:modified", (opt) => {
      const target = opt.target;
      if (!target) return;
      const objs = target.type === "activeSelection" ? (target as fabric.ActiveSelection).getObjects() : [target];
      sendUpsert(objs);
    });

    const onLiveTransform = (opt: fabric.IEvent) => {
      if (opt.target && opt.target.type !== "activeSelection") liveUpsert(opt.target);
    };
    canvas.on("object:moving", onLiveTransform);
    canvas.on("object:scaling", onLiveTransform);
    canvas.on("object:rotating", onLiveTransform);
    canvas.on("text:changed", onLiveTransform);

    canvas.on("text:editing:exited", (opt) => {
      const target = opt.target as fabric.Textbox | undefined;
      if (target && !target.text?.trim()) {
        canvas.remove(target);
        canvas.requestRenderAll();
        sendRemove([target]);
      }
    });

    const updateSelection = () => setHasSelection(canvas.getActiveObjects().length > 0);
    canvas.on("selection:created", updateSelection);
    canvas.on("selection:updated", updateSelection);
    canvas.on("selection:cleared", updateSelection);

    const onLeave = () => sendCursor(null);
    host.addEventListener("mouseleave", onLeave);

    // --- socket events ---

    let joinedBefore = false;

    socket.on("connect", () => {
      socket.emit("join", { roomId, name }, (res) => {
        if (!res.ok) {
          setError(res.error);
          socket.disconnect();
          return;
        }
        const { snapshot } = res;
        setSelf(snapshot.self);
        setPeers(snapshot.peers.filter((p) => p.id !== snapshot.self.id));
        setStatus("connected");
        setError(null);
        const local = canvas.getObjects();
        if (joinedBefore && snapshot.objects.length === 0 && local.length > 0) {
          // The server restarted and lost the board; restore it from our copy.
          sendUpsert(local);
        } else {
          loadSnapshot(snapshot.objects);
        }
        joinedBefore = true;
      });
    });

    socket.on("disconnect", () => {
      setStatus("reconnecting");
      setCursors({});
    });
    socket.on("connect_error", () => setStatus(joinedBefore ? "reconnecting" : "offline"));

    socket.on("object:upsert", applyUpsert);
    socket.on("object:remove", applyRemove);
    socket.on("board:clear", (by) => {
      canvas.discardActiveObject();
      canvas.remove(...canvas.getObjects());
      canvas.requestRenderAll();
      setNotice(`${by.name} cleared the board`);
    });
    socket.on("peer:join", (peer) => setPeers((list) => [...list.filter((p) => p.id !== peer.id), peer]));
    socket.on("peer:leave", (peerId) => {
      setPeers((list) => list.filter((p) => p.id !== peerId));
      setCursors(({ [peerId]: _gone, ...rest }) => rest);
    });
    socket.on("cursor", (peerId, pos) =>
      setCursors((all) => {
        if (pos) return { ...all, [peerId]: pos };
        const { [peerId]: _gone, ...rest } = all;
        return rest;
      }),
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
      resize.disconnect();
      host.removeEventListener("mouseleave", onLeave);
      canvas.dispose();
      canvasRef.current = null;
      host.replaceChildren();
      setPeers([]);
      setCursors({});
      setStatus("connecting");
    };
  }, [roomId, name, token, applyToolMode, sendUpsert, sendRemove, setTool]);

  // ---- keyboard shortcuts ----

  useEffect(() => {
    const TOOL_KEYS: Tool[] = ["select", "pen", "eraser", "rect", "ellipse", "triangle", "line", "text"];
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
      } else if (e.key === "Escape") {
        canvasRef.current?.discardActiveObject().requestRenderAll();
        setTool("select");
      } else if (/^[1-8]$/.test(e.key)) {
        setTool(TOOL_KEYS[Number(e.key) - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleteSelected, setTool]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  return {
    hostRef,
    tool,
    setTool,
    style,
    setStyle,
    status,
    self,
    peers,
    cursors,
    hasSelection,
    error,
    notice,
    deleteSelected,
    clearBoard,
    exportPng,
  };
}

function syncBrush(canvas: fabric.Canvas, style: Style) {
  if (!canvas.freeDrawingBrush) return;
  canvas.freeDrawingBrush.color = style.stroke;
  canvas.freeDrawingBrush.width = style.width;
}

/**
 * Objects inside a multi-selection store coordinates relative to the selection.
 * Briefly dissolve the selection so we serialize absolute positions, then restore it.
 */
function snapshotAbsolute(canvas: fabric.Canvas, objs: fabric.Object[]): BoardObject[] {
  const active = canvas.getActiveObject();
  if (active?.type === "activeSelection" && objs.some((o) => o.group === active)) {
    const members = (active as fabric.ActiveSelection).getObjects();
    canvas.discardActiveObject();
    const data = objs.map(serialize);
    canvas.setActiveObject(new fabric.ActiveSelection(members, { canvas }));
    return data;
  }
  return objs.map(serialize);
}
