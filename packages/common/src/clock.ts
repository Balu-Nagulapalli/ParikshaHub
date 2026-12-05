export interface Clock { now(): Date }
export class SystemClock implements Clock { now() { return new Date(); } }
/** Time you can tell: tests set/advance it, so publication minute and deadlines need no waiting. */
export class ControlledClock implements Clock {
  constructor(private t: Date = new Date()) {}
  now() { return new Date(this.t); }
  set(d: Date) { this.t = d; }
  advance(ms: number) { this.t = new Date(this.t.getTime() + ms); }
}
