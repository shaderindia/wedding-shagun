/**
 * Client-side exporters for Print-Ready PDF, 300 DPI PNG, and Standalone HTML Website.
 */
(function (global) {
  "use strict";

  function makeSlug(state) {
    const names = global.CardRenderer.getDisplayNames(state)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return names || "wedding-blessings";
  }

  function triggerDownload(url, filename) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function downloadPng(state, photoImage) {
    const fmt = global.PRINT_FORMATS[state.printFormat] || global.PRINT_FORMATS.a5;
    const canvas = document.createElement("canvas");
    global.CardRenderer.renderCardToCanvas(canvas, state, {
      targetWidth: fmt.widthPx,
      photoImage
    });
    const dataUrl = canvas.toDataURL("image/png");
    triggerDownload(dataUrl, `${makeSlug(state)}-blessings-card.png`);
  }

  function downloadPdf(state, photoImage) {
    if (!global.jspdf || typeof global.jspdf.jsPDF !== "function") {
      throw new Error("PDF engine failed to load.");
    }
    const fmt = global.PRINT_FORMATS[state.printFormat] || global.PRINT_FORMATS.a5;
    const canvas = document.createElement("canvas");
    global.CardRenderer.renderCardToCanvas(canvas, state, {
      targetWidth: fmt.widthPx,
      photoImage
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.96);
    const pdf = new global.jspdf.jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [fmt.widthMm, fmt.heightMm],
      compress: true
    });
    pdf.addImage(imgData, "JPEG", 0, 0, fmt.widthMm, fmt.heightMm, undefined, "FAST");
    pdf.save(`${makeSlug(state)}-blessings-card.pdf`);
  }

  function safeJsonEmbed(obj) {
    return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
  }

  async function downloadStandaloneHtml(state) {
    const [cssRes, upiRes, qrRes, appRes, htmlRes] = await Promise.all([
      fetch("./css/styles.css"),
      fetch("./js/upi.js"),
      fetch("./js/qrcode.min.js"),
      fetch("./js/app.js"),
      fetch("./guest.html")
    ]);

    if (!cssRes.ok || !upiRes.ok || !qrRes.ok || !appRes.ok || !htmlRes.ok) {
      throw new Error("Unable to bundle local assets for standalone export.");
    }

    const [cssText, upiText, qrText, appText, guestTemplate] = await Promise.all([
      cssRes.text(),
      upiRes.text(),
      qrRes.text(),
      appRes.text(),
      htmlRes.text()
    ]);

    const theme = global.WEDDING_THEMES[state.themeId] || global.WEDDING_THEMES.maroon;
    const configObj = {
      coupleNames: global.CardRenderer.getDisplayNames(state),
      monogram: global.CardRenderer.getMonogram(state),
      weddingDate: String(state.weddingDate || "").trim() || "Wedding Celebration",
      venue: String(state.venue || "").trim() || "With Family & Friends",
      welcomeMessage:
        String(state.welcomeMessage || "").trim() ||
        "Your presence and blessings are our greatest gift. If you wish to send us Shagun, you can do so seamlessly below.",
      couplePhotoUrl: state.photoDataUrl || "",
      upiId: String(state.upiId || "").trim() || "yourname@okicici",
      payeeName:
        String(state.payeeName || "").trim() ||
        global.CardRenderer.getDisplayNames(state),
      currency: "INR",
      defaultNotePrefix: String(state.notePrefix || "Wedding Shagun").trim(),
      presetAmounts: state.presetAmounts && state.presetAmounts.length
        ? state.presetAmounts
        : [501, 1001, 2101, 5101, 11001],
      defaultAmount: state.defaultAmount || 1001,
      blessingEndpoint: String(state.ledgerUrl || "").trim()
    };

    const themeVarsCss = `:root { --bg-ivory: ${theme.bg}; --bg-card: ${theme.cardBg}; --bg-soft: ${theme.softBg}; --maroon: ${theme.primary}; --maroon-dark: ${theme.primaryDark}; --gold: ${theme.accent}; --gold-light: ${theme.accentSoft}; --text-main: ${theme.text}; --text-muted: ${theme.muted}; }`;

    let bundled = guestTemplate
      .replace('<link rel="stylesheet" href="./css/styles.css" />', `<style>\n${cssText}\n${themeVarsCss}\n</style>`)
      .replace('<script src="./js/qrcode.min.js"></script>', `<script>\n${qrText}\n</script>`)
      .replace(
        '<script src="./js/config.js"></script>',
        `<script>window.WEDDING_CONFIG = ${safeJsonEmbed(configObj)};</script>`
      )
      .replace('<script src="./js/upi.js"></script>', `<script>\n${upiText}\n</script>`)
      .replace('<script src="./js/app.js"></script>', `<script>\n${appText}\n</script>`);

    const blob = new Blob([bundled], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    triggerDownload(blobUrl, `${makeSlug(state)}-shagun-website.html`);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  }

  global.CardExporter = {
    downloadPng,
    downloadPdf,
    downloadStandaloneHtml
  };
})(window);
