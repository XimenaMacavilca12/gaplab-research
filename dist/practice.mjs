import {api,owner} from './account.mjs';
import {clock} from './engine.mjs';
import {direction, historyBars, indicators, replaySessions, revealBars} from './practice-data.mjs';

const tools = {
  ema: {label:'20 EMA', color:'#1d7468', lines:['ema']},
  sma: {label:'20 SMA', color:'#934097', lines:['sma']},
  bands: {label:'Bollinger Bands', color:'#965b12', lines:['upper','lower','sma']},
  opening: {label:'15m Opening Range', color:'#3f5fa2'},
  rsi: {label:'14-bar RSI', color:'#6940a2'},
  gap: {label:'Fair Value Gaps', color:'#00765e'}
};

const strategies = [
  ['Trend pullback','20 EMA or 20 SMA','Find a market making higher highs and higher lows, or lower highs and lower lows. Watch for a pullback toward the average, then a candle that closes back in the trend direction. A flat average or repeatedly crossed line makes this setup less clear.'],
  ['Opening-range breakout','15m Opening Range','Mark the first 15 minutes after the New York open. Watch for a candle that closes above the high or below the low. Note whether the move holds outside the range or quickly returns inside.'],
  ['Opening-range fade','15m Opening Range','Look for price to briefly move outside the opening range and then close back inside. Form a hypothesis that price moves back toward the middle of the range. A sustained move outside weakens that idea.'],
  ['Bollinger mean reversion','Bollinger Bands and 14-bar RSI','In a sideways market, watch for a move beyond a band that closes back inside. Check whether momentum is cooling. In a strong trend, touching a band alone gives little information about when price will turn.'],
  ['Fair value gap (FVG)','Fair Value Gaps','An FVG is a price zone left between the first and third candles in a three-candle move. Watch how price behaves if it revisits the zone. A close away from the gap can support a continuation hypothesis.'],
  ['Inversion fair value gap (IFVG)','Fair Value Gaps','Start with a visible gap. Wait for price to close beyond the far edge, then watch if it retests the zone from the other side. An intrabar wick across the edge leaves the inversion unconfirmed.'],
  ['Liquidity sweep','Opening Range or visible swing highs/lows','Mark a clear prior high or low. Watch for a wick past that level followed by a close back inside. Compare that with a close and follow-through beyond the level, which fits a breakout instead.'],
  ['Head and shoulders','Visible swings; optional 20 SMA','Look for three peaks with the middle peak highest. Connect the lows between the peaks to find the neckline. Watch for a close below it. Invert the pattern for an upside hypothesis.']
];

let sessions, loading, failure, round, previous, strategy = 'No strategy selected';
let correct = 0, scored = 0, speed = 500, timer, chartObserver;
const overlays = new Set();

