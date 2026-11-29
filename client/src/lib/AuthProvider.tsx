import { ReactNode, useEffect, useState } from "react";
import { AuthContext, authEnabled, initAuth, login, logout } from "./auth";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!authEnabled);
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    if (!authEnabled) return;
    initAuth().then((name) => {
      setUserName(name);
      setReady(true);
    });
  }, []);

  return (
    <AuthContext.Provider value={{ enabled: authEnabled, ready, userName, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
