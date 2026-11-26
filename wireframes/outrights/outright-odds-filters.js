// Sample canonical offers shared by the outright odds views.
const outrightOffers = [
  { id: 'O-81001', name: 'International Cup 2026 · Group A', providerIds: ['SA-O81001', 'SBO-O81001', 'PI-O81001'] },
  { id: 'O-81002', name: 'International Cup 2026 · Group B', providerIds: ['SA-O81002'], status: 'pending' },
  { id: 'O-81010', name: 'English Premier League 2026/2027', providerIds: ['SA-O81010', 'SBO-O81010'], status: 'open' },
  { id: 'O-81020', name: 'UEFA Nations League 2026/2027 · League B Group 4', providerIds: ['SA-O81020', 'SBO-O81020'], status: 'closed' }
];

document.querySelectorAll('[data-outright-view]').forEach(board => {
  const sport = board.querySelector('[data-sport]');
  const status = board.querySelector('[data-status]');
  const search = board.querySelector('[data-search]');
  const picker = board.querySelector('[data-offer-select]');
  const empty = board.querySelector('[data-outright-empty]');
  const pageLinks = board.querySelectorAll('.page-head a');
  // The canonical odds list searches canonical names and IDs only; other views also match provider IDs.
  const searchProviderIds = board.dataset.outrightView !== 'odds';
  // Boards that list one row per market filter status on each row, not on the whole offer.
  const marketRows = [...board.querySelectorAll('[data-market-status]')];
  let selected = board.dataset.defaultOffer;
  let pinned = '';

  const params = new URLSearchParams(location.search);
  const heading = board.closest('.frame').previousElementSibling;
  if ((location.hash || '#s1') === '#' + heading.id) {
    const savedSport = params.get('sport');
    if ([...sport.options].some(option => option.value === savedSport)) sport.value = savedSport;
    const savedStatus = params.get('status');
    if ([...status.options].some(option => option.value === savedStatus)) status.value = savedStatus;
    if (params.has('q')) search.value = params.get('q');
    if (outrightOffers.some(offer => offer.id === params.get('offer'))) {
      pinned = selected = params.get('offer');
    }
  }

  function update() {
    const query = search.value.trim().toLowerCase();
    const offers = outrightOffers.filter(offer => {
      const availability = offer.id === 'O-81001' ? board.dataset.groupAStatus
        : offer.id === 'O-81002' && board.dataset.groupBStatus || offer.status;
      return sport.value === 'Soccer' && (marketRows.length || !status.value || status.value === availability) &&
        (!pinned || picker || offer.id === pinned) &&
        [offer.id, offer.name, ...(searchProviderIds ? offer.providerIds : [])].some(term => term.toLowerCase().includes(query));
    });
    if (!offers.some(offer => offer.id === selected)) selected = offers[0]?.id || '';
    if (picker) {
      for (const option of picker.options) option.hidden = !offers.some(offer => offer.id === option.value);
      picker.value = selected;
    }
    const visible = picker ? offers.filter(offer => offer.id === selected) : offers;
    for (const group of board.querySelectorAll('[data-offer]')) {
      group.hidden = !visible.some(offer => offer.id === group.dataset.offer);
    }
    for (const row of marketRows) {
      if (status.value && row.dataset.marketStatus !== status.value) row.hidden = true;
    }
    for (const band of board.querySelectorAll('[data-tournament]')) {
      band.hidden = ![...band.querySelectorAll('[data-offer]')].some(row => !row.hidden);
    }
    empty.hidden = marketRows.length ? marketRows.some(row => !row.hidden) : offers.length > 0;
    const linkedOffer = pinned || (picker && selected !== outrightOffers[0].id ? selected : '');
    for (const link of pageLinks) {
      const url = new URL(link.href);
      url.search = '';
      if (linkedOffer && visible.some(offer => offer.id === linkedOffer)) url.searchParams.set('offer', linkedOffer);
      if (sport.value !== 'Soccer') url.searchParams.set('sport', sport.value);
      if (status.value) url.searchParams.set('status', status.value);
      if (query) url.searchParams.set('q', search.value.trim());
      link.href = url.href;
    }
  }

  for (const control of [sport, status, search]) control.addEventListener('input', () => {
    pinned = '';
    update();
  });
  picker?.addEventListener('change', () => {
    pinned = selected = picker.value;
    update();
  });
  board.querySelectorAll('[data-clear]').forEach(button => button.addEventListener('click', () => {
    sport.value = 'Soccer';
    status.value = search.value = pinned = '';
    selected = outrightOffers[0].id;
    update();
  }));
  board.querySelector('[data-refresh]')?.addEventListener('click', update);
  update();
});
