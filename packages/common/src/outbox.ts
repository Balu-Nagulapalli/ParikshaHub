import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { currentTraceId } from './trace.js';
import type { Clock } from './clock.js';

export interface DomainEvent<T = unknown> {
  eventId: string; type: string; version: number; payload: T; traceId: string; occurredAt: string;
}

/** Call INSIDE the same transaction as the state change. */
export async function enqueueEvent(c: PoolClient, clock: Clock, type: string, payload: unknown, version = 1) {
  await c.query(
    `INSERT INTO outbox (event_id, type, version, payload, trace_id, occurred_at) VALUES ($1,$2,$3,$4,$5,$6)`,
    [randomUUID(), type, version, JSON.stringify(payload), currentTraceId(), clock.now()],
  );
}
