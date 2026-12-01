# Wedding Blessings Card & Shagun QR Maker

A self-serve, zero-backend web studio where anyone can create their own **Wedding Blessings & UPI Shagun QR Card** and download a **print-ready PDF**, **300 DPI PNG**, or **standalone HTML wedding gift webpage**.

## Features
- **First-Page Builder (`index.html`):** Enter the **Bride's Name**, **Groom's Name**, wedding date/venue, blessing message, optional couple photo, and **UPI ID** with live format validation.
- **4 Wedding Themes:** Royal Maroon & Gold, Emerald & Ivory, Blush Rose & Gold, and Classic Noir & Gold.
- **3 Print Formats:** A5 Table Tent (`148 × 210 mm`), A4 Reception Standee (`210 × 297 mm`), and 4×6" Invite Card Insert.
- **Two QR Modes:**
  - **Direct UPI App QR:** Guests scan straight into GPay, PhonePe, Paytm, or BHIM (no hosting required).
  - **Interactive Website QR:** Link to your hosted Shagun page (`guest.html` or exported standalone `.html` file).
- **100% Client-Side Exports:** Uses locally bundled `qrcode-generator` and `jsPDF` (v2.5.2) with zero server uploads.

## Pre-Wedding Testing Checklist
1. Scan the preview QR with your phone's UPI app and run a real **₹1 test** to confirm your payee name appears accurately.
2. Print on **matte cardstock** (avoid glossy lamination to prevent glare under venue lighting).
