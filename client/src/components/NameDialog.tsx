import { FormEvent, useState } from "react";
import { Logo } from "./Icons";

interface Props {
  initialName?: string;
  onSubmit: (name: string) => void;
  onCancel?: () => void;
  canSignIn?: boolean;
  onSignIn?: () => void;
}

export default function NameDialog({ initialName = "", onSubmit, onCancel, canSignIn, onSignIn }: Props) {
  const [name, setName] = useState(initialName);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (clean) onSubmit(clean.slice(0, 40));
  };

  return (
    <div className="dialog-backdrop">
      <form className="dialog panel" onSubmit={submit} aria-labelledby="name-dialog-title">
        <Logo size={36} />
        <h2 id="name-dialog-title">What should we call you?</h2>
        <p className="muted">Your name appears next to your cursor so collaborators know who's who.</p>
        <input
          className="input"
          autoFocus
          maxLength={40}
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="dialog-actions">
          {onCancel && (
            <button type="button" className="btn btn--ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button type="submit" className="btn btn--primary" disabled={!name.trim()}>
            {onCancel ? "Save" : "Join board"}
          </button>
        </div>
        {canSignIn && onSignIn && (
          <p className="dialog-alt">
            Have an account?{" "}
            <button type="button" className="link-btn" onClick={onSignIn}>
              Sign in instead
            </button>
          </p>
        )}
      </form>
    </div>
  );
}
