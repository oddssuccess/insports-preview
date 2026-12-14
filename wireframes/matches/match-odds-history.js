const providerQuotes = JSON.parse(document.querySelector('[data-odds-provider-quotes]').textContent);
const manualChangeTime = '2026-11-30T13:24:00Z';
const distributorChangeTime = '2026-11-30T13:26:00Z';

function quoteAt(provider, time) {
  return providerQuotes[provider].findLast(([received]) => received <= time);
}

function evidenceTable(caption, columns, rows) {
  const table = document.createElement('table');
  table.className = 'grid odds-matrix';
  table.createCaption().textContent = caption;
  const headings = table.createTHead().insertRow();
  for (const label of columns) {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.textContent = label;
    headings.append(heading);
  }
  const body = table.createTBody();
  for (const [label, ...values] of rows) {
    const row = body.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    for (const value of values) row.insertCell().textContent = value;
  }
  return table;
}

function evidenceNote(text) {
  const note = document.createElement('p');
  note.className = 'l2';
  note.textContent = text;
  return note;
}

// The retained model report for M-270101 records the two anchor markets and Saba's optional 1X2 input.
const retainedFit = {
  at: '2026-11-30T13:21:58Z',
  books: {
    Saba: { weight: 1, source: '13:21:55', received: '13:21:56', total: [1.862915, 2.006283], oneXTwo: [2.237125, 3.213560, 3.427419] },
    Sbobet: { weight: 2, source: '13:21:56', received: '13:21:57', total: [1.915495, 1.948540] },
  },
};

function handicapState(quote) {
  if (!quote) return '—';
  if (quote[1] == null && quote[2] == null) return 'Suspended';
  if (quote[1] == null || quote[2] == null) return 'Incomplete pair';
  return 'Complete pair';
}

// Each two-sided price belongs to one line, including when one side is missing.
function lineTable(caption, books, lines) {
  const table = evidenceTable(caption, ['Line', 'Outcome', ...books], []);
  table.tBodies[0].remove();
  for (const { line, outcomes, selected } of lines) {
    const group = table.createTBody();
    if (selected) group.dataset.selectedLine = '';
    for (const [index, values] of outcomes.entries()) {
      const row = group.insertRow();
      if (index === 0) {
        const heading = document.createElement('th');
        heading.scope = 'rowgroup';
        heading.rowSpan = outcomes.length;
        heading.textContent = line;
        row.append(heading);
      }
      for (const value of values) row.insertCell().textContent = value;
    }
  }
  return table;
}

function renderProviderEvidence(panel, tickIso) {
  const fixture = comparisonFixtures.pohang;
  const books = fixture.books.map(([name]) => name);
  const reports = books.map(book => quoteAt(book, tickIso));
  const fit = tickIso >= retainedFit.at ? retainedFit : null;
  const handicap = fixture.markets.find(market => market.label === 'Full Time — Handicap');
  const handicapSnapshot = handicap.snapshots.findLast(snapshot => snapshot.at <= tickIso);
  const lines = [{
    line: '−0.25', selected: true,
    outcomes: handicap.outcomes.map((outcome, i) => [outcome, ...reports.map(quote => quote?.[i + 1]?.toFixed(2) ?? '—')])
  }];
  if (handicapSnapshot) {
    for (const [index, [line, , selected]] of handicap.lines.entries()) {
      if (selected) continue;
      const outcomes = handicap.outcomes.map((outcome, side) => [outcome, ...books.map((_, book) => {
        const pair = handicapSnapshot.rows[book + 1][index];
        if (!pair) return '—';
        return pair[side] == null ? '—' : comparisonPrice(pair[side], 'malay');
      })]);
      lines.push({line, outcomes});
    }
  }
  const handicapTable = lineTable('Handicap · Malay', books, lines);
  const currentMarket = document.createElement('span');
  currentMarket.className = 'chip';
  currentMarket.textContent = 'This tick';
  handicapTable.caption.append(' ', currentMarket);
  panel.replaceChildren(handicapTable);
  {
    const totals = ['Over', 'Under'].map((outcome, i) => [outcome, ...books.map(book => {
      const value = fit?.books[book]?.total[i];
      return value == null ? '—' : comparisonPrice(value, 'malay');
    })]);
    panel.append(lineTable('Over/Under · Malay', books, [{line: '2.25', outcomes: totals}]));
    const oneXTwo = fixture.markets.find(market => market.label === 'Full Time — 1X2');
    const snapshot = oneXTwo.snapshots.findLast(snap => snap.at <= tickIso);
    const winRows = oneXTwo.outcomes.map((outcome, side) => [outcome, ...books.map((book, i) => {
      if (!fit) return '—';
      const input = fit.books[book]?.oneXTwo?.[side];
      if (input != null) return input.toFixed(6);
      const offered = snapshot?.rows[i + 1][0]?.[side];
      return offered == null ? '—' : comparisonPrice(offered, 'decimal');
    })]);
    panel.append(evidenceTable('1X2 · Decimal', ['Outcome', ...books], winRows));
  }
  const sources = document.createElement('details');
  sources.className = 'change-evidence';
  const summary = document.createElement('summary');
  summary.textContent = 'Source reports and fit eligibility';
  sources.append(summary);
  const sourceRows = books.map((book, i) => {
    const report = reports[i];
    const row = [book, fit?.books[book]?.source ?? '—', report ? report[0].slice(11, 19) : '—', handicapState(report)];
    const input = fit?.books[book];
    row.push(!fit ? '—' : input?.oneXTwo ? 'Handicap, Over/Under, 1X2' : input ? 'Handicap, Over/Under' : 'Excluded · missing away price');
    return row;
  });
  const headings = ['Provider', 'Source time', 'Received', 'Handicap −0.25'];
  headings.push('Inputs used');
  sources.append(evidenceTable('Source reports', headings, sourceRows));
  panel.append(sources);
}

