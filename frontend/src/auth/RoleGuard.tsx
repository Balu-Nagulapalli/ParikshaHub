import { Navigate, Outlet } from "react-router-dom";
import { useAuth, type Role } from "./AuthContext";

export function RoleGuard({ allowedRole }: { allowedRole: Role }) {
  const { role } = useAuth();
  return role === allowedRole ? <Outlet /> : <Navigate to="/" replace />;
}
