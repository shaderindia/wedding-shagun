/**
 * Pure UPI deep-link and currency formatting utilities.
 */
(function (global) {
  "use strict";

  function parsePositiveInt(value) {
    if (value === null || value === undefined) return null;
    const cleaned = String(value).replace(/[^\d]/g, "");
    if (!cleaned) return null;
    const num = Number.parseInt(cleaned, 10);
    if (!Number.isFinite(num) || num < 1) return null;
    return num;
  }

  function formatInr(amount) {
    const num = Number(amount) || 0;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(num);
  }

  function sanitizeText(input, maxLen) {
    return String(input || "")
      .replace(/[^\w\s.,'-]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen || 45);
  }

  function buildTransactionNote(guestName, prefix) {
    const base = sanitizeText(prefix || "Wedding Shagun", 24) || "Wedding Shagun";
    const cleanGuest = sanitizeText(guestName, 22);
    if (!cleanGuest) return base;
    return `${base} from ${cleanGuest}`.slice(0, 48);
  }

  function buildUpiUri(options) {
    const pa = String(options.upiId || "").trim();
    const pn = sanitizeText(options.payeeName || "", 50);
    const amount = parsePositiveInt(options.amount);
    const cu = String(options.currency || "INR").trim().toUpperCase();
    const tn = buildTransactionNote(options.guestName, options.notePrefix);

    const params = new URLSearchParams();
    params.set("pa", pa);
    if (pn) params.set("pn", pn);
    if (amount) params.set("am", String(amount));
    params.set("cu", cu);
    if (tn) params.set("tn", tn);

    // URLSearchParams encodes spaces as '+'; UPI apps prefer '%20'
    return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
  }

  function isPlaceholderUpi(upiId) {
    const normalized = String(upiId || "").trim().toLowerCase();
    return !normalized || normalized === "yourname@okicici" || normalized === "example@upi";
  }

  function isValidUpiId(upiId) {
    const trimmed = String(upiId || "").trim();
    return /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(trimmed);
  }

  global.UpiHelper = {
    parsePositiveInt,
    formatInr,
    sanitizeText,
    buildTransactionNote,
    buildUpiUri,
    isPlaceholderUpi,
    isValidUpiId
  };
})(window);