export function practicePage() {
  return `<div class="page-title"><div><h1>Market replay</h1><p>Pick a direction before the next five historical MNQ candles appear.</p></div></div>
  <div class="savebar"><button class="button small" id="myRounds">Account &amp; history</button></div><div class="practice-layout">
    <section class="panel practice-board" aria-labelledby="practice-chart-title">
      <div class="practice-heading"><div><h2 id="practice-chart-title">MNQ · 1 minute</h2><p id="practice-time">Loading historical candles…</p></div><span id="practice-score">0 / 0 correct</span></div>
      <div class="practice-active" id="practice-active" aria-label="Active indicators"></div>
      <div id="practice-chart" class="practice-chart"><canvas role="img" aria-label="Historical MNQ candlesticks"></canvas></div>
      <div class="practice-controls">
        <button class="button primary" id="practice-up" disabled>Predict up</button>
        <button class="button" id="practice-down" disabled>Predict down</button>
        <button class="button" id="practice-next" disabled>New round</button>
        <label>Replay speed <select id="practice-speed"><option value="900">Slow</option><option value="500">Normal</option><option value="180">Fast</option></select></label>
      </div>
      <p id="practice-status" role="status"></p>
      <div class="savebar"><button hidden class="button primary" id="saveRound">Save round</button><span role="status" id="saveNote"></span><button class="button small" id="viewSaved" hidden>View saved round</button></div><details class="practice-data"><summary>Data and scoring</summary><p>Historical MNQ=F one-minute bars from Gaplab’s saved <a href="time-study/source-manifest.json">Yahoo Finance data snapshot</a>. Rounds use complete New York regular sessions. Up or down is the fifth revealed candle’s close versus the close when you guessed. Equal closes are ties. This browser session tracks directional accuracy.</p></details>
    </section>
    <div class="practice-sidebar">
      <section class="panel" aria-labelledby="practice-indicators-title">
        <h2 id="practice-indicators-title">Indicators</h2><p>Drag one onto the chart or click to add it.</p>
        <div id="practice-tools">${Object.entries(tools).map(([key, tool]) => `<button class="button small" draggable="true" data-practice-tool="${key}" aria-pressed="false">${tool.label}</button>`).join('')}</div>
      </section>
      <section class="panel" aria-labelledby="practice-strategies-title">
        <h2 id="practice-strategies-title">Strategy cheat sheet</h2>
        <label>Strategy for this round<select id="practice-strategy"><option>No strategy selected</option>${strategies.map(([name]) => `<option>${name}</option>`).join('')}</select></label>
        ${strategies.map(([name, aids, explanation]) => `<details data-practice-strategy><summary>${name}</summary><p><strong>Chart tools</strong> · ${aids}</p><p>${explanation}</p></details>`).join('')}
      </section>
    </div>
  </div>`;
}

function startRound() {
  const choices = sessions.filter(bars => bars !== previous);
  const bars = (choices.length ? choices : sessions)[Math.floor(Math.random() * (choices.length || sessions.length))];
  const cursor = historyBars - 1 + Math.floor(Math.random() * (bars.length - historyBars - revealBars + 1));
  previous = bars;
  round = {bars, cursor, index:cursor, guess:null, result:null};
  refresh();
}

function guess(value) {
  if (!round || round.guess) return;
  round.guess = value;
  round.rid=crypto.randomUUID();
  round.owner=owner();
  round.strategy = strategy;
  refresh();
  timer = setInterval(() => {
    round.index++;
    if (round.index === round.cursor + revealBars) {
      clearInterval(timer);
      const start = round.bars[round.cursor].c;
      const end = round.bars[round.index].c;
      round.result = direction(start, end);
      if (round.result !== 'flat') {
        scored++;
        if (round.result === round.guess) correct++;
      }
    }
    refresh();
  }, speed);
}

const el = id => document.getElementById(id);

function toggleTool(key, addOnly = false) {
  if (!Object.hasOwn(tools, key)) return;
  if (overlays.has(key) && !addOnly) overlays.delete(key);
  else overlays.add(key);
  refresh();
}

function refresh() {
  if (!el('practice-time')) return;
  el('practice-score').textContent = `${correct} / ${scored} correct`;
  el('practice-up').disabled = el('practice-down').disabled = !round || !!round.guess;
  el('practice-next').disabled = !round || (!!round.guess && !round.result);
  document.querySelectorAll('[data-practice-tool]').forEach(button => {
    button.setAttribute('aria-pressed', overlays.has(button.dataset.practiceTool));
  });
  const active = el('practice-active');
  active.replaceChildren(...[...overlays].map(key => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'practice-chip';
    button.textContent = `${tools[key].label} ×`;
    button.setAttribute('aria-label', `Remove ${tools[key].label}`);
    button.addEventListener('click', () => {
      toggleTool(key);
      document.querySelector(`[data-practice-tool="${key}"]`)?.focus();
    });
    return button;
  }));
  const status = el('practice-status');
  if (!round) {
    status.textContent = failure || 'Loading a historical session…';
    return;
  }
  const candle = round.bars[round.index];
  const {day, hm} = clock(candle.t);
  el('practice-time').textContent = `${day} · ${hm} ET · Close ${candle.c.toFixed(2)}`;
  let message = 'Will the close be higher or lower in five candles?';
  if (round.guess) message = `Prediction locked: ${round.guess}. Replaying historical candles…`;
  if (round.result) {
    const delta = candle.c - round.bars[round.cursor].c;
    const outcome = round.result === 'flat' ? 'Tie · not scored' :
      round.result === round.guess ? 'Correct' : 'Missed';
    message = `${outcome}. You picked ${round.guess}; the close moved ${delta >= 0 ? '+' : ''}${delta.toFixed(2)} points (${round.result}). Strategy: ${round.strategy}.`;
  }
  if (status.textContent !== message) status.textContent = message;
  const save=el('saveRound');
  el('viewSaved').hidden=!round.saved||round.owner!==owner();
  save.hidden=!round.result||!round.owner||round.owner!==owner()||!!round.saved;
  el('saveNote').textContent=round.note||(round.saved?'Saved to private history.':!owner()?'Sign in before predicting to save your result.':round.guess&&round.owner!==owner()?'Start a new round to save.':'');
  drawChart();
}

