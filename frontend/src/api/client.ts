const REQUEST_TIMEOUT_MS = 8_000;
let latestTraceId = "";
const traceListeners = new Set<(traceId: string) => void>();

function createTraceId() {
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function publishTraceId(traceId: string) {
  latestTraceId = traceId;
  traceListeners.forEach((listener) => listener(traceId));
}

export function subscribeToTraceId(listener: (traceId: string) => void) {
  traceListeners.add(listener);
  listener(latestTraceId);
  return () => traceListeners.delete(listener);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiRequest<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const requestTraceId = createTraceId();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...options.headers,
        "x-trace-id": requestTraceId,
      },
      signal: controller.signal,
    });
    publishTraceId(response.headers.get("x-trace-id") || requestTraceId);
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json")
      ? await response.json()
      : await response.text();
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "message" in body &&
        typeof body.message === "string"
          ? body.message
          : `Request failed (${response.status})`;
      throw new ApiError(message, response.status, body);
    }
    return body as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("The request timed out. Please try again.", 408);
    }
    throw new ApiError("Unable to reach the service. Please try again.", 0);
  } finally {
    window.clearTimeout(timeout);
  }
}

export function getErrorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}
