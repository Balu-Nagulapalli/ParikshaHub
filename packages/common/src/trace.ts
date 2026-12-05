import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const als = new AsyncLocalStorage<{ traceId: string }>();
export const currentTraceId = () => als.getStore()?.traceId ?? 'no-trace';
export const runWithTrace = <T>(traceId: string, fn: () => T) => als.run({ traceId }, fn);

export function traceMiddleware(req: Request, res: Response, next: NextFunction) {
  const traceId = (req.header('x-trace-id') ?? randomUUID());
  res.setHeader('x-trace-id', traceId);
  als.run({ traceId }, next);
}
