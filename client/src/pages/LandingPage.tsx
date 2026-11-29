import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Icons";
import { useAuth } from "../lib/auth";
import { newBoardId, parseBoardInput } from "../lib/ids";

export default function LandingPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);

  const startBoard = () => navigate(`/board/${newBoardId()}`);

  const joinBoard = (e: FormEvent) => {
    e.preventDefault();
    const id = parseBoardInput(code);
    if (!id) {
      setCodeError("Paste a board link or a code like k3x9-pq7m-2rzt.");
      return;
    }
    navigate(`/board/${id}`);
  };

  return (
    <div className="landing">
      <header className="site-header">
        <Link to="/" className="brand">
          <Logo />
          <span>CollabLab</span>
        </Link>
        <nav className="site-nav">
          <a href="https://github.com/ashmit-coder/CollabLab" target="_blank" rel="noreferrer">
            GitHub
          </a>
          {auth.enabled &&
            auth.ready &&
            (auth.user ? (
              <>
                <span className="muted">Hi, {auth.user.name}</span>
                <button className="btn btn--ghost btn--sm" onClick={auth.logout}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link className="btn btn--ghost btn--sm" to="/signin">
                  Sign in
                </Link>
                <Link className="btn btn--primary btn--sm" to="/signup">
                  Sign up
                </Link>
              </>
            ))}
        </nav>
      </header>

      <main className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Real-time collaborative whiteboard</span>
          <h1>
            Sketch it out, <span className="hl">together</span>.
          </h1>
          <p className="lede">
            CollabLab is a shared canvas for brainstorming, diagrams and quick explanations. Start a board, send the
            link, and see everyone's strokes and cursors as they happen. Jump in as a guest, or sign in to keep your
            name.
          </p>

          <div className="hero-actions">
            <button className="btn btn--primary btn--lg" onClick={startBoard}>
              Start a new board
            </button>
            <form className="join-form" onSubmit={joinBoard}>
              <input
                className="input"
                placeholder="Board code or link"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setCodeError(null);
                }}
                aria-label="Board code or link"
                aria-invalid={Boolean(codeError)}
              />
              <button className="btn btn--secondary" type="submit" disabled={!code.trim()}>
                Join
              </button>
            </form>
          </div>
          {codeError && <p className="form-error">{codeError}</p>}
        </div>

        <HeroIllustration />
      </main>

      <section className="features">
        <Feature title="Live sync" text="Shapes, ink and text appear on every screen the moment they're drawn." />
        <Feature
          title="See who's here"
          text="Named cursors and avatars show who's on the board and where they're working."
        />
        <Feature
          title="Share in one click"
          text="Every board has its own link. Send it and collaborators land right on it."
        />
        <Feature title="Export anytime" text="Download the board as a crisp PNG for docs, slides or tickets." />
      </section>

      <footer className="site-footer muted">MIT licensed · Built with React, fabric.js and Socket.IO</footer>
    </div>
  );
}

function Feature({ title, text }: { title: string; text: string }) {
  return (
    <div className="feature">
      <h3>{title}</h3>
      <p className="muted">{text}</p>
    </div>
  );
}

function HeroIllustration() {
  return (
    <div className="hero-art" aria-hidden="true">
      <svg viewBox="0 0 520 380" className="hero-svg">
        <rect x="40" y="48" width="170" height="104" rx="10" fill="#4f46e51f" stroke="#4f46e5" strokeWidth="3" />
        <text x="125" y="106" textAnchor="middle" className="art-text">
          Ideas
        </text>
        <ellipse cx="380" cy="104" rx="86" ry="54" fill="#30a46c1f" stroke="#30a46c" strokeWidth="3" />
        <text x="380" y="110" textAnchor="middle" className="art-text">
          Plan
        </text>
        <path
          d="M212 100 C 260 70, 270 120, 292 104"
          fill="none"
          stroke="#1f2937"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="m284 95 9 9-12 4"
          fill="none"
          stroke="#1f2937"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M200 320 260 222 320 320z" fill="#ffb2242e" stroke="#f76b15" strokeWidth="3" strokeLinejoin="round" />
        <path
          d="M60 270c20-30 40-30 56-6s34 26 52-4 36-28 50 2"
          fill="none"
          stroke="#e5484d"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M360 250c30 0 50 16 60 40"
          fill="none"
          stroke="#0090ff"
          strokeWidth="4"
          strokeLinecap="round"
          className="art-draw"
        />

        <g className="art-cursor art-cursor--a">
          <path d="M0 0 13.5 6.2 7.4 7.6 4.8 13.6z" fill="#6e56cf" stroke="#fff" strokeWidth="1.5" />
          <rect x="12" y="14" width="46" height="20" rx="6" fill="#6e56cf" />
          <text x="35" y="28" textAnchor="middle" className="art-label">
            Maya
          </text>
        </g>
        <g className="art-cursor art-cursor--b">
          <path d="M0 0 13.5 6.2 7.4 7.6 4.8 13.6z" fill="#0090ff" stroke="#fff" strokeWidth="1.5" />
          <rect x="12" y="14" width="38" height="20" rx="6" fill="#0090ff" />
          <text x="31" y="28" textAnchor="middle" className="art-label">
            Leo
          </text>
        </g>
      </svg>
    </div>
  );
}
