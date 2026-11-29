import { initials } from "../lib/identity";

export default function Avatar({ name, color, title }: { name: string; color: string; title?: string }) {
  return (
    <span className="avatar" style={{ background: color }} title={title ?? name}>
      {initials(name)}
    </span>
  );
}
