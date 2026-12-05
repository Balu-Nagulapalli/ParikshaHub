import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { StatusBadge } from "../components/StatusBadge";

type VerificationStatus = "VALID" | "INVALID";
async function mockVerify(token: string): Promise<VerificationStatus> {
  await new Promise((resolve) => window.setTimeout(resolve, 450));
  return token.toLowerCase().includes("valid") && !token.toLowerCase().includes("invalid")
    ? "VALID"
    : "INVALID";
}

export function VerifyPage() {
  const { token = "" } = useParams();
  const [status, setStatus] = useState<VerificationStatus | null>(null);
  useEffect(() => {
    let active = true;
    setStatus(null);
    mockVerify(token).then((result) => {
      if (active) setStatus(result);
    });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <section className="verification-card">
      <div className="eyebrow">Public verification</div>
      <h1>Credential check</h1>
      {status ? (
        <>
          <StatusBadge status={status} large />
          <p>
            {status === "VALID"
              ? "This credential is authentic and active."
              : "This credential could not be verified."}
          </p>
        </>
      ) : (
        <div className="verification-loading" role="status">
          Checking credential…
        </div>
      )}
      <small className="token">Token: {token || "Missing"}</small>
    </section>
  );
}
