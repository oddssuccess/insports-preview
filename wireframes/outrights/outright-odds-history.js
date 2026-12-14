// Retained provider reports and trader actions for O-81001 Group Winner, oldest first.
// Prices with margin are distributor AS's; Base is shared by all distributors.
const outcomes = ['Denmark', 'Greece', 'Poland', 'Scotland'];
const selectedOutcome = 0;
const margin = 0.05;
const books = ['Saba', 'Sbobet'];
const changes = [
  { at: '13:02:10', source: '13:02:09', provider: 'Saba', prices: [3.40, 3.80, 4.20, 4.60] },
  { at: '13:04:20', source: '13:04:19', provider: 'Sbobet', prices: [3.50, 3.90, 4.30, 4.50] },
  { at: '13:05:00', trader: 'ops.chen', action: 'Suspend outright', reason: 'Awaiting final squad announcement', status: 'Suspended' },
  { at: '13:09:00', trader: 'ops.chen', action: 'Resume outright', status: 'Open' },
  { at: '13:14:00', source: '13:13:59', provider: 'Saba', prices: [3.50, 3.70, 4.10, 4.70] },
  { at: '13:21:56', source: '13:21:55', provider: 'Saba', prices: [3.60, 3.60, 3.60, 3.60] },
  { at: '13:21:57', source: '13:21:56', provider: 'Sbobet', prices: [3.80, 3.80, 3.80, 3.80] },
];

// R05A-16: round to three decimals, then step down to the ladder.
function ladder(price) {
  const rounded = Math.round(price * 1000) / 1000;
  const step = rounded < 3 ? 0.01 : rounded < 6 ? 0.05 : rounded < 9 ? 0.1 : 0.5;
  return Math.floor(rounded / step + 1e-9) * step;
}

function stateAt(index) {
  const quotes = {};
  let status = 'Open';
  for (const change of changes.slice(0, index + 1)) {
    if (change.provider) quotes[change.provider] = change.prices;
    if (change.status) status = change.status;
  }
  const fair = Object.fromEntries(Object.entries(quotes).map(([book, prices]) => {
    const implied = prices.map(price => 1 / price);
    const sum = implied.reduce((a, b) => a + b, 0);
    return [book, { sum, fair: implied.map(value => value / sum) }];
  }));
  const reporting = Object.keys(fair);
  const average = outcomes.map((_, i) => reporting.reduce((a, book) => a + fair[book].fair[i], 0) / reporting.length);
  const total = average.reduce((a, b) => a + b, 0);
  const probability = average.map(value => value / total);
  const withMargin = probability.map(p => 1 / (p * (1 + margin)));
  return { quotes, fair, average, probability, withMargin, status };
}

const fixed = (value, digits = 2) => value == null ? '—' : value.toFixed(digits);
const percent = (value) => (value * 100).toFixed(1) + '%';

function table(caption, columns, rows) {
  const element = document.createElement('table');
  element.className = 'grid odds-matrix';
  element.createCaption().textContent = caption;
  const head = element.createTHead().insertRow();
  for (const label of columns) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    head.append(th);
  }
  const body = element.createTBody();
  rows.forEach(([label, ...values], i) => {
    const row = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = label;
    if (i === selectedOutcome && outcomes.includes(label)) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = 'Selected';
      th.append(' ', chip);
    }
    row.append(th);
    for (const value of values) row.insertCell().textContent = value;
  });
  return element;
}

function note(text, className = 'l2') {
  const p = document.createElement('p');
  p.className = className;
  p.textContent = text;
  return p;
}

function renderProviders(panel, index) {
  const { quotes } = stateAt(index);
  panel.replaceChildren(table('Latest provider prices · ' + changes[index].at + ' · Decimal', ['Outcome', ...books],
    outcomes.map((outcome, i) => [outcome, ...books.map(book => fixed(quotes[book]?.[i]))])));
}

function renderGeneration(panel, index) {
  const state = stateAt(index);
  const reporting = books.filter(book => state.fair[book]);
  const suspended = state.status !== 'Open';
  const rows = outcomes.map((outcome, i) => [
    outcome,
    ...reporting.map(book => percent(state.fair[book].fair[i])),
    percent(state.average[i]),
    percent(state.probability[i]),
    fixed(1 / state.probability[i]),
    fixed(state.withMargin[i], 3),
    suspended ? '—' : fixed(ladder(state.withMargin[i])),
  ]);
  const overround = ['Book overround', ...reporting.map(book => percent(state.fair[book].sum - 1)), '', '', '', '', ''];
  panel.replaceChildren(
    note('Proportional de-vig per source, equal-weight average of sources offering each outcome, normalised to 100%. AS template margin 5% applied multiplicatively, then stepped down to the decimal price ladder.', 'change-detail-notice'),
    table('Base consensus', ['Outcome', ...reporting.map(book => book + ' fair'), 'Average', 'Normalised', 'Base', 'With margin', 'AS price'], [...rows, overround]),
  );
  if (suspended) panel.append(note('Outright suspended: Base keeps updating, no AS price is published.'));
}

