// Render counters: CoinCard bumps them during render, App resets them after each commit.

export const counters = { standard: 0, laneX: 0 };

export function resetCounters(): void {
  counters.standard = 0;
  counters.laneX = 0;
}
