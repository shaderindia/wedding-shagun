# Wedding Shagun QR Website

A fast, mobile-first wedding gift ("Shagun") website that guests open by scanning a venue QR code, choose an auspicious amount, write an optional blessing, and pay via any Indian UPI app (`upi://pay`), with an on-screen dynamic UPI QR code and one-tap Copy UPI ID fallback.

## Customize Before Sharing

Edit [`js/config.js`](./js/config.js):
- `coupleNames`, `monogram`, `weddingDate`, `venue`, `welcomeMessage`
- `couplePhotoUrl` (optional photo URL or `./assets/couple.jpg`; leave `""` for the monogram crest)
- `upiId` and `payeeName` (**replace `yourname@okicici` with your real UPI ID**)
- `presetAmounts` and `defaultAmount`
- `blessingEndpoint` (optional Formspree or Google Apps Script URL to log guest names & wishes)

## Printable Venue QR Standee

Open `?poster=1` on your deployed site URL (e.g., `https://<username>.github.io/<repo>/?poster=1`) to print an A5/A4 table standee QR code that points guests directly to your wedding website.

## Pre-Wedding Testing Checklist

1. Run a real **₹1 test transaction** on both **Android (Chrome)** and **iPhone (Safari)** using GPay, PhonePe, and Paytm.
2. Confirm the ₹1 reaches your bank account with the expected payee name.
3. Print one test standee on **matte cardstock** (avoid glossy lamination to prevent glare under venue lights) and scan from 1–2 feet away.
