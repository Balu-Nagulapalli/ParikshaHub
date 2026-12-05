export function StatusBadge({ status, large = false }: { status: string; large?: boolean }) {
  const symbol =
    status === "SUCCEEDED" || status === "VALID" ? "✓" : status === "PENDING" ? "…" : "!";
  return (
    <span className={`status-badge status-${status.toLowerCase()}${large ? " status-large" : ""}`}>
      <span aria-hidden="true" className="status-symbol">
        {symbol}
      </span>
      {status}
    </span>
  );
}
