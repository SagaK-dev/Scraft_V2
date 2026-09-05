/** Bounded accumulator: suspend gaps never turn into minutes of catch-up work. */
export class FixedStep {
  private accumulator = 0;
  readonly step = 1 / 60;
  reset(): void { this.accumulator = 0; }
  advance(delta: number, update: (dt: number) => void): number {
    if (!Number.isFinite(delta) || delta < 0) return this.accumulator / this.step;
    this.accumulator += Math.min(delta, 0.1);
    while (this.accumulator + 1e-12 >= this.step) {
      update(this.step);
      this.accumulator = Math.max(0, this.accumulator - this.step);
    }
    return this.accumulator / this.step;
  }
}
