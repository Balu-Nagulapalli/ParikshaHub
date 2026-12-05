import { apiRequest } from "./client";

const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || "http://localhost:4001";
export interface GatewayConfig {
  timeoutMs: number;
  duplicateCallbacks: number;
  lateCallbackMs: number;
  statusLies: boolean;
}
export function updateGatewayConfig(config: GatewayConfig) {
  return apiRequest<GatewayConfig>(GATEWAY_URL, "/admin/config", {
    method: "POST",
    body: JSON.stringify(config),
  });
}
export function resetGateway() {
  return apiRequest<{ message?: string }>(GATEWAY_URL, "/admin/reset", {
    method: "POST",
  });
}
