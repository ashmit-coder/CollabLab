import pg from "pg";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password: string;
}

type Query = <R extends pg.QueryResultRow>(text: string, params?: unknown[]) => Promise<{ rows: R[] }>;

let query: Query | null = null;

/** Connects to Postgres if POSTGRES_URL is set. Accounts are disabled otherwise. */
export function initDb(connectionString = process.env.POSTGRES_URL) {
  if (!connectionString) return false;
  const pool = new pg.Pool({ connectionString });
  pool.on("error", (err) => console.error("Postgres pool error", err));
  query = (text, params) => pool.query(text, params);
  return true;
}

/** Lets tests plug in another Postgres-compatible client. */
export function setQuery(fn: Query) {
  query = fn;
}

function db(): Query {
  if (!query) throw new Error("Database is not configured");
  return query;
}

export class DuplicateEmailError extends Error {
  constructor() {
    super("An account with this email already exists");
  }
}

export async function createUser(user: { name: string; email: string; passwordHash: string; salt: string }) {
  try {
    const { rows } = await db()<UserRow>(
      "INSERT INTO users(name, email, password, salt, id) VALUES($1, $2, $3, $4, gen_random_uuid()) RETURNING id, name, email, password",
      [user.name, user.email, user.passwordHash, user.salt],
    );
    return rows[0];
  } catch (err) {
    if ((err as { code?: string }).code === "23505") throw new DuplicateEmailError();
    throw err;
  }
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const { rows } = await db()<UserRow>("SELECT id, name, email, password FROM users WHERE email = $1", [email]);
  return rows[0] ?? null;
}