// Rounded single-provider estimates for the 13:21:58 example. Each solves that
// provider's handicap/total targets (plus Saba's draw target), per R05B-07.
// The published fit solves the weighted targets instead (R05A-05).
const fitEstimates = [
  ['Saba', '1.2101', '0.8773', '0.2285', 'Estimate · with 1X2'],
  ['Sbobet', '1.3549', '1.0785', '0.0000', 'Estimate · no 1X2'],
  ['Pinnacle', '—', '—', '—', 'Incomplete handicap'],
];

function renderGeneration(panel, row) {
  const cells = row.cells;
  const at = row.querySelector('time').dateTime;
  const manual = at === manualChangeTime || at === distributorChangeTime;
  const fit = at === retainedFit.at || manual ? retainedFit : null;
  const books = comparisonFixtures.pohang.books.map(([name]) => name);
  const score = cells[3].textContent.trim().replace(/\s*:\s*/, '–');
  const context = panel.querySelector('[data-fit-context]');
  context.textContent = 'Prematch · ' + score + ' · Goal · Regular time';
  if (fit) context.append(manual ? ' · Last base fit at 13:21:58' : ' · Fit at 13:21:58');

  const modelRows = [['Fused', ...[5, 6, 7].map(i => cells[i].textContent.trim()), 'Joint model']];
  if (fit) modelRows.push(...fitEstimates);
  const weights = evidenceTable('Weight', ['Provider', 'Weight', 'Fit share'], fit ? [
    ['Saba', fit.books.Saba.weight, '1/3'],
    ['Sbobet', fit.books.Sbobet.weight, '2/3'],
    ['Pinnacle', 1, 'Excluded']
  ] : books.map(book => [book, '—', '—']));
  const lambdas = evidenceTable('Lambdas', ['Model', 'λₕ', 'λₐ', 'λ₃', 'Fit'], modelRows);
  panel.querySelector('[data-fit-model]').replaceChildren(weights, lambdas);

  const marketPanel = panel.querySelector('[data-fit-markets]');
  marketPanel.replaceChildren();
  const marketColumns = ['Outcome', ...books, 'Consensus'];
  function addMarket(caption, rows) {
    const table = evidenceTable(caption, marketColumns, rows);
    for (const tr of table.tBodies[0].rows) tr.lastElementChild.dataset.consensus = '';
    marketPanel.append(table);
  }
  const handicapFair = [1.986418, 2.013769];
  const totalFair = [1.962705, 2.038740];
  const resultFair = [2.330116, 3.389776, 3.625395];
  // An incomplete provider line can still be inspected on Provider Odds.
  // Only the books used for the retained fit appear as inputs to its mean.
  const quotes = books.map(book => fit && !fit.books[book] ? undefined : quoteAt(book, fit?.at ?? at));
  addMarket('Handicap −0.25 · Malay', ['Home', 'Away'].map((outcome, i) => [
    outcome, ...quotes.map(quote => quote?.[i + 1]?.toFixed(2) ?? '—'),
    fit ? comparisonPrice(handicapFair[i], 'malay') : '—'
  ]));
  addMarket('Over/Under 2.25 · Malay', ['Over', 'Under'].map((outcome, i) => [
    outcome, ...books.map(book => {
      const price = fit?.books[book]?.total[i];
      return price == null ? '—' : comparisonPrice(price, 'malay');
    }), fit ? comparisonPrice(totalFair[i], 'malay') : '—'
  ]));
  addMarket('1X2 · Decimal', ['Home', 'Draw', 'Away'].map((outcome, i) => [
    outcome, ...books.map(book => fit?.books[book]?.oneXTwo?.[i]?.toFixed(6) ?? '—'), fit ? resultFair[i].toFixed(2) : '—'
  ]));

  function pricesAt(index) {
    return [cells[index].textContent.trim(), cells[index + 1].textContent.trim()];
  }

  const evidence = panel.querySelector('[data-pricing-evidence]');
  evidence.replaceChildren();
  evidence.append(evidenceTable('Weighted fair probabilities', ['Provider', 'Handicap P(Home)', 'Total P(Over)', '1X2 P(Draw)'], fit ? [
    ['Saba', '0.513419', '0.519501', '0.295005'],
    ['Sbobet', '0.498419', '0.504501', '—'],
    ['Fitting target', '0.503419', '0.509501', '0.295005']
  ] : [...books, 'Fitting target'].map(label => [label, '—', '—', '—'])));
  evidence.append(evidenceTable('Recorded prices · Malay', ['Price', 'Home', 'Away'], [
    ['Base', ...pricesAt(8)], ['AS · A grade', ...pricesAt(10)]
  ]));
}

