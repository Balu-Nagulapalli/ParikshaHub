import { useState, type FormEvent, type ReactNode } from "react";
import { getErrorMessage } from "../api/client";
import { getApplicantAudit, type AuditRecord } from "../api/payments";
import { StatusBadge } from "../components/StatusBadge";

function describeItem(item: unknown) {
  if (typeof item === "string") return item;
  if (item === null || item === undefined) return "—";
  try {
    return JSON.stringify(item);
  } catch {
    return "Record unavailable";
  }
}

function AuditTable({ audit }: { audit: AuditRecord }) {
  const rows: { category: string; reference: string; detail: ReactNode }[] = [
    ...audit.payments.map((payment) => ({
      category: "Payment",
      reference: payment.id,
      detail: (
        <>
          ₹{(payment.amount_paise / 100).toFixed(2)} <StatusBadge status={payment.status} />
        </>
      ),
    })),
    ...audit.succeededEvents.map((item, index) => ({
      category: "Succeeded event",
      reference: `Event ${index + 1}`,
      detail: describeItem(item),
    })),
    ...audit.anomalies.map((item, index) => ({
      category: "Anomaly",
      reference: `Anomaly ${index + 1}`,
      detail: describeItem(item),
    })),
    ...audit.unpublishedOutbox.map((item, index) => ({
      category: "Unpublished outbox",
      reference: `Message ${index + 1}`,
      detail: describeItem(item),
    })),
  ];

  if (!rows.length) return <div className="empty-state">No audit records found.</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Category</th>
            <th>Reference</th>
            <th>Detail</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.category}-${row.reference}-${index}`}>
              <td>{row.category}</td>
              <td>{row.reference}</td>
              <td>{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AuditLookupPage() {
  const [applicantId, setApplicantId] = useState("");
  const [audit, setAudit] = useState<AuditRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function lookup(event: FormEvent) {
    event.preventDefault();
    if (!applicantId.trim()) return;
    setLoading(true);
    setError("");
    setAudit(null);
    try {
      setAudit(await getApplicantAudit(applicantId.trim()));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="page-card wide">
      <div className="eyebrow">Helpdesk tools</div>
      <h1>Applicant audit lookup</h1>
      <p className="page-intro">Review payment history, event delivery and unusual activity.</p>
      <form className="inline-form" onSubmit={lookup}>
        <div className="field">
          <label htmlFor="audit-applicant-id">Applicant ID</label>
          <input
            id="audit-applicant-id"
            value={applicantId}
            onChange={(event) => setApplicantId(event.target.value)}
            placeholder="Enter applicant ID"
          />
        </div>
        <button className="primary-button" disabled={loading || !applicantId.trim()} type="submit">
          {loading ? "Looking up…" : "Lookup"}
        </button>
      </form>
      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}
      {audit && <AuditTable audit={audit} />}
      {!audit && !loading && !error && (
        <div className="empty-state">Enter an applicant ID to view their audit trail.</div>
      )}
    </section>
  );
}
