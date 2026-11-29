import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useBoard, ConnectionStatus } from "../board/useBoard";
import Avatar from "../components/Avatar";
import Cursors from "../components/Cursors";
import { CheckIcon, DownloadIcon, LinkIcon, Logo } from "../components/Icons";
import NameDialog from "../components/NameDialog";
import StylePanel from "../components/StylePanel";
import Toolbar from "../components/Toolbar";
import { useAuth } from "../lib/auth";
import { BOARD_ID_PATTERN } from "../lib/ids";
import { getStoredName, storeName } from "../lib/identity";
import { SERVER_URL } from "../lib/config";

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  connected: "Live",
  reconnecting: "Reconnecting…",
  offline: "Offline",
};

export default function BoardPage() {
  const { roomId = "" } = useParams();
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const signInHref = `/signin?next=${encodeURIComponent(location.pathname)}`;
  const [guestName, setGuestName] = useState(getStoredName);
  const [editingName, setEditingName] = useState(false);
  const name = auth.user?.name ?? guestName;
  const valid = BOARD_ID_PATTERN.test(roomId);

  const board = useBoard(roomId, valid && auth.ready ? name : null, auth.token);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.title = `Board ${roomId} · CollabLab`;
    return () => {
      document.title = "CollabLab";
    };
  }, [roomId]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  if (!valid) return <Navigate to="/" replace />;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      window.prompt("Copy this link to invite collaborators:", window.location.href);
    }
  };

  const saveName = (next: string) => {
    storeName(next);
    setGuestName(next);
    setEditingName(false);
  };

  const everyone = board.self ? [board.self, ...board.peers] : board.peers;
  const shown = everyone.slice(0, 5);
  const overflow = everyone.length - shown.length;

  return (
    <div className="board">
      <div className="board-canvas" ref={board.hostRef} />
      <Cursors peers={board.peers} cursors={board.cursors} />

      <header className="board-header">
        <div className="panel board-title">
          <Link to="/" className="brand-link" aria-label="CollabLab home">
            <Logo size={26} />
          </Link>
          <div className="board-meta">
            <span className="board-name">Board</span>
            <code className="board-code">{roomId}</code>
          </div>
          <span className={`status status--${board.status}`} title={STATUS_LABEL[board.status]}>
            <span className="status-dot" />
            {STATUS_LABEL[board.status]}
          </span>
        </div>

        <div className="panel board-actions">
          <div className="avatars">
            {shown.map((p) => (
              <Avatar
                key={p.id}
                name={p.name}
                color={p.color}
                title={p.id === board.self?.id ? `${p.name} (you)` : p.name}
              />
            ))}
            {overflow > 0 && <span className="avatar avatar--more">+{overflow}</span>}
          </div>
          {name && !auth.user && (
            <button className="btn btn--ghost btn--sm" onClick={() => setEditingName(true)} title="Change your name">
              {name}
            </button>
          )}
          {auth.enabled && !auth.user && (
            <Link className="btn btn--ghost btn--sm" to={signInHref}>
              Sign in
            </Link>
          )}
          {auth.user && (
            <button className="btn btn--ghost btn--sm" onClick={auth.logout}>
              Sign out
            </button>
          )}
          <button className="icon-btn" onClick={board.exportPng} aria-label="Export as PNG" data-tip="Export PNG">
            <DownloadIcon />
          </button>
          <button className="btn btn--primary btn--sm" onClick={copyLink}>
            {copied ? <CheckIcon width={16} height={16} /> : <LinkIcon width={16} height={16} />}
            {copied ? "Copied" : "Share"}
          </button>
        </div>
      </header>

      <Toolbar tool={board.tool} onToolChange={board.setTool} onClear={board.clearBoard} />
      <StylePanel
        style={board.style}
        onChange={board.setStyle}
        hasSelection={board.hasSelection}
        onDelete={board.deleteSelected}
      />

      {board.status === "offline" && (
        <div className="banner" role="status">
          Can't reach the collaboration server at <code>{SERVER_URL}</code>. You can keep drawing, but changes stay on
          this device until it comes back.
        </div>
      )}
      {board.error && (
        <div className="banner banner--error" role="alert">
          {board.error}
        </div>
      )}
      {board.notice && (
        <div className="toast" role="status">
          {board.notice}
        </div>
      )}

      {auth.ready && (!name || editingName) && (
        <NameDialog
          initialName={name ?? ""}
          onSubmit={saveName}
          onCancel={editingName ? () => setEditingName(false) : undefined}
          canSignIn={auth.enabled}
          onSignIn={() => navigate(signInHref)}
        />
      )}
    </div>
  );
}
