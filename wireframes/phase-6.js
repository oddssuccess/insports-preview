/* 第六階段本機互動範例，僅操作目前頁面的示意資料。 */
(() => {
  const tokens = (value) => value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const contains = (text, words) => words.every((word) => text.toLowerCase().includes(word));

  const preparePreview = (form) => {
    const reason = form.elements.namedItem("reason");
    const description = form.elements.namedItem("description");
    const message = form.querySelector("[data-preview-message]");
    const validate = () => {
      if (description) {
        description.required = reason.value === "other";
        description.setCustomValidity(description.required && !description.value.trim() ? "Enter a description for Other." : "");
      }
      message.hidden = true;
    };
    form.addEventListener("input", validate);
    form.addEventListener("change", validate);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      message.hidden = false;
    });
    validate();
  };

  const list = document.querySelector("[data-bet-list]");
  if (!list) return;

  const popover = list.querySelector("#bet-actions-menu");
  const dialog = list.querySelector("[data-bet-dialog]");
  const reasonText = popover.querySelector("[data-bet-action-reason]");
  const actionButtons = [...popover.querySelectorAll("[data-bet-action]")];
  const triggers = [...list.querySelectorAll("[data-bet-id]")];
  let active;
  let opener;

  const closeMenu = (restoreFocus = false) => {
    if (popover.matches(":popover-open")) popover.hidePopover();
    active?.setAttribute("aria-expanded", "false");
    if (restoreFocus) active?.focus();
    active = null;
  };

  const positionMenu = () => {
    if (!active || !popover.matches(":popover-open")) return;
    const button = active.getBoundingClientRect();
    if (button.bottom <= 0 || button.top >= window.innerHeight ||
        button.right <= 0 || button.left >= window.innerWidth) {
      closeMenu();
      return;
    }
    const { width, height } = popover.getBoundingClientRect();
    popover.style.left = `${Math.max(8, Math.min(button.right - width, window.innerWidth - width - 8))}px`;
    popover.style.top = `${button.bottom + height + 12 <= window.innerHeight
      ? button.bottom + 4 : Math.max(8, button.top - height - 4)}px`;
  };

  const renderLegs = (body, cell, kind) => {
    body.replaceChildren(...[...cell.querySelectorAll(":scope > .mt-10")].map((leg) => {
      const row = document.createElement("tr");
      const name = leg.querySelector("b").textContent;
      const market = leg.querySelector(":scope > div:not(.l2)").textContent;
      const event = leg.querySelector(".l2").textContent.match(/[MO]-\d+/)?.[0] || "";
      const current = leg.dataset.grade;
      const grades = (leg.dataset.grades || "").split("|").filter(Boolean);
      const selection = document.createElement("td");
      selection.innerHTML = "<b></b><div class=\"l2\"></div>";
      selection.querySelector("b").textContent = name;
      selection.querySelector(".l2").textContent = [market, event].filter(Boolean).join(" · ");
      const now = document.createElement("td");
      const token = document.createElement("span");
      token.className = current ? "grade-token" : "grade-token waiting";
      token.textContent = current || "—";
      now.append(token);
      const choice = document.createElement("td");
      const editable = kind === "rollback" ? grades.length > 0 : !current && grades.length > 0;
      if (editable) {
        const select = document.createElement("select");
        select.className = "box";
        select.setAttribute("aria-label", `${kind === "rollback" ? "New grade" : "Grade"} for ${name}`);
        if (kind === "settle") {
          select.required = true;
          select.append(new Option("—", ""));
        }
        grades.forEach((grade) => select.append(new Option(grade, grade, false, grade === current)));
        select.dataset.current = current || "";
        choice.append(select);
        if (leg.hasAttribute("data-dead-heat")) {
          const label = document.createElement("label");
          const tied = document.createElement("input");
          Object.assign(tied, { type: "number", min: 2, step: 1, className: "box", value: leg.dataset.tied || "" });
          tied.dataset.tied = "";
          tied.dataset.current = leg.dataset.tied || "";
          tied.style.width = "5em";
          tied.setAttribute("aria-label", `Tied selections for ${name}`);
          label.append("Tied ", tied);
          choice.append(" ", label);
        }
      } else {
        choice.textContent = "—";
      }
      row.append(selection, now, choice);
      return row;
    }));
  };

  const prepareBetGrade = (form, kind) => {
    const message = form.querySelector("[data-preview-message]");
    const modes = [...form.querySelectorAll("[data-correction]")];
    const description = form.elements.namedItem("description");
    const validate = () => {
      const mode = form.querySelector('[type="radio"]:checked')?.value || "grade";
      modes.forEach((block) => {
        block.hidden = block.dataset.correction !== mode;
        block.querySelectorAll("select, textarea, input").forEach((field) => { field.disabled = block.hidden; });
      });
      const selects = [...form.querySelectorAll("[data-bet-legs] select")];
      selects.forEach((select) => {
        const tied = select.parentElement.querySelector("[data-tied]");
        if (!tied) return;
        const win = select.value === "Win";
        tied.closest("label").hidden = !win;
        tied.disabled = !win || select.disabled;
      });
      if (kind === "rollback" && selects[0]) {
        const changed = selects.some((select) => select.value !== (select.dataset.current ?? select.querySelector("[selected]")?.value))
          || [...form.querySelectorAll("[data-tied]:not(:disabled)")].some((tied) => tied.value !== (tied.dataset.current ?? tied.defaultValue));
        selects[0].setCustomValidity(mode !== "grade" || changed ? "" : "Choose a grade that differs from the current grade.");
      }
      if (description) {
        description.required = form.elements.namedItem("reason").value === "other";
        description.setCustomValidity(description.required && !description.value.trim() ? "Enter a description for Other." : "");
      }
      message.hidden = true;
    };
    form.addEventListener("input", validate);
    form.addEventListener("change", validate);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      message.textContent = kind === "rollback"
        ? "Rollback preview: the bet returns to Unsettled and awaits review. No wallet changes were made."
        : "Preview only. No settlement or wallet changes were made.";
      message.hidden = false;
    });
    validate();
  };
  const prepareReview = (form) => {
    const message = form.querySelector("[data-preview-message]");
    form.querySelectorAll("[data-review-decision]").forEach((button) => {
      button.addEventListener("click", () => {
        message.textContent = button.dataset.reviewDecision === "approve"
          ? "Approval preview: the bet would be resettled with the requested correction. No wallet changes were made."
          : "Rejection preview: the bet would be resettled with its original grade. No wallet changes were made.";
        message.hidden = false;
      });
    });
  };
  list.closest(".doc").querySelectorAll("[data-settlement-preview]").forEach(preparePreview);
  list.closest(".doc").querySelectorAll("[data-bet-review-form]").forEach(prepareReview);
  list.closest(".doc").querySelectorAll("[data-bet-grade-form]").forEach((form) => prepareBetGrade(form, form.dataset.betGradeForm));

  triggers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      if (trigger === active && popover.matches(":popover-open")) {
        closeMenu(true);
        return;
      }
      closeMenu();
      active = trigger;
      const allowed = (trigger.dataset.betActions || "").split(" ");
      actionButtons.forEach((button) => { button.disabled = !allowed.includes(button.dataset.betAction); });
      reasonText.textContent = trigger.dataset.actionReason;

      popover.showPopover();
      trigger.setAttribute("aria-expanded", "true");
      positionMenu();
      (popover.querySelector("button:not(:disabled)") || reasonText).focus({ preventScroll: true });
    });
  });

  popover.addEventListener("toggle", () => {
    if (!popover.matches(":popover-open")) {
      active?.setAttribute("aria-expanded", "false");
      active = null;
    }
  });
  popover.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
    }
  });
  window.addEventListener("scroll", positionMenu, { capture: true, passive: true });
  window.addEventListener("resize", positionMenu);

  popover.addEventListener("click", (event) => {
    const action = event.target.closest("[data-bet-action]");
    if (!action || action.disabled || !active) return;
    opener = active;
    const data = active.dataset;
    const kind = action.dataset.betAction;
    const section = document.querySelector(`[data-settlement-example="${kind}"]`).cloneNode(true);
    section.querySelectorAll(".n").forEach((annotation) => annotation.remove());
    const type = opener.closest("tr").cells[3].firstChild.textContent.trim();
    const form = section.querySelector("form");
    form.reset();
    section.querySelector("[data-preview-scope] b").textContent = `${data.betId} · ${type}`;

    if (kind === "void") {
      for (const key of ["refund", "wallet"]) {
        section.querySelector(`[data-preview-${key}]`).textContent = data[key];
      }
    } else if (kind === "review") {
      prepareReview(form);
    } else {
      renderLegs(section.querySelector("[data-bet-legs]"), opener.closest("tr").cells[3], kind);
      section.querySelectorAll('[type="radio"]').forEach((radio) => { radio.name = "correction-dialog"; });
      for (const key of ["paid", "refund", "delta"]) {
        const field = section.querySelector(`[data-preview-${key}]`);
        if (field) field.textContent = data[key];
      }
    }
    section.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", (click) => {
        click.preventDefault();
        dialog.close();
      });
    });
    if (kind === "void") preparePreview(form);
    else if (kind !== "review") prepareBetGrade(form, kind);
    dialog.setAttribute("aria-label", action.textContent);
    dialog.replaceChildren(section);
    closeMenu();
    dialog.showModal();
  });

  dialog.addEventListener("close", () => opener?.focus());
  const search = list.querySelector("#bet-search");
  const walletStatus = list.querySelector("#bet-wallet-status");

  const searchBets = () => {
    closeMenu();
    const words = tokens(search.value);
    const status = walletStatus.value;
    const filtered = Boolean(words.length || status);
    const count = list.querySelector("[data-bet-search-count]");
    const pager = list.querySelector("[data-bet-default-count]");
    let visible = 0;
    for (const trigger of triggers) {
      const row = trigger.closest("tr");
      const rowStatus = row.dataset.walletStatus;
      const matchesWallet = !status || (status === "pending"
        ? ["pending-credit", "pending-clawback"].includes(rowStatus)
        : rowStatus === status);
      row.hidden = !matchesWallet || !contains(row.textContent, words);
      if (!row.hidden) visible += 1;
    }
    list.querySelector("[data-bet-empty]").hidden = !filtered || visible > 0;
    pager.hidden = filtered;
    count.hidden = !filtered || visible === 0;
    count.firstElementChild.textContent = `${visible} matching sample ${visible === 1 ? "bet" : "bets"}`;
  };
  search.addEventListener("input", searchBets);
  walletStatus.addEventListener("change", searchBets);
  searchBets();
})();
