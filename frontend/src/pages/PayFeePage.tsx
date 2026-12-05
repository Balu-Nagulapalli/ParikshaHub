import { useRef, useState } from "react";
import { getErrorMessage } from "../api/client";
import { createPayment, getPayment, reconcilePayment, type Payment } from "../api/payments";
import { StatusBadge } from "../components/StatusBadge";

const MAX_POLLS = 30;
const POLL_INTERVAL_MS = 1_000;
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export function PayFeePage() {
  const [applicantId, setApplicantId] = useState("");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [busy, setBusy] = useState(false);
  const [stillProcessing, setStillProcessing] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function pollPayment(initialPayment: Payment) {
    let current = initialPayment;
    for (let attempt = 0; attempt < MAX_POLLS && current.status === "PENDING"; attempt += 1) {
      await wait(POLL_INTERVAL_MS);
      current = await getPayment(current.id);
      setPayment(current);
    }
    setStillProcessing(current.status === "PENDING");
  }

  async function handlePay() {
    if (inFlight.current || !applicantId.trim()) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setStillProcessing(false);
    try {
      const created = await createPayment(applicantId.trim());
      setPayment(created);
      if (created.status === "PENDING") await pollPayment(created);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function handleReconcile() {
    if (!payment || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const reconciled = await reconcilePayment(payment.id);
      setPayment(reconciled);
      setStillProcessing(reconciled.status === "PENDING");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="page-card narrow">
      <div className="eyebrow">Applicant services</div>
      <h1>Pay examination fee</h1>
      <p className="page-intro">
        Complete your ₹500 registration fee. Keep this page open while we confirm the payment.
      </p>
      <div className="form-stack">
        <label htmlFor="applicant-id">Applicant ID</label>
        <input
          id="applicant-id"
          value={applicantId}
          onChange={(event) => setApplicantId(event.target.value)}
          placeholder="e.g. APP-2025-001"
          autoComplete="off"
        />
        <button
          className="primary-button"
          type="button"
          onClick={handlePay}
          disabled={busy || !applicantId.trim()}
        >
          {busy ? "Processing…" : "Pay ₹500"}
        </button>
      </div>
      {error && (
        <div className="alert error" role="alert">
          <strong>Payment request failed</strong>
          <span>{error}</span>
        </div>
      )}
      {payment && (
        <article className="payment-result" aria-live="polite">
          <div>
            <span className="detail-label">Payment</span>
            <strong>{payment.id}</strong>
          </div>
          <div>
            <span className="detail-label">Amount</span>
            <strong>₹{(payment.amount_paise / 100).toFixed(2)}</strong>
          </div>
          <StatusBadge status={payment.status} />
        </article>
      )}
      {stillProcessing && payment && (
        <div className="alert warning">
          <div>
            <strong>Still processing</strong>
            <span>The gateway has not returned a final status yet.</span>
          </div>
          <button
            className="secondary-button"
            type="button"
            onClick={handleReconcile}
            disabled={busy}
          >
            Check with gateway
          </button>
        </div>
      )}
    </section>
  );
}