export function unbindPractice() {
  chartObserver?.disconnect();
}

export function bindPractice() {
  el('viewSaved').onclick=()=>el('accountOpen').click();
  el('myRounds').onclick=()=>el('accountOpen').click();
  el('saveRound').onclick=async e=>{
    const selected=round,btn=e.currentTarget;
    btn.disabled=true;
    try{
      const {saved}=await api('save',{rid:selected.rid,owner:selected.owner,guess:selected.guess,strategy:selected.strategy,bar:selected.bars[selected.cursor].t});
      selected.saved=true;
      selected.note=saved?'Saved to private history.':'Already saved.';
    }catch(err){selected.note=err.message}
    finally{btn.disabled=false;refresh()}
  };
  const chart = el('practice-chart');
  chartObserver = new ResizeObserver(drawChart);
  chartObserver.observe(chart);
  el('practice-up').onclick = () => guess('up');
  el('practice-down').onclick = () => guess('down');
  el('practice-next').onclick = startRound;
  const speedSelect = el('practice-speed');
  speedSelect.value = speed;
  speedSelect.onchange = () => { speed = Number(speedSelect.value); };
  const strategySelect = el('practice-strategy');
  strategySelect.value = strategy;
  strategySelect.onchange = () => {
    strategy = strategySelect.value;
    document.querySelectorAll('[data-practice-strategy]').forEach(details => {
      if (details.querySelector('summary').textContent === strategy) details.open = true;
    });
  };
  document.querySelectorAll('[data-practice-tool]').forEach(button => {
    button.onclick = () => toggleTool(button.dataset.practiceTool);
    button.ondragstart = event => event.dataTransfer.setData('text/plain', button.dataset.practiceTool);
  });
  chart.ondragover = event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; };
  chart.ondrop = event => { event.preventDefault(); toggleTool(event.dataTransfer.getData('text/plain'), true); };
  if (!loading) {
    loading = fetch(new URL('./time-study/mnq.csv', import.meta.url))
      .then(response => {
        if (!response.ok) throw Error('Historical candles unavailable.');
        return response.text();
      })
      .then(csv => {
        sessions = replaySessions(csv);
        if (!sessions.length) throw Error('No complete sessions.');
        startRound();
      }).catch(() => { failure = 'Historical candles could not load. Reload the page to try again.'; refresh(); });
  }
  refresh();
}

