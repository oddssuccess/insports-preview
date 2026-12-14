/* 依網址帶入的賽事編號，開啟對應的賽果或冠軍盤結算示意資料。 */
(() => {
  const params = new URLSearchParams(window.location.search);
  const matchId = params.get("match_id")?.trim().toUpperCase();
  if (matchId) {
    const match = [...document.querySelectorAll("[data-match-result-id]")]
      .find((item) => item.dataset.matchResultId === matchId);
    const anchor = match?.closest(".frame")?.previousElementSibling?.id;
    if (anchor && window.location.hash !== `#${anchor}`) window.location.hash = anchor;
  }

  const results = document.querySelector("[data-outright-results]");
  if (!results) return;
  const search = results.querySelector("[data-outright-result-search]");
  const groups = [...results.querySelectorAll("[data-outright-id]")];
  const empty = results.querySelector("[data-outright-results-empty]");
  const filter = (outrightId) => {
    const query = search.value.trim().toUpperCase();
    const terms = query.split(/\s+/).filter(Boolean);
    for (const group of groups) {
      group.hidden = outrightId
        ? group.dataset.outrightId !== outrightId
        : !terms.every((term) => group.textContent.toUpperCase().includes(term));
    }
    empty.hidden = groups.some((group) => !group.hidden);
  };
  const outrightId = params.get("outright_id")?.trim().toUpperCase() ?? "";
  search.value = outrightId;
  search.addEventListener("input", () => filter());
  results.querySelector("[data-outright-result-clear]").addEventListener("click", () => {
    search.value = "";
    filter();
    search.focus();
  });
  filter(outrightId);
})();
