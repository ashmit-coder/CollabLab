import { Link } from "react-router-dom";
import { Logo } from "../components/Icons";

export default function NotFound() {
  return (
    <div className="not-found">
      <Logo size={44} />
      <h1>Page not found</h1>
      <p className="muted">That link doesn't lead anywhere. Board links look like /board/k3x9-pq7m-2rzt.</p>
      <Link to="/" className="btn btn--primary">
        Back to CollabLab
      </Link>
    </div>
  );
}
