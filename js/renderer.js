/**
 * High-DPI Canvas Renderer for Printable Wedding Blessings & Shagun Cards.
 * Guarantees WYSIWYG parity between live preview, 300 DPI PNG, and PDF exports.
 */
(function (global) {
  "use strict";

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let current = words[0];

    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawCornerAccent(ctx, x, y, dx, dy, size, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.beginPath();
    ctx.moveTo(x, y + dy * size);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * size, y);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + dx * size * 0.32, y + dy * size * 0.32, Math.max(2, size * 0.08), 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function getDisplayNames(state) {
    const bride = String(state.brideName || "").trim();
    const groom = String(state.groomName || "").trim();
    if (bride && groom) return `${bride} & ${groom}`;
    if (bride) return bride;
    if (groom) return groom;
    return "Bride & Groom";
  }

  function getMonogram(state) {
    const b = String(state.brideName || "").trim();
    const g = String(state.groomName || "").trim();
    const bInit = b ? b[0].toUpperCase() : "B";
    const gInit = g ? g[0].toUpperCase() : "G";
    return `${bInit} & ${gInit}`;
  }

  function getQrPayload(state) {
    if (state.qrMode === "website" && String(state.websiteUrl || "").trim()) {
      return String(state.websiteUrl).trim();
    }
    return global.UpiHelper.buildUpiUri({
      upiId: state.upiId || "yourname@okicici",
      payeeName: state.payeeName || getDisplayNames(state),
      amount: state.fixedAmount || "",
      currency: "INR",
      guestName: "",
      notePrefix: state.notePrefix || "Wedding Blessings"
    });
  }

  function drawQrMatrix(ctx, payload, boxX, boxY, boxSize) {
    if (typeof global.qrcode !== "function") return;
    const qr = global.qrcode(0, "M");
    qr.addData(payload);
    qr.make();

    const modules = qr.getModuleCount();
    const quiet = 4;
    const total = modules + quiet * 2;
    const cell = boxSize / total;

    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(boxX, boxY, boxSize, boxSize);

    ctx.fillStyle = "#111111";
    for (let r = 0; r < modules; r += 1) {
      for (let c = 0; c < modules; c += 1) {
        if (qr.isDark(r, c)) {
          const px = Math.floor(boxX + (c + quiet) * cell);
          const py = Math.floor(boxY + (r + quiet) * cell);
          const nextPx = Math.floor(boxX + (c + quiet + 1) * cell);
          const nextPy = Math.floor(boxY + (r + quiet + 1) * cell);
          ctx.fillRect(px, py, Math.max(1, nextPx - px), Math.max(1, nextPy - py));
        }
      }
    }
    ctx.restore();
  }

  function renderCardToCanvas(canvas, state, options) {
    if (!canvas) return;
    const opts = options || {};
    const fmt = global.PRINT_FORMATS[state.printFormat] || global.PRINT_FORMATS.a5;
    const theme = global.WEDDING_THEMES[state.themeId] || global.WEDDING_THEMES.maroon;

    const targetWidth = opts.targetWidth || fmt.widthPx;
    const targetHeight = Math.round((targetWidth * fmt.heightPx) / fmt.widthPx);

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    const w = targetWidth;
    const h = targetHeight;
    const s = w / 1000; // Scale factor relative to 1000px base width

    // Background paper
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle radial warmth
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.16, 10, w * 0.5, h * 0.35, w * 0.78);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Outer card surface
    const pad = 42 * s;
    drawRoundedRect(ctx, pad, pad, w - pad * 2, h - pad * 2, 34 * s);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = theme.accent;
    ctx.stroke();

    // Inner hairline border
    const innerPad = 62 * s;
    drawRoundedRect(ctx, innerPad, innerPad, w - innerPad * 2, h - innerPad * 2, 22 * s);
    ctx.lineWidth = 1.6 * s;
    ctx.strokeStyle = theme.accentSoft;
    ctx.stroke();

    // Ornamental corner flourishes
    const cornerOffset = 82 * s;
    const cornerLen = 36 * s;
    drawCornerAccent(ctx, cornerOffset, cornerOffset, 1, 1, cornerLen, theme.accent);
    drawCornerAccent(ctx, w - cornerOffset, cornerOffset, -1, 1, cornerLen, theme.accent);
    drawCornerAccent(ctx, cornerOffset, h - cornerOffset, 1, -1, cornerLen, theme.accent);
    drawCornerAccent(ctx, w - cornerOffset, h - cornerOffset, -1, -1, cornerLen, theme.accent);

    // Crest / Photo Circle
    const crestY = 170 * s;
    const crestR = 62 * s;
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, crestY, crestR, 0, Math.PI * 2);
    ctx.fillStyle = theme.softBg;
    ctx.fill();
    ctx.lineWidth = 3.5 * s;
    ctx.strokeStyle = theme.accent;
    ctx.stroke();

    if (opts.photoImage && opts.photoImage.complete && opts.photoImage.naturalWidth > 0) {
      ctx.clip();
      const img = opts.photoImage;
      const ratio = Math.max((crestR * 2) / img.naturalWidth, (crestR * 2) / img.naturalHeight);
      const dw = img.naturalWidth * ratio;
      const dh = img.naturalHeight * ratio;
      ctx.drawImage(img, w / 2 - dw / 2, crestY - dh / 2, dw, dh);
    } else {
      ctx.fillStyle = theme.primary;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${Math.round(42 * s)}px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(getMonogram(state), w / 2, crestY + 2 * s);
    }
    ctx.restore();

    // Eyebrow
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = theme.accent;
    ctx.font = `700 ${Math.round(20 * s)}px "Plus Jakarta Sans", sans-serif`;
    const eyebrow = String(state.eyebrow || "SHUBH VIVAH • WEDDING BLESSINGS").toUpperCase();
    ctx.fillText(eyebrow, w / 2, 276 * s);

    // Bride & Groom Title (auto-fit width)
    const names = getDisplayNames(state);
    let nameSize = 84 * s;
    ctx.font = `700 ${Math.round(nameSize)}px "Cormorant Garamond", Georgia, serif`;
    while (ctx.measureText(names).width > w - 180 * s && nameSize > 42 * s) {
      nameSize -= 3 * s;
      ctx.font = `700 ${Math.round(nameSize)}px "Cormorant Garamond", Georgia, serif`;
    }
    ctx.fillStyle = theme.primary;
    ctx.fillText(names, w / 2, 354 * s);

    // Date & Venue
    const datePart = String(state.weddingDate || "").trim();
    const venuePart = String(state.venue || "").trim();
    const metaText = [datePart, venuePart].filter(Boolean).join("  •  ");
    let nextY = 398 * s;
    if (metaText) {
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(24 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(metaText, w / 2, nextY);
      nextY += 34 * s;
    }

    // Gold divider line
    ctx.beginPath();
    ctx.moveTo(w / 2 - 120 * s, nextY + 6 * s);
    ctx.lineTo(w / 2 + 120 * s, nextY + 6 * s);
    ctx.lineWidth = 2 * s;
    ctx.strokeStyle = theme.accentSoft;
    ctx.stroke();
    nextY += 44 * s;

    // Welcome / Blessings message
    ctx.fillStyle = theme.text;
    ctx.font = `500 ${Math.round(26 * s)}px "Plus Jakarta Sans", sans-serif`;
    const msg =
      String(state.welcomeMessage || "").trim() ||
      "Your presence is our greatest gift. Scan below to send your blessings & Shagun.";
    const msgLines = wrapLines(ctx, msg, w - 210 * s).slice(0, 3);
    msgLines.forEach((line) => {
      ctx.fillText(line, w / 2, nextY);
      nextY += 36 * s;
    });

    // QR Code Frame
    const qrBoxOuter = 430 * s;
    const qrBoxInner = 390 * s;
    const qrTop = Math.max(nextY + 18 * s, 540 * s);
    const qrX = (w - qrBoxOuter) / 2;

    drawRoundedRect(ctx, qrX, qrTop, qrBoxOuter, qrBoxOuter, 26 * s);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 3.5 * s;
    ctx.strokeStyle = theme.primary;
    ctx.stroke();

    const payload = getQrPayload(state);
    drawQrMatrix(ctx, payload, (w - qrBoxInner) / 2, qrTop + (qrBoxOuter - qrBoxInner) / 2, qrBoxInner);

    // Below QR: Payment / Scan instructions
    let infoY = qrTop + qrBoxOuter + 44 * s;
    ctx.fillStyle = theme.primary;
    ctx.font = `700 ${Math.round(28 * s)}px "Plus Jakarta Sans", sans-serif`;

    if (state.qrMode === "website" && String(state.websiteUrl || "").trim()) {
      ctx.fillText("Scan to Choose Shagun & Send a Wish", w / 2, infoY);
      infoY += 36 * s;
      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(21 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText("1. Scan with Camera   •   2. Pick Amount   •   3. Pay via UPI", w / 2, infoY);
      infoY += 38 * s;
      ctx.fillStyle = theme.text;
      ctx.font = `600 ${Math.round(20 * s)}px ui-monospace, Consolas, monospace`;
      ctx.fillText(String(state.websiteUrl).trim().slice(0, 56), w / 2, infoY);
    } else {
      const fixedAmt = global.UpiHelper.parsePositiveInt(state.fixedAmount);
      const heading = fixedAmt
        ? `Scan to Send ${global.UpiHelper.formatInr(fixedAmt)} Shagun via UPI`
        : "Scan with Any UPI App to Send Shagun";
      ctx.fillText(heading, w / 2, infoY);
      infoY += 36 * s;

      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(22 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText("Google Pay  •  PhonePe  •  Paytm  •  BHIM", w / 2, infoY);
      infoY += 42 * s;

      // UPI ID Pill
      const upiDisplay = String(state.upiId || "yourname@okicici").trim();
      const pillLabel = `UPI ID: ${upiDisplay}`;
      ctx.font = `700 ${Math.round(24 * s)}px ui-monospace, Consolas, monospace`;
      const pillW = Math.min(w - 180 * s, Math.max(360 * s, ctx.measureText(pillLabel).width + 64 * s));
      const pillH = 54 * s;
      const pillX = (w - pillW) / 2;

      drawRoundedRect(ctx, pillX, infoY - 34 * s, pillW, pillH, 14 * s);
      ctx.fillStyle = theme.softBg;
      ctx.fill();
      ctx.lineWidth = 1.5 * s;
      ctx.strokeStyle = theme.accent;
      ctx.stroke();

      ctx.fillStyle = theme.text;
      ctx.fillText(pillLabel, w / 2, infoY + 1 * s);
      infoY += 44 * s;

      if (String(state.payeeName || "").trim()) {
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(21 * s)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(`Payee: ${String(state.payeeName).trim()}`, w / 2, infoY);
      }
    }

    // Bottom footer blessing
    ctx.fillStyle = theme.muted;
    ctx.font = `italic 600 ${Math.round(24 * s)}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText("With love and gratitude", w / 2, h - 94 * s);
  }

  global.CardRenderer = {
    getDisplayNames,
    getMonogram,
    getQrPayload,
    renderCardToCanvas
  };
})(window);