function adjustedPrices(row) {
  const previous = row.nextElementSibling;
  return ['Home −0.25 · AS', 'Away +0.25 · AS'].map((label, i) =>
    [label, previous.cells[10 + i].textContent, row.cells[10 + i].textContent]);
}

function renderSettings(panel, row) {
  const instant = row.querySelector('time').dateTime;
  const hasPricingSettings = instant === retainedFit.at || instant === manualChangeTime || instant === distributorChangeTime;

  const settings = [
    ['Saved with change', row.querySelector('time').textContent],
    ['Distributor', 'AS'],
    ['Template · InSports fields', instant === retainedFit.at ? 'Template 16 · Tournament assignment' : 'Template 16'],
    ['Template · Distributor fields', 'Template 16 · AS has no template assigned'],
    ['Market scope', 'Soccer · Goal · Regular time · Handicap'],
    ['Phase', '1D · Match day, prematch'],
    ['Margin', row.cells[4].textContent.trim() + ' Malay spread'],
  ];
  const fitHere = instant === retainedFit.at;
  const weights = Object.entries(retainedFit.books).map(([name, report]) => name + ' ' + report.weight);
  settings.push(
    ['Calibration pull', hasPricingSettings ? '0%' : '—'],
    ['Anchor lines', fitHere ? 'Handicap −0.25 · Total 2.25' : '—'],
    ['Source weights in this fit', fitHere ? weights.join(' · ') : '—'],
  );
  panel.replaceChildren(evidenceTable('Recorded settings', ['Field', 'At this change'], settings));

  if (instant === manualChangeTime) {
    const previous = row.nextElementSibling;
    panel.append(evidenceTable('Trader adjustment · Selected line, all distributors', ['Offset or price (Malay)', 'Before', 'After'], [
      ['Market offset · Home direction', '0.00', '0.00'],
      ['Line offset · Home direction', '0.00', '−0.02'],
      ...adjustedPrices(row),
    ]));
  } else if (instant === distributorChangeTime) {
    panel.append(evidenceTable('Distributor adjustment · Selected line, AS only', ['Offset or price (Malay)', 'Before', 'After'], [
      ['Trader line offset · Home direction', '−0.02', '−0.02'],
      ['AS market offset · Home direction', '0.00', '0.00'],
      ['AS line offset · Home direction', '0.00', '−0.01'],
      ...adjustedPrices(row),
    ]));
  }
}

