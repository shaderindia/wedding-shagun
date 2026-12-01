(function () {
  "use strict";

  const STORAGE_KEY = "wedding_shagun_builder_v1";

  const DEFAULT_STATE = {
    brideName: "Meera",
    groomName: "Aarav",
    weddingDate: "December 14, 2026",
    venue: "Udaipur, Rajasthan",
    welcomeMessage:
      "Your presence and blessings are our greatest gift. Scan below to send your Shagun & wishes.",
    upiId: "",
    payeeName: "",
    notePrefix: "Wedding Blessings",
    fixedAmount: "",
    qrMode: "direct",
    websiteUrl: "",
    themeId: "maroon",
    printFormat: "a5",
    photoDataUrl: "",
    ledgerUrl: "",
    presetAmounts: [501, 1001, 2101, 5101, 11001],
    defaultAmount: 1001
  };

  const APPS_SCRIPT_SNIPPET = `const SHEET_NAME = "Shagun Ledger";

function getOrCreateLedgerSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(["Timestamp", "Ref Code", "Guest Name", "Amount (INR)", "Status", "UTR / Ref No.", "Blessing", "Updated At"]);
    sheet.getRange(1, 1, 1, 8).setFontWeight("bold");
  }
  return sheet;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const sheet = getOrCreateLedgerSheet();
    const now = new Date();
    const refCode = String(data.refCode || "").trim();
    const guestName = String(data.guestName || "Anonymous Guest").trim();
    const amount = Number(data.amountInr) || 0;
    const utr = String(data.utr || "").trim();
    const blessing = String(data.blessing || "").trim();
    const status = data.event === "initiated" ? "UPI App Opened" : "Guest Confirmed";

    const values = sheet.getDataRange().getValues();
    let existingRow = -1;
    if (refCode) {
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][1]).trim() === refCode) { existingRow = i + 1; break; }
      }
    }
    if (existingRow > 0) {
      const curr = String(values[existingRow - 1][4] || "");
      const next = curr.indexOf("VERIFIED") === 0 ? curr : status;
      sheet.getRange(existingRow, 3).setValue(guestName);
      if (amount > 0) sheet.getRange(existingRow, 4).setValue(amount);
      sheet.getRange(existingRow, 5).setValue(next);
      if (utr) sheet.getRange(existingRow, 6).setValue(utr);
      if (blessing) sheet.getRange(existingRow, 7).setValue(blessing);
      sheet.getRange(existingRow, 8).setValue(now);
    } else {
      sheet.appendRow([now, refCode, guestName, amount, status, utr, blessing, now]);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } finally { lock.releaseLock(); }
}

function verifyBankEmails() {
  const sheet = getOrCreateLedgerSheet();
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return;
  const threads = GmailApp.search('newer_than:7d (credited OR UPI) "SHG-"', 0, 30);
  if (!threads.length) return;
  const combined = threads.flatMap(t => t.getMessages().map(m => (m.getSubject() + "\\n" + m.getPlainBody()).toUpperCase())).join("\\n---\\n");
  for (let i = 1; i < values.length; i++) {
    const ref = String(values[i][1] || "").trim().toUpperCase();
    const status = String(values[i][4] || "");
    if (ref && status.indexOf("VERIFIED") !== 0 && combined.indexOf(ref) !== -1) {
      sheet.getRange(i + 1, 5).setValue("VERIFIED (Bank Email)");
      sheet.getRange(i + 1, 8).setValue(new Date());
    }
  }
}`;

  let state = loadState();
  let photoImage = null;
  let activeTab = "card";

  function $(id) {
    return document.getElementById(id);
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return { ...DEFAULT_STATE };
      return { ...DEFAULT_STATE, ...JSON.parse(saved) };
    } catch (_) {
      return { ...DEFAULT_STATE };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function loadPhotoObject(dataUrl) {
    if (!dataUrl) {
      photoImage = null;
      renderPreview();
      return;
    }
    const img = new Image();
    img.onload = () => {
      photoImage = img;
      renderPreview();
    };
    img.src = dataUrl;
  }

  function resizeImageToDataUrl(file, maxSize, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL("image/jpeg", 0.86));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function updateUpiValidation() {
    const el = $("upi-status");
    const val = String(state.upiId || "").trim();
    if (!val) {
      el.textContent = "Enter your real UPI ID (e.g. name@okicici, 9876543210@ybl).";
      el.className = "status-text warn";
      return;
    }
    if (window.UpiHelper.isPlaceholderUpi(val)) {
      el.textContent = "Placeholder detected — replace with your actual UPI ID before printing.";
      el.className = "status-text warn";
      return;
    }
    if (window.UpiHelper.isValidUpiId(val)) {
      el.textContent = "Valid UPI ID format. Please still test-scan ₹1 before printing.";
      el.className = "status-text ok";
    } else {
      el.textContent = "UPI ID should look like name@bank (must include @).";
      el.className = "status-text warn";
    }
  }

  function renderThemeButtons() {
    const container = $("theme-grid");
    container.textContent = "";
    Object.values(window.WEDDING_THEMES).forEach((theme) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `theme-btn${state.themeId === theme.id ? " active" : ""}`;
      btn.dataset.themeId = theme.id;

      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.style.background = theme.primary;

      const label = document.createElement("span");
      label.textContent = theme.name;

      btn.appendChild(swatch);
      btn.appendChild(label);
      btn.addEventListener("click", () => {
        state.themeId = theme.id;
        saveState();
        renderThemeButtons();
        renderPreview();
      });
      container.appendChild(btn);
    });
  }

  function renderFormatButtons() {
    const container = $("format-grid");
    container.textContent = "";
    Object.values(window.PRINT_FORMATS).forEach((fmt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `format-btn${state.printFormat === fmt.id ? " active" : ""}`;
      btn.dataset.formatId = fmt.id;
      btn.textContent = fmt.name;

      const sub = document.createElement("span");
      sub.textContent = fmt.subtitle;
      btn.appendChild(sub);

      btn.addEventListener("click", () => {
        state.printFormat = fmt.id;
        saveState();
        renderFormatButtons();
        renderPreview();
      });
      container.appendChild(btn);
    });
  }

  function syncModeUI() {
    $("mode-direct-btn").classList.toggle("active", state.qrMode !== "website");
    $("mode-website-btn").classList.toggle("active", state.qrMode === "website");
    $("direct-options").classList.toggle("hidden", state.qrMode === "website");
    $("website-options").classList.toggle("hidden", state.qrMode !== "website");
  }

  function renderWebPreview() {
    const theme = window.WEDDING_THEMES[state.themeId] || window.WEDDING_THEMES.maroon;
    const box = $("web-preview-box");
    box.style.backgroundColor = theme.bg;
    box.style.borderColor = theme.accentSoft;

    const namesEl = $("web-preview-names");
    namesEl.textContent = window.CardRenderer.getDisplayNames(state);
    namesEl.style.color = theme.primary;

    $("web-preview-meta").textContent = [state.weddingDate, state.venue].filter(Boolean).join(" • ") || "Wedding Celebration";
    $("web-preview-msg").textContent =
      state.welcomeMessage || "Your presence and blessings are our greatest gift.";

    const ctaEl = $("web-preview-cta");
    ctaEl.style.backgroundColor = theme.primary;
    ctaEl.textContent = `Pay ₹1,001 via UPI (${state.upiId || "yourname@okicici"})`;
  }

  function updateLedgerStatus() {
    const el = $("ledger-status");
    const val = String(state.ledgerUrl || "").trim();
    if (!val) {
      el.textContent =
        "Logs guest names, amounts, #SHG ref codes & optional UTR numbers into your private Google Sheet.";
      el.className = "status-text";
      return;
    }
    if (/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(val) || /^https:\/\//i.test(val)) {
      el.textContent = "Ledger webhook connected — included in your Standalone Website (.html) export.";
      el.className = "status-text ok";
    } else {
      el.textContent = "Please enter a valid https:// Web App URL.";
      el.className = "status-text warn";
    }
  }

  function renderPreview() {
    updateUpiValidation();
    updateLedgerStatus();
    window.CardRenderer.renderCardToCanvas($("card-preview-canvas"), state, {
      targetWidth: 900,
      photoImage
    });
    renderWebPreview();
  }

  function syncInputsFromState() {
    $("bride-name").value = state.brideName;
    $("groom-name").value = state.groomName;
    $("wedding-date").value = state.weddingDate;
    $("wedding-venue").value = state.venue;
    $("welcome-message").value = state.welcomeMessage;
    $("upi-id").value = state.upiId;
    $("payee-name").value = state.payeeName;
    $("fixed-amount").value = state.fixedAmount;
    $("website-url").value = state.websiteUrl;
    $("ledger-url").value = state.ledgerUrl || "";
    $("remove-photo-btn").classList.toggle("hidden", !state.photoDataUrl);
  }

  function bindInput(id, key) {
    $(id).addEventListener("input", (e) => {
      state[key] = e.target.value;
      saveState();
      renderPreview();
    });
  }

  function setTab(tab) {
    activeTab = tab;
    $("tab-card-btn").classList.toggle("active", tab === "card");
    $("tab-web-btn").classList.toggle("active", tab === "web");
    $("card-stage").classList.toggle("hidden", tab !== "card");
    $("web-stage").classList.toggle("hidden", tab !== "web");
  }

  function setFeedback(text, isError) {
    const el = $("export-feedback");
    if (!text) {
      el.classList.add("hidden");
      return;
    }
    el.textContent = text;
    el.className = `status-text ${isError ? "warn" : "ok"}`;
    el.classList.remove("hidden");
  }

  function init() {
    syncInputsFromState();
    renderThemeButtons();
    renderFormatButtons();
    syncModeUI();
    loadPhotoObject(state.photoDataUrl);

    bindInput("bride-name", "brideName");
    bindInput("groom-name", "groomName");
    bindInput("wedding-date", "weddingDate");
    bindInput("wedding-venue", "venue");
    bindInput("welcome-message", "welcomeMessage");
    bindInput("upi-id", "upiId");
    bindInput("payee-name", "payeeName");
    bindInput("fixed-amount", "fixedAmount");
    bindInput("website-url", "websiteUrl");
    bindInput("ledger-url", "ledgerUrl");

    $("apps-script-code").textContent = APPS_SCRIPT_SNIPPET;

    $("open-ledger-guide-btn").addEventListener("click", () => {
      $("copy-script-status").textContent = "";
      $("ledger-modal").classList.remove("hidden");
    });

    $("close-ledger-modal-btn").addEventListener("click", () => {
      $("ledger-modal").classList.add("hidden");
    });

    $("ledger-modal").addEventListener("click", (e) => {
      if (e.target === $("ledger-modal")) $("ledger-modal").classList.add("hidden");
    });

    $("copy-script-btn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
        $("copy-script-status").textContent = "Copied Apps Script!";
        $("copy-script-status").className = "status-text ok";
      } catch (_) {
        $("copy-script-status").textContent = "Copy failed — select from box above.";
        $("copy-script-status").className = "status-text warn";
      }
    });

    $("mode-direct-btn").addEventListener("click", () => {
      state.qrMode = "direct";
      saveState();
      syncModeUI();
      renderPreview();
    });

    $("mode-website-btn").addEventListener("click", () => {
      state.qrMode = "website";
      saveState();
      syncModeUI();
      renderPreview();
    });

    $("photo-upload").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      resizeImageToDataUrl(file, 512, (dataUrl) => {
        state.photoDataUrl = dataUrl;
        saveState();
        $("remove-photo-btn").classList.remove("hidden");
        loadPhotoObject(dataUrl);
      });
    });

    $("remove-photo-btn").addEventListener("click", () => {
      state.photoDataUrl = "";
      $("photo-upload").value = "";
      $("remove-photo-btn").classList.add("hidden");
      saveState();
      loadPhotoObject("");
    });

    $("tab-card-btn").addEventListener("click", () => setTab("card"));
    $("tab-web-btn").addEventListener("click", () => setTab("web"));

    $("download-pdf-btn").addEventListener("click", () => {
      try {
        window.CardExporter.downloadPdf(state, photoImage);
        setFeedback("Print-ready PDF downloaded!", false);
      } catch (err) {
        setFeedback(err.message || "Could not generate PDF.", true);
      }
    });

    $("download-png-btn").addEventListener("click", () => {
      try {
        window.CardExporter.downloadPng(state, photoImage);
        setFeedback("High-res 300 DPI PNG downloaded!", false);
      } catch (err) {
        setFeedback(err.message || "Could not generate PNG.", true);
      }
    });

    $("download-html-btn").addEventListener("click", async () => {
      try {
        setFeedback("Bundling your standalone wedding website...", false);
        await window.CardExporter.downloadStandaloneHtml(state);
        setFeedback("Standalone HTML website downloaded!", false);
      } catch (err) {
        setFeedback(err.message || "Standalone HTML export requires HTTP/HTTPS hosting.", true);
      }
    });

    $("print-card-btn").addEventListener("click", () => {
      const fmt = window.PRINT_FORMATS[state.printFormat] || window.PRINT_FORMATS.a5;
      const printCanvas = document.createElement("canvas");
      window.CardRenderer.renderCardToCanvas(printCanvas, state, {
        targetWidth: fmt.widthPx,
        photoImage
      });
      $("print-target-img").src = printCanvas.toDataURL("image/png");
      window.print();
    });

    $("reset-btn").addEventListener("click", () => {
      state = { ...DEFAULT_STATE };
      saveState();
      syncInputsFromState();
      renderThemeButtons();
      renderFormatButtons();
      syncModeUI();
      loadPhotoObject("");
      setFeedback("", false);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(renderPreview);
    } else {
      renderPreview();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