function renderTrigger(panel, index) {
  const change = changes[index];
  const state = stateAt(index);
  const previous = index > 0 ? stateAt(index - 1) : null;
  const distributorPrice = (s) => s.status === 'Open' ? fixed(ladder(s.withMargin[selectedOutcome])) : '—';
  const card = document.createElement('section');
  card.className = 'change-detail-cause';
  const heading = document.createElement('h4');
  heading.textContent = 'Triggered by';
  const summary = document.createElement('strong');
  summary.textContent = change.provider ? change.provider + ' odds update' : change.trader + ' · ' + change.action;
  card.append(heading, summary);
  if (change.reason) card.append(note('Reason: ' + change.reason));
  const rows = [
    ['Change time', '2026-11-30 ' + change.at],
    ['Outright status', state.status],
    ...(change.provider ? [['Source time', '2026-11-30 ' + change.source], ['Received', '2026-11-30 ' + change.at]] : [['Trader', change.trader], ['Scope', 'Group Winner · O-81001']]),
    ['Previous change', index > 0 ? '2026-11-30 ' + changes[index - 1].at : '—'],
    ['Previous AS price · Denmark', previous ? distributorPrice(previous) : '—'],
    ['AS price · Denmark', distributorPrice(state)],
  ];
  const columns = document.createElement('div');
  columns.className = 'change-detail-columns';
  const left = document.createElement('div');
  left.append(table('Change', ['Field', 'Recorded value'], rows));
  columns.append(left, card);
  panel.replaceChildren(columns);
}

const detail = document.querySelector('[data-tick-detail]');
const detailLinks = [...document.querySelectorAll('[data-detail]')];
const tabs = [...detail.querySelectorAll('[role="tab"]')];
const panels = [...detail.querySelectorAll('[role="tabpanel"]')];
const steps = detail.querySelectorAll('[data-step]');
let selected;

// Table rows run newest first; changes run oldest first.
const changeIndex = (linkIndex) => changes.length - 1 - linkIndex;

function showTick(linkIndex) {
  const time = detailLinks[linkIndex].querySelector('time');
  const headingTime = detail.querySelector('[data-detail-date]');
  headingTime.dateTime = time.dateTime;
  headingTime.textContent = time.textContent;
  selected = linkIndex;
  const index = changeIndex(linkIndex);
  renderProviders(panels[0], index);
  renderGeneration(panels[1], index);
  renderTrigger(panels[2], index);
  for (const step of steps) {
    const next = detailLinks[linkIndex + Number(step.dataset.step)];
    const label = step.dataset.step === '1' ? 'Prev' : 'Next';
    step.disabled = !next;
    step.textContent = next ? label + ' · ' + next.querySelector('time').dateTime.slice(11, 19) : label;
  }
  detail.querySelector('.mb').scrollTop = 0;
}

function showTab(index) {
  tabs.forEach((tab, i) => {
    const active = i === index;
    tab.classList.toggle('on', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    panels[i].hidden = !active;
  });
  detail.querySelector('.mb').scrollTop = 0;
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => showTab(index));
  tab.addEventListener('keydown', (event) => {
    const destinations = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (!(event.key in destinations)) return;
    event.preventDefault();
    showTab(destinations[event.key]);
    tabs[destinations[event.key]].focus();
  });
});
for (const step of steps) step.addEventListener('click', () => showTick(selected + Number(step.dataset.step)));
detailLinks.forEach((link, index) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showTick(index);
    showTab(0);
    detail.removeAttribute('open');
    detail.showModal();
    tabs[0].focus();
  });
});
detail.querySelector('[data-close-detail]').addEventListener('click', (event) => {
  if (detail.matches(':modal')) {
    event.preventDefault();
    detail.close();
  }
});
detail.addEventListener('close', () => {
  detail.open = true;
  showTick(0);
  showTab(0);
});

// Picking a drawn outright from the search suggestions jumps to its screen.
for (const search of document.querySelectorAll('[data-event-search]')) {
  search.addEventListener('change', () => {
    const option = [...search.list.options].find(item => item.value === search.value);
    if (option?.dataset.href) location.hash = option.dataset.href;
    search.value = '';
  });
}

showTick(0);
