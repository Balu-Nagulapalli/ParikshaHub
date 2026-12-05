import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export type Role = "applicant" | "board_admin" | "helpdesk" | "public";
const roles: Role[] = ["applicant", "board_admin", "helpdesk", "public"];
interface AuthContextValue {
  role: Role;
  setRole: (role: Role) => void;
}
const AuthContext = createContext<AuthContextValue | null>(null);

function getInitialRole(): Role {
  const storedRole = localStorage.getItem("parikshahub-role") as Role | null;
  return storedRole && roles.includes(storedRole) ? storedRole : "applicant";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>(getInitialRole);
  const value = useMemo(
    () => ({
      role,
      setRole: (nextRole: Role) => {
        localStorage.setItem("parikshahub-role", nextRole);
        setRoleState(nextRole);
      },
    }),
    [role],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
