(function () {
  "use strict";

  const cfg = window.WEDDING_CONFIG;
  const upi = window.UpiHelper;

  const state = {
    amount: upi.parsePositiveInt(cfg.defaultAmount) || 1001,
    guestName: "",
    blessing: "",
    refCode: getOrCreateRefCode()
  };

  function getOrCreateRefCode() {
    const key = "wedding_shagun_ref_code";
    try {
      const existing = sessionStorage.getItem(key);
      if (existing) return existing;
      const fresh = upi.generateRefCode();
      sessionStorage.setItem(key, fresh);
      return fresh;
    } catch (_) {
      return upi.generateRefCode();
    }
  }

  function rotateRefCode() {
    const fresh = upi.generateRefCode();
    state.refCode = fresh;
    try {
      sessionStorage.setItem("wedding_shagun_ref_code", fresh);
    } catch (_) {
      // Ignore storage errors
    }
    return fresh;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function renderQrToCanvas(canvas, text, cssSizePx, minPixels) {
    if (!canvas || typeof window.qrcode !== "function") return;
    const qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();

    const moduleCount = qr.getModuleCount();
    const dpr = Math.max(window.devicePixelRatio || 1, 2);
    const totalSize = Math.max(cssSizePx * dpr, minPixels || 0);
    const quietModules = 4; // QR spec requires a 4-module quiet zone
    const totalModules = moduleCount + quietModules * 2;
    const cellSize = Math.max(1, Math.floor(totalSize / totalModules));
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

  function clearCanvas(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.width = 0;
    canvas.height = 0;
  }

  function downloadCanvasPng(canvas, filename) {
    if (!canvas || !canvas.width) return;
    const link = document.createElement("a");
    link.download = filename;
    link.href = canvas.toDataURL("image/png");
    // Firefox ignores clicks on links that are not in the document.
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function downloadCanvasBlob(canvas, filename, type, quality) {
    if (!canvas || !canvas.width) return Promise.resolve(false);
    return new Promise((resolve) => {
      if (typeof canvas.toBlob !== "function") {
        downloadCanvasPng(canvas, filename);
        resolve(true);
        return;
      }
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
        resolve(true);
      }, type || "image/png", quality);
    });
  }

  function cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function fitFont(ctx, text, maxWidth, template, startPx, minPx) {
    let size = startPx;
    ctx.font = template(size);
    while (ctx.measureText(text).width > maxWidth && size > minPx) {
      size -= 2;
      ctx.font = template(size);
    }
    return size;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /** Full A4 standee at 300 DPI (2480 × 3508 px) — print-ready image. */
  function buildStandeeCanvas(siteUrl) {
    const W = 2480;
    const H = 3508;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const maroon = cssVar("--maroon", "#6b1d2f");
    const gold = cssVar("--gold", "#c59b27");
    const goldLight = cssVar("--gold-light", "#e7d5a3");
    const muted = cssVar("--text-muted", "#66585c");
    const text = cssVar("--text-main", "#241b1e");
    const serif = '"Cormorant Garamond", Georgia, serif';
    const sans = '"Plus Jakarta Sans", Arial, sans-serif';

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    roundRect(ctx, 110, 110, W - 220, H - 220, 90);
    ctx.lineWidth = 16;
    ctx.strokeStyle = gold;
    ctx.stroke();
    roundRect(ctx, 160, 160, W - 320, H - 320, 60);
    ctx.lineWidth = 5;
    ctx.strokeStyle = goldLight;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = gold;
    ctx.font = `700 64px ${sans}`;
    ctx.fillText("SUBH VIVAH  •  DIGITAL SHAGUN", W / 2, 430);

    ctx.fillStyle = maroon;
    const nameSize = fitFont(ctx, cfg.coupleNames, W - 520, (px) => `700 ${px}px ${serif}`, 250, 120);
    ctx.fillText(cfg.coupleNames, W / 2, 430 + 60 + nameSize);
    let y = 430 + 60 + nameSize + 30;

    const meta = [cfg.weddingDate, cfg.venue].filter(Boolean).join("  •  ");
    if (meta) {
      ctx.fillStyle = muted;
      fitFont(ctx, meta, W - 520, (px) => `600 ${px}px ${sans}`, 70, 40);
      y += 90;
      ctx.fillText(meta, W / 2, y);
    }

    y += 230;
    ctx.fillStyle = maroon;
    const heading = cfg.posterHeading || "Send Your Blessings & Shagun";
    fitFont(ctx, heading, W - 520, (px) => `700 ${px}px ${serif}`, 140, 80);
    ctx.fillText(heading, W / 2, y);
    y += 110;
    ctx.fillStyle = text;
    const sub = cfg.posterSubheading || "Scan to bless the newlyweds via any UPI app";
    fitFont(ctx, sub, W - 520, (px) => `500 ${px}px ${sans}`, 68, 40);
    ctx.fillText(sub, W / 2, y);

    // QR
    const qrOuter = 1500;
    const qrTop = y + 110;
    const qrX = (W - qrOuter) / 2;
    roundRect(ctx, qrX, qrTop, qrOuter, qrOuter, 70);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = maroon;
    ctx.stroke();
    const qrCanvas = document.createElement("canvas");
    renderQrToCanvas(qrCanvas, siteUrl, 600, 1400);
    ctx.imageSmoothingEnabled = false;
    const inner = qrOuter - 80;
    ctx.drawImage(qrCanvas, qrX + 40, qrTop + 40, inner, inner);
    ctx.imageSmoothingEnabled = true;

    // Steps
    let sy = qrTop + qrOuter + 200;
    ctx.beginPath();
    ctx.moveTo(320, sy - 110);
    ctx.lineTo(W - 320, sy - 110);
    ctx.lineWidth = 4;
    ctx.strokeStyle = goldLight;
    ctx.stroke();
    const steps = [
      ["1. Scan QR", "Point your phone", "camera at this code"],
      ["2. Pick Shagun", "Choose an amount", "& add a wish"],
      ["3. Pay via UPI", "GPay, PhonePe,", "Paytm or BHIM"]
    ];
    const colW = (W - 440) / 3;
    steps.forEach((step, i) => {
      const cx = 220 + colW * i + colW / 2;
      ctx.fillStyle = maroon;
      ctx.font = `700 70px ${sans}`;
      ctx.fillText(step[0], cx, sy);
      ctx.fillStyle = muted;
      ctx.font = `500 54px ${sans}`;
      ctx.fillText(step[1], cx, sy + 85);
      ctx.fillText(step[2], cx, sy + 155);
    });

    ctx.fillStyle = muted;
    ctx.font = `italic 600 76px ${serif}`;
    ctx.fillText("With love and gratitude", W / 2, H - 260);
    return canvas;
  }

  function isMobileDevice() {
    const ua = navigator.userAgent || "";
    if (navigator.userAgentData && typeof navigator.userAgentData.mobile === "boolean") {
      return navigator.userAgentData.mobile;
    }
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  }

  function populateHero() {
    document.title = `${cfg.coupleNames} — Wedding Shagun`;
    $("couple-names").textContent = cfg.coupleNames;
    $("wedding-meta").textContent = [cfg.weddingDate, cfg.venue].filter(Boolean).join(" • ");
    $("wedding-meta").classList.toggle("hidden", !$("wedding-meta").textContent);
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

    if (upi.isPlaceholderUpi(cfg.upiId) || !upi.isValidUpiId(cfg.upiId)) {
      $("setup-banner").classList.remove("hidden");
    }

    if (!isMobileDevice()) {
      const hint = $("desktop-hint");
      if (hint) hint.classList.remove("hidden");
    }
  }

  function renderPresetButtons() {
    const grid = $("amount-grid");
    grid.textContent = "";

    const presets = upi.parseAmountList(cfg.presetAmounts || []);
    (presets.length ? presets : [501, 1001, 2101, 5101, 11001]).forEach((amt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "amount-pill";
      btn.dataset.amount = String(amt);
      btn.textContent = upi.formatInr(amt);
      btn.setAttribute("aria-pressed", "false");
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
      const isActive = pillAmt === state.amount && !$("custom-amount").value;
      pill.classList.toggle("active", isActive);
      pill.setAttribute("aria-pressed", String(isActive));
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
      payBtn.setAttribute("aria-disabled", "true");
      payBtn.textContent = "Enter a valid Shagun amount";
      qrAmountLabel.textContent = "Enter an amount above to generate QR";
      // Don't leave a stale QR for the previous amount on screen.
      clearCanvas($("upi-qr-canvas"));
      $("download-upi-qr-btn").disabled = true;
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
      notePrefix: cfg.defaultNotePrefix,
      refCode: state.refCode
    });

    const refBadge = $("ref-code-badge");
    if (refBadge) refBadge.textContent = `Ref: #${state.refCode}`;

    payBtn.classList.remove("disabled");
    payBtn.removeAttribute("aria-disabled");
    $("download-upi-qr-btn").disabled = false;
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

  function submitBlessingOptional(eventType, utrValue) {
    if (!cfg.blessingEndpoint) return;
    const payload = {
      event: eventType || "confirmed",
      refCode: state.refCode,
      guestName: upi.sanitizeDisplayText(state.guestName, 40) || "Anonymous Guest",
      blessing: String(state.blessing || "").trim().slice(0, 140),
      amountInr: state.amount || 0,
      utr: upi.sanitizeUtr(utrValue || ""),
      coupleNames: cfg.coupleNames,
      upiId: cfg.upiId,
      submittedAt: new Date().toISOString()
    };

    if (!upi.isHttpsUrl(cfg.blessingEndpoint)) return;
    const isAppsScript = /^https:\/\/script\.google(usercontent)?\.com\//i.test(cfg.blessingEndpoint);

    try {
      fetch(cfg.blessingEndpoint, {
        method: "POST",
        mode: isAppsScript ? "no-cors" : "cors",
        headers: {
          "Content-Type": isAppsScript ? "text/plain;charset=utf-8" : "application/json"
        },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(() => {});
    } catch (_) {
      // Non-blocking optional log
    }
  }

  function openConfirmModal() {
    const cleanName = upi.sanitizeDisplayText(state.guestName, 40) || "Guest";
    const amtText = state.amount ? upi.formatInr(state.amount) : "Custom";
    $("confirm-step-summary").textContent = `${cleanName} • ${amtText} • Ref: #${state.refCode}`;
    $("utr-input").value = "";
    $("modal-confirm-step").classList.remove("hidden");
    $("modal-done-step").classList.add("hidden");
    $("thankyou-modal").classList.remove("hidden");
    window.setTimeout(() => $("utr-input").focus(), 50);
  }

  function finishThankYouStep(includeUtr) {
    const rawUtr = includeUtr ? $("utr-input").value : "";
    const cleanUtr = upi.sanitizeUtr(rawUtr);
    submitBlessingOptional("confirmed", cleanUtr);

    const cleanName = upi.sanitizeDisplayText(state.guestName, 40);
    $("modal-title").textContent = cleanName
      ? `Thank You, ${cleanName}!`
      : "Thank You for Your Blessings!";

    $("modal-body").textContent = `Your love, prayers, and Shagun mean the world to ${cfg.coupleNames}.`;

    const summaryParts = [];
    if (state.amount) summaryParts.push(`Shagun: ${upi.formatInr(state.amount)}`);
    summaryParts.push(`Ref: #${state.refCode}`);
    if (cleanUtr) summaryParts.push(`UTR: ${cleanUtr}`);
    if (state.blessing) summaryParts.push(`Wish: "${state.blessing}"`);
    if (cfg.blessingEndpoint) summaryParts.push("Recorded in Shagun Ledger");

    const summaryEl = $("modal-summary");
    summaryEl.textContent = summaryParts.join(" • ");
    summaryEl.classList.remove("hidden");

    $("modal-confirm-step").classList.add("hidden");
    $("modal-done-step").classList.remove("hidden");
    $("modal-close-btn").focus();

    // This ref code is now used up: give the next payment from this phone a fresh one,
    // otherwise a second guest on the same phone would overwrite this guest's ledger row.
    rotateRefCode();
    clearGuestFields();
    syncPaymentUI();
  }

  function clearGuestFields() {
    state.guestName = "";
    state.blessing = "";
    $("guest-name").value = "";
    $("blessing-input").value = "";
    $("blessing-count").textContent = "0/140";
  }

  function closeThankYouModal() {
    $("thankyou-modal").classList.add("hidden");
  }

  function resetForAnotherShagun() {
    // Ref code was already rotated when the previous Shagun was recorded.
    $("utr-input").value = "";
    closeThankYouModal();
    syncPaymentUI();
  }

  function initPosterView() {
    $("guest-view").classList.add("hidden");
    $("poster-view").classList.remove("hidden");

    const siteUrl = `${window.location.origin}${window.location.pathname}`;
    document.title = `${cfg.coupleNames} — Shagun QR Standee`;
    $("poster-couple").textContent = cfg.coupleNames;
    $("poster-date").textContent = [cfg.weddingDate, cfg.venue].filter(Boolean).join(" • ");
    $("poster-date").classList.toggle("hidden", !$("poster-date").textContent);
    $("poster-heading").textContent = cfg.posterHeading || "Send Your Blessings & Shagun";
    $("poster-subheading").textContent = cfg.posterSubheading || "Scan to bless the newlyweds via any UPI app";
    $("poster-url").textContent = siteUrl;
    if (window.location.protocol === "file:") {
      $("poster-url").textContent =
        "Preview only — this page is opened from your computer. Host it online (Netlify Drop / GitHub Pages) so the QR opens for guests.";
    }

    // Render at high resolution so the printed standee QR stays sharp.
    renderQrToCanvas($("poster-qr-canvas"), siteUrl, 240, 1200);

    const slug =
      String(cfg.coupleNames || "wedding")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "wedding";

    $("print-poster-btn").addEventListener("click", () => window.print());

    $("download-standee-btn").addEventListener("click", async () => {
      const btn = $("download-standee-btn");
      const label = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Preparing…";
      try {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        // JPG photo: opens in any gallery / WhatsApp, still 300 DPI A4 for printing.
        await downloadCanvasBlob(buildStandeeCanvas(siteUrl), `${slug}-shagun-standee.jpg`, "image/jpeg", 0.95);
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });

    $("download-poster-qr-btn").addEventListener("click", () => {
      const qrCanvas = document.createElement("canvas");
      renderQrToCanvas(qrCanvas, siteUrl, 600, 1200);
      downloadCanvasBlob(qrCanvas, `${slug}-shagun-qr.png`);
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

    $("pay-upi-btn").addEventListener("click", (e) => {
      if (!state.amount || $("pay-upi-btn").classList.contains("disabled")) {
        e.preventDefault();
        return;
      }
      submitBlessingOptional("initiated", "");
    });
    $("confirm-paid-btn").addEventListener("click", openConfirmModal);
    $("save-utr-btn").addEventListener("click", () => finishThankYouStep(true));
    $("skip-utr-btn").addEventListener("click", () => finishThankYouStep(false));
    $("modal-close-btn").addEventListener("click", closeThankYouModal);
    $("send-another-btn").addEventListener("click", resetForAnotherShagun);
    $("thankyou-modal").addEventListener("click", (e) => {
      if (e.target === $("thankyou-modal")) closeThankYouModal();
    });
    $("utr-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") finishThankYouStep(true);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("thankyou-modal").classList.contains("hidden")) {
        closeThankYouModal();
      }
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
