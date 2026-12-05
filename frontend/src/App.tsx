import { Navigate, Route, Routes } from "react-router-dom";
import { RoleGuard } from "./auth/RoleGuard";
import { useAuth } from "./auth/AuthContext";
import { AppShell } from "./components/AppShell";
import { ApplicantStatusPage } from "./pages/ApplicantStatusPage";
import { AuditLookupPage } from "./pages/AuditLookupPage";
import { GatewaySimulatorPage } from "./pages/GatewaySimulatorPage";
import { PayFeePage } from "./pages/PayFeePage";
import { VerifyPage } from "./pages/VerifyPage";

function RoleHome() {
  const { role } = useAuth();
  const destinations = {
    applicant: "/applicant/status",
    board_admin: "/board/simulator",
    helpdesk: "/helpdesk/lookup",
    public: "/verify/demo-valid",
  };
  return <Navigate to={destinations[role]} replace />;
}

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<RoleHome />} />
        <Route element={<RoleGuard allowedRole="applicant" />}>
          <Route path="/applicant/status" element={<ApplicantStatusPage />} />
          <Route path="/applicant/pay" element={<PayFeePage />} />
        </Route>
        <Route element={<RoleGuard allowedRole="board_admin" />}>
          <Route path="/board/simulator" element={<GatewaySimulatorPage />} />
        </Route>
        <Route element={<RoleGuard allowedRole="helpdesk" />}>
          <Route path="/helpdesk/lookup" element={<AuditLookupPage />} />
        </Route>
        <Route element={<RoleGuard allowedRole="public" />}>
          <Route path="/verify/:token" element={<VerifyPage />} />
        </Route>
        <Route path="*" element={<RoleHome />} />
      </Routes>
    </AppShell>
  );
}
