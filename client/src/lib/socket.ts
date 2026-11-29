import { io, Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "./protocol";

export type BoardSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const SERVER_URL = (import.meta.env.VITE_SERVER_URL as string | undefined) ?? "http://localhost:5000";

export function createSocket(): BoardSocket {
  return io(SERVER_URL, {
    transports: ["websocket", "polling"],
    reconnectionDelayMax: 5000,
  });
}

/** Calls `fn` at most once per `ms`, always delivering the latest arguments. */
export function throttle<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: A | null = null;
  return (...args: A) => {
    const now = Date.now();
    pending = args;
    if (now - last >= ms) {
      last = now;
      pending = null;
      fn(...args);
    } else if (!timer) {
      timer = setTimeout(
        () => {
          timer = null;
          last = Date.now();
          if (pending) fn(...pending);
          pending = null;
        },
        ms - (now - last),
      );
    }
  };
}
