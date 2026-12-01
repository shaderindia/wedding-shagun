/**
 * Free Google Sheets "Shagun Ledger" Backend (Google Apps Script)
 * ----------------------------------------------------------------
 * Setup (takes ~2 minutes, ₹0 cost):
 * 1. Create a new Google Sheet (https://sheets.new)
 * 2. Open Extensions -> Apps Script
 * 3. Paste this entire code and click Save
 * 4. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into the "Google Sheet Web App URL" box on the website.
 *    Tip: open that URL in your browser — it should say the ledger is running.
 */

const SHEET_NAME = "Shagun Ledger";
const HEADERS = ["Timestamp", "Ref Code", "Guest Name", "Amount (INR)", "Status", "UTR / Ref No.", "Blessing", "Updated At"];

function getOrCreateLedgerSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Guests' text is public input: stop it being run as a spreadsheet formula
// (e.g. a "name" of =IMPORTXML(...)) and cap its length.
function cleanCell(value, maxLen) {
  let text = String(value == null ? "" : value).replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen || 200);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return text;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonOut({ ok: true, message: "Shagun Ledger is running. Paste this URL into the card builder." });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return jsonOut({ ok: false, error: "busy" });
  try {
    let data = {};
    try {
      data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    } catch (err) {
      return jsonOut({ ok: false, error: "bad json" });
    }

    const refCode = String(data.refCode || "").trim().toUpperCase();
    if (!/^SHG-[A-Z0-9]{4,8}$/.test(refCode)) return jsonOut({ ok: false, error: "bad ref" });

    const sheet = getOrCreateLedgerSheet();
    const now = new Date();
    const rawName = String(data.guestName || "").trim();
    const hasRealName = rawName && rawName !== "Anonymous Guest";
    const guestName = cleanCell(rawName || "Anonymous Guest", 60);
    let amount = Math.floor(Number(data.amountInr) || 0);
    if (amount < 0 || amount > 10000000) amount = 0;
    const utr = String(data.utr || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 22).toUpperCase();
    const blessing = cleanCell(data.blessing, 300);
    const status = data.event === "initiated" ? "UPI App Opened" : "Guest Confirmed";

    const values = sheet.getDataRange().getValues();
    let existingRow = -1;
    for (let i = values.length - 1; i >= 1; i--) {
      if (String(values[i][1]).trim().toUpperCase() === refCode) {
        existingRow = i + 1;
        break;
      }
    }

    if (existingRow > 0) {
      const currentStatus = String(values[existingRow - 1][4] || "");
      // Never downgrade: VERIFIED stays VERIFIED, Confirmed doesn't go back to "App Opened".
      let nextStatus = status;
      if (currentStatus.indexOf("VERIFIED") === 0) nextStatus = currentStatus;
      else if (currentStatus === "Guest Confirmed" && status === "UPI App Opened") nextStatus = currentStatus;
      if (hasRealName) sheet.getRange(existingRow, 3).setValue(guestName);
      if (amount > 0) sheet.getRange(existingRow, 4).setValue(amount);
      sheet.getRange(existingRow, 5).setValue(nextStatus);
      if (utr) sheet.getRange(existingRow, 6).setNumberFormat("@").setValue(utr);
      if (blessing) sheet.getRange(existingRow, 7).setValue(blessing);
      sheet.getRange(existingRow, 8).setValue(now);
    } else {
      sheet.appendRow([now, refCode, guestName, amount, status, "", blessing, now]);
      if (utr) sheet.getRange(sheet.getLastRow(), 6).setNumberFormat("@").setValue(utr);
    }

    return jsonOut({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Optional Zero-Cost Auto-Verification via Bank Credit Emails:
 * In Apps Script -> Triggers -> Add Trigger -> verifyBankEmails -> Time-driven -> Every 5 minutes.
 * Scans recent bank UPI credit alert emails in your Gmail for matching #SHG-XXXXXX ref codes.
 * Note: not every bank includes the UPI note in its alert email — if yours doesn't, verify by UTR.
 */
function verifyBankEmails() {
  const sheet = getOrCreateLedgerSheet();
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return;

  const threads = GmailApp.search("newer_than:7d (credited OR UPI) SHG", 0, 50);
  if (!threads.length) return;

  const found = {};
  threads.forEach(function (thread) {
    thread.getMessages().forEach(function (msg) {
      const text = (msg.getSubject() + "\n" + msg.getPlainBody()).toUpperCase();
      const matches = text.match(/SHG-[A-Z0-9]{4,8}\b/g) || [];
      matches.forEach(function (code) { found[code] = true; });
    });
  });

  for (let i = 1; i < values.length; i++) {
    const refCode = String(values[i][1] || "").trim().toUpperCase();
    const status = String(values[i][4] || "");
    if (refCode && status.indexOf("VERIFIED") !== 0 && found[refCode]) {
      sheet.getRange(i + 1, 5).setValue("VERIFIED (Bank Email)");
      sheet.getRange(i + 1, 8).setValue(new Date());
    }
  }
}