function drawChart() {
  const canvas = el('practice-chart')?.querySelector('canvas');
  if (!canvas || !round) return;
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (width < 120 || height < 120) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.font = '11px system-ui';
  const end = round.index;
  const start = Math.max(0, end - historyBars + 1);
  const all = round.bars.slice(0, end + 1);
  const visible = all.slice(start);
  const values = indicators(all).slice(start);
  const left = 10, right = width - 69, top = 16;
  const bottom = height - (overlays.has('rsi') ? 105 : 29);
  const step = (right - left) / visible.length;
  const x = i => left + (i + .5) * step;
  const levels = overlays.has('opening') ? [
    Math.max(...all.slice(0, 15).map(b => b.h)),
    Math.min(...all.slice(0, 15).map(b => b.l))
  ] : [];
  const lineValues = [...overlays].flatMap(key => (tools[key].lines || [])
    .flatMap(line => values.map(v => v[line]).filter(Number.isFinite)));
  const low = Math.min(...visible.map(b => b.l), ...levels, ...lineValues);
  const high = Math.max(...visible.map(b => b.h), ...levels, ...lineValues);
  const pad = Math.max((high - low) * .06, .25);
  const y = v => bottom - (v - low + pad) / (high - low + 2 * pad) * (bottom - top);
  function line(x1, y1, x2, y2, color) {
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const p = low - pad + (high - low + 2 * pad) * i / 4;
    line(left, y(p), right, y(p), '#e3eae4');
    ctx.fillStyle = '#465950';
    ctx.fillText(p.toFixed(2), right + 5, y(p) + 4);
  }
  if (overlays.has('gap')) {
    for (let i = 2; i < visible.length; i++) {
      const a = visible[i - 2], c = visible[i];
      const bullish = a.h < c.l;
      if (!bullish && a.l <= c.h) continue;
      const lower = bullish ? a.h : c.h, upper = bullish ? c.l : a.l;
      const mitigation = visible.findIndex((b, j) => j > i && (bullish ? b.l <= lower : b.h >= upper));
      ctx.fillStyle = bullish ? '#41a48c40' : '#be625940';
      ctx.fillRect(x(i), y(upper), Math.max(step, (mitigation < 0 ? right : x(mitigation)) - x(i)), y(lower)-y(upper));
    }
  }
  if (round.guess) {
    const split = x(round.cursor - start) + step / 2;
    ctx.fillStyle = '#dceae66e';
    ctx.fillRect(split, top, right - split, bottom - top);
    line(split, top, split, bottom, '#598e7a');
  }
  visible.forEach((bar, i) => {
    const color = bar.c >= bar.o ? '#16735e' : '#aa4f43';
    line(x(i), y(bar.h), x(i), y(bar.l), color);
    ctx.fillStyle = color;
    const body = Math.max(2, step * .56);
    ctx.fillRect(x(i) - body / 2, Math.min(y(bar.o), y(bar.c)), body, Math.max(1, Math.abs(y(bar.o) - y(bar.c))));
  });
  function series(key, scale, color) {
    let last = null;
    values.forEach((value, i) => {
      if (value[key] === null) return;
      const current = [x(i), scale(value[key])];
      if (last) line(...last, ...current, color);
      last = current;
    });
  }
  if (levels.length) {
    ctx.setLineDash([5, 4]);
    levels.forEach(p => line(left, y(p), right, y(p), tools.opening.color));
    ctx.setLineDash([]);
  }
  for (const key of overlays) {
    const tool = tools[key];
    tool.lines?.forEach(metric => series(metric, y, tool.color));
  }
  if (overlays.has('rsi')) {
    const scale = v => height - 24 - v * .64;
    for (const level of [30, 70]) {
      line(left, scale(level), right, scale(level), '#d8cbe8');
      ctx.fillStyle = tools.rsi.color;
      ctx.fillText(`RSI ${level}`, right + 5, scale(level) + 4);
    }
    series('rsi', scale, tools.rsi.color);
  }
  ctx.fillStyle = '#465950';
  const ticks = width < 420 ? 3 : 5;
  for (let i = 0; i < ticks; i++) {
    const index = Math.round(i * (visible.length - 1) / (ticks - 1));
    ctx.fillText(clock(visible[index].t).hm, Math.max(left,x(index) - 15), height - 7);
  }
  canvas.setAttribute('aria-label', `MNQ candles through ${clock(visible.at(-1).t).hm} Eastern, last close ${visible.at(-1).c.toFixed(2)}`);
}
