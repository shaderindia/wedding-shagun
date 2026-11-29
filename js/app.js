(function () {
  "use strict";

  const cfg = window.WEDDING_CONFIG;
  const upi = window.UpiHelper;

  const state = {
    amount: upi.parsePositiveInt(cfg.defaultAmount) || 1001,
    guestName: "",
    blessing: ""
  };

  function $(id) {
    return document.getElementById(id);
  }

  function renderQrToCanvas(canvas, text, cssSizePx) {
    if (!canvas || typeof window.qrcode !== "function") return;
    const qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();

    const moduleCount = qr.getModuleCount();
    const dpr = Math.max(window.devicePixelRatio || 1, 2);
    const totalSize = cssSizePx * dpr;
    const quietModules = 3;
    const totalModules = moduleCount + quietModules * 2;
    const cellSize = Math.floor(totalSize / totalModules);
    const actualSize = cellSize * totalModules;

    canvas.width = actualSize;
    canvas.height = actualSize;
    canvas.style.width = `${cssSizePx}px`;
    canvas.style.height = `${cssSizePx}px`;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, actualSize, actualSize);

    ctx.fillStyle = "#241b1e";
    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount; col += 1) {
        if (qr.isDark(row, col)) {
          ctx.fillRect(
            (col + quietModules) * cellSize,
            (row + quietModules) * cellSize,
            cellSize,
            cellSize
          );
        }
      }
    }
  }

  function downloadCanvasPng(canvas, filename) {
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = filename;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function populateHero() {
    document.title = `${cfg.coupleNames} — Wedding Shagun`;
    $("couple-names").textContent = cfg.coupleNames;
    $("wedding-meta").textContent = `${cfg.weddingDate} • ${cfg.venue}`;
    $("welcome-copy").textContent = cfg.welcomeMessage;
    $("upi-id-text").textContent = cfg.upiId;

    const crestWrap = $("crest-wrap");
    crestWrap.textContent = "";
    if (cfg.couplePhotoUrl) {
      const img = document.createElement("img");
      img.src = cfg.couplePhotoUrl;
      img.alt = cfg.coupleNames;
      img.className = "crest-photo";
      crestWrap.appendChild(img);
    } else {
      const mono = document.createElement("span");
      mono.className = "crest-monogram";
      mono.textContent = cfg.monogram || "❤";
      crestWrap.appendChild(mono);
    }

    if (upi.isPlaceholderUpi(cfg.upiId)) {
      $("setup-banner").classList.remove("hidden");
    }
  }

  function renderPresetButtons() {
    const grid = $("amount-grid");
    grid.textContent = "";

    (cfg.presetAmounts || [501, 1001, 2101, 5101, 11001]).forEach((amt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "amount-pill";
      btn.dataset.amount = String(amt);
      btn.textContent = upi.formatInr(amt);
      btn.addEventListener("click", () => {
        state.amount = amt;
        $("custom-amount").value = "";
        syncPaymentUI();
      });
      grid.appendChild(btn);
    });
  }

  function syncPaymentUI() {
    const pills = document.querySelectorAll(".amount-pill");
    pills.forEach((pill) => {
      const pillAmt = Number(pill.dataset.amount);
      pill.classList.toggle("active", pillAmt === state.amount && !$("custom-amount").value);
    });

    const amountError = $("amount-error");
    const limitHint = $("amount-limit-hint");
    const payBtn = $("pay-upi-btn");
    const qrAmountLabel = $("qr-amount-label");

    if (!state.amount || state.amount < 1) {
      amountError.classList.remove("hidden");
      limitHint.classList.add("hidden");
      payBtn.classList.add("disabled");
      payBtn.removeAttribute("href");
      payBtn.textContent = "Enter a valid Shagun amount";
      qrAmountLabel.textContent = "Enter an amount above to generate QR";
      return;
    }

    amountError.classList.add("hidden");
    limitHint.classList.toggle("hidden", state.amount <= 100000);

    const formatted = upi.formatInr(state.amount);
    const uri = upi.buildUpiUri({
      upiId: cfg.upiId,
      payeeName: cfg.payeeName,
      amount: state.amount,
      currency: cfg.currency,
      guestName: state.guestName,
      notePrefix: cfg.defaultNotePrefix
    });

    payBtn.classList.remove("disabled");
    payBtn.href = uri;
    payBtn.textContent = `Pay ${formatted} via UPI App`;
    qrAmountLabel.textContent = `Scan with GPay, PhonePe, Paytm, or BHIM (${formatted})`;

    renderQrToCanvas($("upi-qr-canvas"), uri, 190);
  }

  async function copyUpiId() {
    const btn = $("copy-upi-btn");
    const text = cfg.upiId;
    let ok = false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (_) {
      ok = false;
    }

    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch (_) {
        ok = false;
      }
      document.body.removeChild(ta);
    }

    btn.textContent = ok ? "Copied!" : "Copy failed";
    if (ok) btn.classList.add("copied");
    window.setTimeout(() => {
      btn.textContent = "Copy UPI ID";
      btn.classList.remove("copied");
    }, 1800);
  }

  function submitBlessingOptional() {
    if (!cfg.blessingEndpoint) return;
    const payload = {
      guestName: state.guestName || "Anonymous Guest",
      blessing: state.blessing || "",
      amountInr: state.amount || 0,
      submittedAt: new Date().toISOString()
    };

    try {
      fetch(cfg.blessingEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(() => {});
    } catch (_) {
      // Non-blocking optional log
    }
  }

  function openThankYouModal() {
    submitBlessingOptional();
    const cleanName = upi.sanitizeText(state.guestName, 40);
    $("modal-title").textContent = cleanName
      ? `Thank You, ${cleanName}!`
      : "Thank You for Your Blessings!";

    $("modal-body").textContent = `Your love, prayers, and Shagun mean the world to ${cfg.coupleNames}.`;

    const summaryParts = [];
    if (state.amount) summaryParts.push(`Shagun: ${upi.formatInr(state.amount)}`);
    if (state.blessing) summaryParts.push(`Wish: "${state.blessing}"`);
    const summaryEl = $("modal-summary");
    if (summaryParts.length > 0) {
      summaryEl.textContent = summaryParts.join(" • ");
      summaryEl.classList.remove("hidden");
    } else {
      summaryEl.classList.add("hidden");
    }

    $("thankyou-modal").classList.remove("hidden");
  }

  function closeThankYouModal() {
    $("thankyou-modal").classList.add("hidden");
  }

  function initPosterView() {
    $("guest-view").classList.add("hidden");
    $("poster-view").classList.remove("hidden");

    const siteUrl = `${window.location.origin}${window.location.pathname}`;
    $("poster-couple").textContent = cfg.coupleNames;
    $("poster-date").textContent = `${cfg.weddingDate} • ${cfg.venue}`;
    $("poster-heading").textContent = cfg.posterHeading || "Send Your Blessings & Shagun";
    $("poster-subheading").textContent = cfg.posterSubheading || "Scan to bless the newlyweds via any UPI app";
    $("poster-url").textContent = siteUrl;

    renderQrToCanvas($("poster-qr-canvas"), siteUrl, 240);

    $("print-poster-btn").addEventListener("click", () => window.print());
    $("download-poster-qr-btn").addEventListener("click", () => {
      downloadCanvasPng($("poster-qr-canvas"), "wedding-venue-standee-qr.png");
    });
  }

  function initGuestView() {
    populateHero();
    renderPresetButtons();
    syncPaymentUI();

    $("custom-amount").addEventListener("input", (e) => {
      const parsed = upi.parsePositiveInt(e.target.value);
      state.amount = parsed;
      if (!e.target.value.trim()) {
        state.amount = upi.parsePositiveInt(cfg.defaultAmount) || 1001;
      }
      syncPaymentUI();
    });

    $("guest-name").addEventListener("input", (e) => {
      state.guestName = e.target.value;
      syncPaymentUI();
    });

    $("blessing-input").addEventListener("input", (e) => {
      state.blessing = e.target.value.slice(0, 140);
      $("blessing-count").textContent = `${state.blessing.length}/140`;
    });

    $("copy-upi-btn").addEventListener("click", copyUpiId);
    $("download-upi-qr-btn").addEventListener("click", () => {
      const amtLabel = state.amount || "custom";
      downloadCanvasPng($("upi-qr-canvas"), `shagun-upi-qr-${amtLabel}.png`);
    });

    $("confirm-paid-btn").addEventListener("click", openThankYouModal);
    $("modal-close-btn").addEventListener("click", closeThankYouModal);
    $("thankyou-modal").addEventListener("click", (e) => {
      if (e.target === $("thankyou-modal")) closeThankYouModal();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("poster") === "1") {
      initPosterView();
    } else {
      initGuestView();
    }
  });
})();
