import { apiRequest } from "./client";

const PAYMENTS_URL = import.meta.env.VITE_PAYMENTS_URL || "http://localhost:3001";

export type PaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED";
export interface Payment {
  id: string;
  status: PaymentStatus;
  amount_paise: number;
  applicantId?: string;
}
export interface AuditRecord {
  payments: Payment[];
  succeededEvents: unknown[];
  anomalies: unknown[];
  unpublishedOutbox: unknown[];
}

export function createPayment(applicantId: string) {
  return apiRequest<Payment>(PAYMENTS_URL, "/payments", {
    method: "POST",
    body: JSON.stringify({ applicantId }),
  });
}
export function getPayment(paymentId: string) {
  return apiRequest<Payment>(PAYMENTS_URL, `/payments/${paymentId}`);
}
export function reconcilePayment(paymentId: string) {
  return apiRequest<Payment>(PAYMENTS_URL, `/payments/${paymentId}/reconcile`, { method: "POST" });
}
export function getApplicantAudit(applicantId: string) {
  return apiRequest<AuditRecord>(PAYMENTS_URL, `/admin/audit/${encodeURIComponent(applicantId)}`);
}
