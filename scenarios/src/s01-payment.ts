import { URLS, rng, int, sleep, http, waitFor, type Scenario, type Check } from './lib.js';

/** Scenario 1: gateway times out, then sends the success callback several times, one of them late. */
export const s01: Scenario = {
  id: 1, title: 'Payment: gateway timeout, duplicate and late callbacks',
  async run(seed) {
    const r = rng(seed);
    const applicantId = `app-${seed}-${int(r, 1000, 9999)}`;
    const dupes = int(r, 1, 4);
    await http('POST', `${URLS.gateway}/admin/reset`);
    // Late duplicates are time-scaled ("an hour" -> ~1.5s) so the scenario stays fast.
    await http('POST', `${URLS.gateway}/admin/config`,
      { timeoutMs: 2500, duplicateCallbacks: dupes, lateCallbackMs: 1500, statusLies: false });

    const checks: Check[] = [];
    const first = await http('POST', `${URLS.payments}/payments`, { applicantId });
    checks.push({ name: 'create returns despite gateway timeout', ok: first.status === 202 && !!first.json?.id });
    const id = first.json.id;

    // Retrying the application (user double-clicks) must not create a second payment.
    const again = await Promise.all([1, 2, 3].map(() => http('POST', `${URLS.payments}/payments`, { applicantId })));
    checks.push({ name: 'repeat create returns same payment id',
      ok: again.every(a => a.json?.id === id), detail: again.map(a => a.json?.id).join(',') });

    await waitFor(async () => (await http('GET', `${URLS.payments}/payments/${id}`)).json?.status === 'SUCCEEDED',
      8000, 'payment SUCCEEDED');
    await sleep(1500 + dupes * 10 + 500); // let the late duplicates land
    await http('POST', `${URLS.payments}/payments/${id}/reconcile`); // status query agrees, changes nothing

    const audit = (await http('GET', `${URLS.payments}/admin/audit/${applicantId}`)).json;
    checks.push({ name: 'INV1: exactly one payment row for applicant', ok: audit.payments.length === 1 });
    checks.push({ name: 'INV1: exactly one payment.succeeded event',
      ok: audit.succeededEvents.length === 1 && audit.succeededEvents[0].n === 1, detail: JSON.stringify(audit.succeededEvents) });
    checks.push({ name: 'INV1: final status SUCCEEDED, no double-charge anomaly',
      ok: audit.payments[0].status === 'SUCCEEDED' && audit.anomalies === 0 });
    return checks;
  },
};
