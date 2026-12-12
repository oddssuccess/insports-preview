(() => {
  const filter = document.getElementById('history-filter');
  const input = document.getElementById('history-query');
  const status = document.getElementById('history-count');
  const groups = [...document.querySelectorAll('.history-group')].map(section => ({
    section,
    pages: [...section.querySelectorAll('.history-item')].map(page => ({
      page,
      name: page.querySelector('.history-name').textContent.toLowerCase(),
    })),
  }));

  function update() {
    const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let total = 0;
    for (const { section, pages } of groups) {
      let matches = 0;
      for (const { page, name } of pages) {
        page.hidden = !terms.every(term => name.includes(term));
        if (!page.hidden) matches++;
      }
      section.hidden = matches === 0;
      total += matches;
    }
    status.textContent = total ? `顯示 ${total} 個畫面` : '找不到符合的畫面';
  }

  filter.hidden = false;
  input.addEventListener('input', update);
  update();
})();
