import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { subscribeToTraceId } from "../api/client";
import { useAuth, type Role } from "../auth/AuthContext";

const roleLabels: Record<Role, string> = {
  applicant: "Applicant",
  board_admin: "Board admin",
  helpdesk: "Helpdesk",
  public: "Public",
};
const navigation: Record<Role, { to: string; label: string }[]> = {
  applicant: [
    { to: "/applicant/status", label: "My status" },
    { to: "/applicant/pay", label: "Pay fee" },
  ],
  board_admin: [{ to: "/board/simulator", label: "Simulator" }],
  helpdesk: [{ to: "/helpdesk/lookup", label: "Lookup" }],
  public: [{ to: "/verify/demo-valid", label: "Verify" }],
};

export function AppShell({ children }: { children: ReactNode }) {
  const { role, setRole } = useAuth();
  const navigate = useNavigate();
  const [traceId, setTraceId] = useState("");
  useEffect(() => subscribeToTraceId(setTraceId), []);

  function changeRole(nextRole: Role) {
    setRole(nextRole);
    navigate("/");
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <NavLink to="/" className="brand" aria-label="ParikshaHub home">
            <span className="brand-mark">P</span>
            <span>
              <strong>ParikshaHub</strong>
              <small>Exams, made clear</small>
            </span>
          </NavLink>
          <div className="role-control">
            <label htmlFor="role">Demo role</label>
            <select
              id="role"
              value={role}
              onChange={(event) => changeRole(event.target.value as Role)}
            >
              {Object.entries(roleLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <nav className="role-nav" aria-label={`${roleLabels[role]} navigation`}>
          <div className="header-inner">
            {navigation[role].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => (isActive ? "active" : "")}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>
      <main className="page-container">{children}</main>
      <footer className="site-footer">
        <span>ParikshaHub demo</span>
        <span className="trace">
          Trace ID: <code>{traceId || "No request yet"}</code>
        </span>
      </footer>
    </div>
  );
}
