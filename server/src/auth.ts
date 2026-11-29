import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { DuplicateEmailError, createUser, findUserByEmail } from "./db";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let secret: string | null = null;

/** Accounts need both a database and a signing secret; otherwise everyone is a guest. */
export function initAuth(dbReady: boolean, signingSecret = process.env.SECRET_KEY) {
  secret = dbReady && signingSecret ? signingSecret : null;
  return secret !== null;
}

export function signToken(user: AuthUser) {
  if (!secret) throw new Error("Auth is not configured");
  return jwt.sign({ name: user.name, email: user.email }, secret, { subject: user.id, expiresIn: TOKEN_TTL_SECONDS });
}

export function verifyToken(token: unknown): AuthUser | null {
  if (!secret || typeof token !== "string" || !token) return null;
  try {
    const payload = jwt.verify(token, secret) as jwt.JwtPayload;
    if (typeof payload.sub !== "string" || typeof payload.name !== "string") return null;
    return { id: payload.sub, name: payload.name, email: String(payload.email ?? "") };
  } catch {
    return null;
  }
}

function publicUser(user: AuthUser): AuthUser {
  return { id: user.id, name: user.name, email: user.email };
}

export const authRouter = Router();

authRouter.get("/auth/status", (_req, res) => {
  res.json({ enabled: secret !== null });
});

authRouter.use((_req, res, next) => {
  if (!secret) return res.status(503).json({ success: false, message: "Accounts are not enabled on this server" });
  next();
});

authRouter.post("/register", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!name || name.length > 60) return res.status(400).json({ success: false, message: "Enter a name (max 60 characters)" });
  if (!EMAIL_PATTERN.test(email) || email.length > 255) {
    return res.status(400).json({ success: false, message: "Enter a valid email address" });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ success: false, message: "Password must be 8–72 characters" });
  }

  try {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const user = await createUser({ name, email, passwordHash, salt });
    return res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
  } catch (err) {
    if (err instanceof DuplicateEmailError) return res.status(409).json({ success: false, message: err.message });
    console.error("register failed", err);
    return res.status(500).json({ success: false, message: "Could not create the account" });
  }
});

authRouter.post("/login", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!email || !password) return res.status(400).json({ success: false, message: "Enter your email and password" });

  try {
    const user = await findUserByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: "Email or password is incorrect" });
    }
    return res.json({ success: true, token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error("login failed", err);
    return res.status(500).json({ success: false, message: "Could not sign in" });
  }
});

authRouter.get("/me", (req, res) => {
  const header = req.headers.authorization ?? "";
  const user = verifyToken(header.startsWith("Bearer ") ? header.slice(7) : null);
  if (!user) return res.status(401).json({ success: false, message: "Not signed in" });
  return res.json({ success: true, user });
});
