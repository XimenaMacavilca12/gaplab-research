import {clock, parseCandles} from './engine.mjs';

export const revealBars = 5;
export const historyBars = 45;

export function replaySessions(csv) {
  const days = new Map();
  for (const bar of parseCandles(csv)) {
    const {day, hm} = clock(bar.t);
    if (hm < '09:30' || hm >= '16:00') continue;
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(bar);
  }
  return [...days.values()].filter(bars => bars.length === 390 &&
    bars.every((bar, i) => !i || bar.t - bars[i - 1].t === 60_000));
}

export function direction(start, end) {
  return end > start ? 'up' : end < start ? 'down' : 'flat';
}

export function indicators(bars) {
  let ema;
  return bars.map((bar, i) => {
    ema = i ? ema + 2 / 21 * (bar.c - ema) : bar.c;
    const window = bars.slice(Math.max(0, i - 19), i + 1);
    const mean = window.reduce((sum, b) => sum + b.c, 0) / window.length;
    const sd = Math.sqrt(window.reduce((sum, b) => sum + (b.c - mean) ** 2, 0) / window.length);
    const moves = bars.slice(Math.max(0, i - 14), i + 1).slice(1)
      .map((b, j) => b.c - bars[Math.max(0, i - 14) + j].c);
    const gain = moves.reduce((sum, move) => sum + Math.max(0, move), 0);
    const loss = moves.reduce((sum, move) => sum + Math.max(0, -move), 0);
    return {
      ema: i >= 19 ? ema : null,
      sma: i >= 19 ? mean : null,
      upper: i >= 19 ? mean + 2 * sd : null,
      lower: i >= 19 ? mean - 2 * sd : null,
      rsi: i < 14 ? null : loss ? 100 - 100 / (1 + gain / loss) : gain ? 100 : 50
    };
  });
}
