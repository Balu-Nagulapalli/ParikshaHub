import { useState, type FormEvent } from "react";
import { getErrorMessage } from "../api/client";
import { resetGateway, updateGatewayConfig, type GatewayConfig } from "../api/gateway";

const initialConfig: GatewayConfig = {
  timeoutMs: 0,
  duplicateCallbacks: 0,
  lateCallbackMs: 0,
  statusLies: false,
};

export function GatewaySimulatorPage() {
  const [config, setConfig] = useState(initialConfig);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function updateNumber(field: keyof GatewayConfig, value: string) {
    setConfig((current) => ({ ...current, [field]: Number(value) || 0 }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await updateGatewayConfig(config);
      setMessage("Simulator configuration saved.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await resetGateway();
      setConfig(initialConfig);
      setMessage("Simulator reset to defaults.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page-card">
      <div className="eyebrow">Board operations</div>
      <h1>Gateway simulator</h1>
      <p className="page-intro">Configure failure conditions to verify payment handling safely.</p>
      <form onSubmit={save}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="timeout">Timeout (ms)</label>
            <input
              id="timeout"
              type="number"
              min="0"
              value={config.timeoutMs}
              onChange={(event) => updateNumber("timeoutMs", event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="duplicates">Duplicate callbacks</label>
            <input
              id="duplicates"
              type="number"
              min="0"
              value={config.duplicateCallbacks}
              onChange={(event) => updateNumber("duplicateCallbacks", event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="late-callback">Late callback (ms)</label>
            <input
              id="late-callback"
              type="number"
              min="0"
              value={config.lateCallbackMs}
              onChange={(event) => updateNumber("lateCallbackMs", event.target.value)}
            />
          </div>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={config.statusLies}
              onChange={(event) =>
                setConfig((current) => ({ ...current, statusLies: event.target.checked }))
              }
            />
            <span>
              <strong>Status lies</strong>
              <small>Return a misleading gateway status</small>
            </span>
          </label>
        </div>
        <div className="button-row">
          <button className="primary-button" disabled={busy} type="submit">
            {busy ? "Saving…" : "Save configuration"}
          </button>
          <button className="secondary-button" disabled={busy} type="button" onClick={reset}>
            Reset
          </button>
        </div>
      </form>
      {message && (
        <div className="alert success" role="status">
          {message}
        </div>
      )}
      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}
