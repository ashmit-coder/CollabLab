import Keycloak from "keycloak-js";
import { createContext, useContext } from "react";

// Keycloak sign-in is optional. It is enabled only when all three variables are set
// (see client/.env.example); otherwise everyone joins boards as a named guest.
const config = {
  url: import.meta.env.VITE_KEYCLOAK_URL as string | undefined,
  realm: import.meta.env.VITE_KEYCLOAK_REALM as string | undefined,
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID as string | undefined,
};

export const authEnabled = Boolean(config.url && config.realm && config.clientId);

export interface AuthState {
  enabled: boolean;
  ready: boolean;
  /** Display name of the signed-in user, or null for guests. */
  userName: string | null;
  login: () => void;
  logout: () => void;
}

const keycloak = authEnabled
  ? new Keycloak({ url: config.url!, realm: config.realm!, clientId: config.clientId! })
  : null;

let initPromise: Promise<string | null> | null = null;

/** Initializes Keycloak once (safe under React StrictMode) and resolves to the user's name. */
export function initAuth(): Promise<string | null> {
  if (!keycloak) return Promise.resolve(null);
  initPromise ??= keycloak
    .init({
      onLoad: "check-sso",
      pkceMethod: "S256",
      silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
    })
    .then((authenticated) => {
      if (!authenticated) return null;
      const token = keycloak.idTokenParsed as Record<string, unknown> | undefined;
      const name = token?.name ?? token?.preferred_username ?? token?.email;
      return typeof name === "string" ? name : null;
    })
    .catch((err) => {
      console.error("Keycloak initialization failed; continuing as guest.", err);
      return null;
    });
  return initPromise;
}

export function login() {
  void keycloak?.login();
}

export function logout() {
  void keycloak?.logout({ redirectUri: window.location.origin });
}

export const AuthContext = createContext<AuthState>({
  enabled: false,
  ready: true,
  userName: null,
  login,
  logout,
});

export function useAuth() {
  return useContext(AuthContext);
}