function renderTrigger(panel, row) {
  const { cells } = row;
  const instant = row.querySelector('time').dateTime;
  const previous = row.nextElementSibling;
  const finalOdds = (record) => record.cells[10].textContent + ' / ' + record.cells[11].textContent;
  const providers = [...cells[2].querySelectorAll('img')].map(icon => icon.alt);
  const { trader, action, scope, reason } = row.dataset;
  const cause = providers.length ? 'Provider odds update' : action ?? cells[2].querySelector('[title]').title;
  const change = evidenceTable('Change', ['Field', 'Recorded value'], [
    ['Event', cause],
    ['Change time', row.querySelector('time').textContent],
    ['Line status', cells[12].textContent.trim()],
    ...(trader ? [[instant === distributorChangeTime ? 'Distributor user' : 'Trader', trader], ['Scope', scope]] : []),
    ...(reason ? [['Reason', reason]] : []),
    ['Previous change', previous ? previous.querySelector('time').textContent + ' · ' + cells[1].textContent + ' earlier' : '—'],
    ['Previous AS · A grade · H / A', previous ? finalOdds(previous) : '—'],
    ['AS · A grade · H / A (Malay)', finalOdds(row)],
  ]);

  const triggerPane = document.createElement('div');
  const causeCard = document.createElement('section');
  causeCard.className = 'change-detail-cause';
  const heading = document.createElement('h4');
  heading.textContent = 'Triggered by';
  const summary = document.createElement('strong');
  if (providers.length) summary.textContent = providers.join(' and ') + ' odds update';
  else if (trader) summary.textContent = trader + ' · ' + action;
  else summary.textContent = 'Template 16 · Phase 1D started';
  causeCard.append(heading, summary);
  if (instant === distributorChangeTime) {
    causeCard.append(evidenceNote('At 13:26:00 distributor AS set its own home offset to −0.01 Malay for this handicap line. Base and other distributors are unchanged.'));
  } else if (instant === manualChangeTime) {
    causeCard.append(evidenceNote('At 13:24:00 the trader set the home offset to −0.02 Malay for this handicap line across all distributors.'));
  } else if (reason) {
    causeCard.append(evidenceNote('The line was closed with no price until a trader reopened it.'));
  } else if (trader) {
    causeCard.append(evidenceNote('The line reopened with the current prices.'));
  } else if (!providers.length) {
    causeCard.append(evidenceNote('Pricing re-ran with the new phase values.'));
  }
  triggerPane.append(causeCard);
  if (instant === retainedFit.at) {
    const reports = providers.map(provider => [provider, retainedFit.books[provider].source, retainedFit.books[provider].received]);
    triggerPane.append(evidenceTable('Provider reports', ['Source', 'Source time', 'Received'], reports));
  } else if (providers.length) {
    const reports = providers.map(provider => {
      const quote = quoteAt(provider, instant);
      return [provider, '—', quote ? quote[0].slice(11, 19) : '—'];
    });
    triggerPane.append(evidenceTable('Last quote before the change', ['Source', 'Source time', 'Received'], reports));
  }
  const columns = document.createElement('div');
  columns.className = 'change-detail-columns';
  const changePane = document.createElement('div');
  changePane.append(change);
  columns.append(changePane, triggerPane);
  panel.replaceChildren(columns);
}

const detail = document.querySelector('[data-tick-detail]');
const detailLinks = [...document.querySelectorAll('[data-detail]')];
const tabs = [...detail.querySelectorAll('[role="tab"]')];
const panels = [...detail.querySelectorAll('[role="tabpanel"]')];
const steps = detail.querySelectorAll('[data-step]');
let selected;

function showTick(index) {
  const row = detailLinks[index].closest('tr');
  const time = row.querySelector('time');
  const headingTime = detail.querySelector('[data-detail-date]');
  headingTime.dateTime = time.dateTime;
  headingTime.textContent = time.textContent;
  selected = index;
  renderProviderEvidence(panels[0], time.dateTime);
  renderGeneration(panels[1], row);
  renderSettings(panels[2], row);
  renderTrigger(panels[3], row);
  for (const step of steps) {
    const next = detailLinks[index + Number(step.dataset.step)];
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
    const destinations = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    };
    if (!(event.key in destinations)) return;
    event.preventDefault();
    const target = destinations[event.key];
    showTab(target);
    tabs[target].focus();
  });
});
for (const step of steps) {
  step.addEventListener('click', () => showTick(selected + Number(step.dataset.step)));
}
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
  showTick(2);
  showTab(0);
});

showTick(2);
