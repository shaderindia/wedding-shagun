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
 *    and paste it into the "Google Sheet Shagun Ledger URL" box on the website.
 */

const SHEET_NAME = "Shagun Ledger";

function getOrCreateLedgerSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow([
      "Timestamp",
      "Ref Code",
      "Guest Name",
      "Amount (INR)",
      "Status",
      "UTR / Ref No.",
      "Blessing",
      "Updated At"
    ]);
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
        if (String(values[i][1]).trim() === refCode) {
          existingRow = i + 1;
          break;
        }
      }
    }

    if (existingRow > 0) {
      const currentStatus = String(values[existingRow - 1][4] || "");
      const nextStatus = currentStatus.indexOf("VERIFIED") === 0 ? currentStatus : status;
      sheet.getRange(existingRow, 3).setValue(guestName);
      if (amount > 0) sheet.getRange(existingRow, 4).setValue(amount);
      sheet.getRange(existingRow, 5).setValue(nextStatus);
      if (utr) sheet.getRange(existingRow, 6).setValue(utr);
      if (blessing) sheet.getRange(existingRow, 7).setValue(blessing);
      sheet.getRange(existingRow, 8).setValue(now);
    } else {
      sheet.appendRow([now, refCode, guestName, amount, status, utr, blessing, now]);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
      ContentService.MimeType.JSON
    );
  } finally {
    lock.releaseLock();
  }
}

/**
 * Optional Zero-Cost Auto-Verification via Bank Credit Emails:
 * In Apps Script -> Triggers -> Add Trigger -> verifyBankEmails -> Every 5 minutes.
 * Scans recent bank UPI credit alert emails in your Gmail for matching #SHG-XXXX ref codes.
 */
function verifyBankEmails() {
  const sheet = getOrCreateLedgerSheet();
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return;

  const threads = GmailApp.search('newer_than:7d (credited OR UPI) "SHG-"', 0, 30);
  if (!threads.length) return;

  const emailBodies = [];
  threads.forEach((thread) => {
    thread.getMessages().forEach((msg) => {
      emailBodies.push((msg.getSubject() + "\n" + msg.getPlainBody()).toUpperCase());
    });
  });

  const combined = emailBodies.join("\n---\n");
  for (let i = 1; i < values.length; i++) {
    const refCode = String(values[i][1] || "").trim().toUpperCase();
    const status = String(values[i][4] || "");
    if (refCode && status.indexOf("VERIFIED") !== 0 && combined.indexOf(refCode) !== -1) {
      sheet.getRange(i + 1, 5).setValue("VERIFIED (Bank Email)");
      sheet.getRange(i + 1, 8).setValue(new Date());
    }
  }
}
