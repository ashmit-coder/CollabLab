import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Logo } from "../components/Icons";
import { useAuth } from "../lib/auth";

/** Only allow in-app redirects after sign-in. */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export default function AuthPage({ mode }: { mode: "signin" | "signup" }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isSignup = mode === "signup";

  if (auth.ready && auth.user) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSignup) {
      if (password.length < 8) return setError("Password must be at least 8 characters.");
      if (password !== confirm) return setError("Passwords don't match.");
    }
    setBusy(true);
    try {
      if (isSignup) await auth.register(name.trim(), email.trim(), password);
      else await auth.login(email.trim(), password);
      navigate(next, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const otherMode = isSignup ? "/signin" : "/signup";
  const otherHref = next === "/" ? otherMode : `${otherMode}?next=${encodeURIComponent(next)}`;

  return (
    <div className="auth-page">
      <Link to="/" className="brand auth-brand">
        <Logo />
        <span>CollabLab</span>
      </Link>

      <form className="auth-card panel" onSubmit={submit} noValidate>
        <h1>{isSignup ? "Create your account" : "Welcome back"}</h1>
        <p className="muted">
          {isSignup ? "Your name will show on boards you join." : "Sign in to join boards under your account name."}
        </p>

        {auth.ready && !auth.enabled && (
          <div className="banner banner--inline" role="status">
            Accounts aren't enabled on this server. You can still <Link to="/">start a board as a guest</Link>.
          </div>
        )}

        {isSignup && (
          <label className="field">
            <span>Name</span>
            <input
              className="input"
              autoComplete="name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
        )}
        <label className="field">
          <span>Email</span>
          <input
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            className="input"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {isSignup && (
          <label className="field">
            <span>Confirm password</span>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </label>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn btn--primary btn--lg"
          disabled={busy || !auth.enabled || !email || !password || (isSignup && !name.trim())}
        >
          {busy ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
        </button>

        <p className="auth-switch muted">
          {isSignup ? "Already have an account?" : "New to CollabLab?"}{" "}
          <Link to={otherHref}>{isSignup ? "Sign in" : "Create an account"}</Link>
        </p>
      </form>
    </div>
  );
}
