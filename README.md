# Wedding Blessings Card & Shagun QR Maker

A self-serve, zero-backend web studio where anyone can create their own **Wedding Blessings & UPI Shagun QR Card** and download a **print-ready PDF**, **300 DPI PNG**, or **standalone HTML wedding gift webpage**.

## Features
- **Builder (`index.html`):** Bride & groom names, wedding date/venue, blessing message, optional couple photo (auto square-cropped), and **UPI ID** with live format validation.
- **4 Wedding Themes:** Royal Maroon & Gold, Emerald & Ivory, Blush Rose & Gold, and Classic Noir & Gold.
- **3 Print Formats:** A5 Table Tent (`148 × 210 mm`), A4 Reception Standee (`210 × 297 mm`), and 4×6" Invite Card Insert. "Print Card" prints edge-to-edge at the exact paper size.
- **Two QR Modes:**
  - **Direct UPI App QR:** Guests scan straight into GPay, PhonePe, Paytm, or BHIM (no hosting required). Optional fixed amount.
  - **Interactive Website QR:** Links to your hosted Shagun page (`guest.html` or the exported standalone `.html` file).
- **Interactive Shagun Page settings:** Choose the suggested amounts, the pre-selected amount and the UPI payment note.
- **Free Google Sheets Shagun Ledger:** Every guest gets a unique `#SHG-XXXXXX` reference code that appears in the UPI note and in your sheet, with optional UTR entry and optional auto-verification from bank credit emails (`google-apps-script.gs`).
- **100% Client-Side Exports:** Uses locally bundled `qrcode-generator` and `jsPDF` (v2.5.2) with zero server uploads.

## Running locally
The card, PDF and PNG exports work when opening `index.html` directly. The **Standalone Website (.html)** export needs the page served over http(s), e.g.:

```bash
npx serve .        # or: python3 -m http.server
```

GitHub Pages / Netlify hosting works out of the box.

## Pre-Wedding Testing Checklist
1. Scan the preview QR with your phone's UPI app and run a real **₹1 test** to confirm your payee name appears accurately.
2. If you use the ledger, open your Apps Script `/exec` URL in a browser — it should say *"Shagun Ledger is running"* — then make a test payment from the exported page and check the row appears.
3. Print on **matte cardstock** (avoid glossy lamination to prevent glare under venue lighting).
