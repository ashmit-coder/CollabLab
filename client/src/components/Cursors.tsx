import type { Cursor } from "../board/useBoard";
import type { Peer } from "../lib/protocol";

export default function Cursors({ peers, cursors }: { peers: Peer[]; cursors: Record<string, Cursor> }) {
  return (
    <div className="cursors" aria-hidden="true">
      {peers.map((peer) => {
        const pos = cursors[peer.id];
        if (!pos) return null;
        return (
          <div key={peer.id} className="cursor" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
            <svg width="18" height="18" viewBox="0 0 18 18">
              <path d="M2 2 15.5 8.2 9.4 9.6 6.8 15.6z" fill={peer.color} stroke="#fff" strokeWidth="1.5" />
            </svg>
            <span className="cursor-label" style={{ background: peer.color }}>
              {peer.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
