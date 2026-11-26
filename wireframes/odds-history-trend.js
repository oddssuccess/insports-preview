function collectCandles(points, outcome, interval) {
  const candles = [];
  let candle;

  for (const { time, [outcome]: price } of points) {
    if (!Number.isFinite(price)) {
      candle = undefined;
      continue;
    }

    const bucket = Math.floor(time / interval);
    if (!candle || candle.bucket !== bucket) {
      candle = { bucket, start: time, end: time, open: price, high: price, low: price, close: price };
      candles.push(candle);
      continue;
    }

    candle.end = time;
    candle.high = Math.max(candle.high, price);
    candle.low = Math.min(candle.low, price);
    candle.close = price;
  }

  return candles;
}

function readOddsPoint(stamp, home, away) {
  const fullDate = stamp.includes('T');
  const clock = fullDate ? stamp.split('T')[1].replace(/Z$/, '') : stamp.trim();
  const [hour, minute, second] = clock.split(':').map(Number);
  const price = value => Number.parseFloat(String(value).replace('−', '-'));
  return {
    label: clock.replace(/\.000$/, ''),
    time: fullDate ? Date.parse(stamp) / 1000 : hour * 3600 + minute * 60 + second,
    home: price(home),
    away: price(away),
  };
}

// Use the table's retained observations and leave gaps when prices are unavailable.
document.querySelectorAll('[data-odds-trend]').forEach(canvas => {
  const figure = canvas.closest('figure');
  const table = figure.nextElementSibling.querySelector('table');
  const outcome = figure.querySelector('[data-odds-outcome]');
  const interval = figure.querySelector('[data-odds-interval]');
  const providerData = figure.querySelector('[data-odds-provider-quotes]');
  const quotes = providerData ? JSON.parse(providerData.textContent) : {};
  const sources = [...figure.querySelectorAll('[data-odds-provider]')].map(button => ({
    button,
    name: button.dataset.oddsProvider,
    points: (quotes[button.dataset.oddsProvider] || []).map(fields => readOddsPoint(...fields)).sort((a,b) => a.time-b.time),
  }));
  const [timeColumn, homeColumn, awayColumn] = canvas.dataset.oddsTrend.split(',').map(Number);
  const points = Array.from(table.tBodies[0].rows, row => readOddsPoint(
    row.cells[timeColumn].querySelector('time[datetime]')?.dateTime || row.cells[timeColumn].textContent.trim(),
    row.cells[homeColumn].textContent,
    row.cells[awayColumn].textContent,
  )).filter(point => Number.isFinite(point.time)).sort((a,b) => a.time-b.time);
  const context = canvas.getContext('2d');
  if (!context) return;

  function render() {
    const bucketSize = Number(interval.value);
    const candles = collectCandles(points, outcome.value, bucketSize);
    const selected = sources.filter(source => source.button.getAttribute('aria-pressed') === 'true');
    const overlay = selected.flatMap(source => source.points);
    const overlayPrices = overlay.map(point => point[outcome.value]).filter(Number.isFinite);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const density = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    if (!candles.length && !overlayPrices.length) return;

    const timeline = points.concat(overlay).sort((a, b) => a.time - b.time);
    const first = timeline[0];
    const last = timeline.at(-1);
    const left = 52;
    const right = width - 12;
    const top = 8;
    const bottom = height - 21;
    const minPrice = Math.min(...candles.map(candle => candle.low), ...overlayPrices);
    const maxPrice = Math.max(...candles.map(candle => candle.high), ...overlayPrices);
    const padding = Math.max(0.005, (maxPrice - minPrice) * 0.1);
    const low = minPrice - padding;
    const high = maxPrice + padding;
    const x = time => left + 5 + (time - first.time) / Math.max(1, last.time - first.time) * (right - left - 10);
    const y = price => bottom - (price - low) / (high - low) * (bottom - top);

    const style = getComputedStyle(canvas);
    context.font = `12px ${style.fontFamily}`;
    context.textAlign = 'left';
    context.fillStyle = style.getPropertyValue('--muted').trim();
    context.strokeStyle = style.getPropertyValue('--line-soft').trim();
    for (const tick of [low, (low + high) / 2, high]) {
      const position = y(tick);
      context.beginPath();
      context.moveTo(left, position);
      context.lineTo(right, position);
      context.stroke();
      context.fillText(tick.toFixed(2), 8, position + 4);
    }
    context.fillText(first.label, left, bottom + 17);
    if (first.time !== last.time) {
      context.textAlign = 'right';
      context.fillText(last.label, right, bottom + 17);
    }

    const upColor = style.getPropertyValue('--ok').trim();
    const downColor = style.getPropertyValue('--bad').trim();
    const flatColor = style.getPropertyValue('--muted').trim();
    for (const candle of candles) {
      const position = x((candle.start + candle.end) / 2);
      const open = y(candle.open);
      const close = y(candle.close);
      context.fillStyle = candle.close === candle.open ? flatColor : candle.close > candle.open ? upColor : downColor;
      context.fillRect(position - 0.5, y(candle.high), 1, y(candle.low) - y(candle.high));
      context.fillRect(position - 5, Math.min(open, close), 10, Math.max(1, Math.abs(open - close)));
    }

    for (const source of selected) {
      const lineStyle = getComputedStyle(source.button, '::before').borderTopStyle;
      const patterns = { solid: [], dashed: [7, 4], dotted: [2, 3] };
      context.setLineDash(patterns[lineStyle] || []);
      context.strokeStyle = style.getPropertyValue('--mark').trim();
      context.fillStyle = context.strokeStyle;
      context.lineWidth = 1.4;
      let previous;
      for (const point of source.points) {
        const price = point[outcome.value];
        if (!Number.isFinite(price)) {
          previous = undefined;
          continue;
        }
        context.beginPath();
        if (previous) {
          context.moveTo(x(previous.time), y(previous[outcome.value]));
          context.lineTo(x(point.time), y(price));
          context.stroke();
          context.beginPath();
        }
        context.arc(x(point.time), y(price), 2, 0, 2 * Math.PI);
        context.fill();
        previous = point;
      }
    }
    const series = selected.length ? ' With ' + selected.map(source => source.name).join(', ') + ' quotes.' : '';
    canvas.setAttribute('aria-label', `${outcome.selectedOptions[0].text} odds candles at ${interval.selectedOptions[0].text} intervals.${series}`);
  }

  outcome.addEventListener('change', render);
  interval.addEventListener('change', render);
  for (const {button} of sources) button.addEventListener('click', () => {
    const pressed = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(pressed));
    button.classList.toggle('pri', pressed);
    render();
  });
  new ResizeObserver(render).observe(canvas);
  document.fonts.ready.then(render);
  render();
});
