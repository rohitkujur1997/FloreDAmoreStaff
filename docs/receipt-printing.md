# Receipt preview and thermal printing

## Staff workflow

1. Open Settings → Receipt printer. Select **58 mm** for the Table / Vyapar 2-inch printer.
2. On Android, open Bluetooth settings and pair the printer. Return and refresh paired devices.
3. Select the printer, then use **Print test receipt**. Check that both edges and all characters print correctly.
4. Open a paid order → Preview Receipt. Review the item table, amount without GST, CGST, SGST and total.
5. Print via Bluetooth or share/save a PDF. The same paid order can be reprinted without another payment.

Printer selection and paper width are stored on the device per branch. Close other apps
using the printer before connecting. Every print opens a fresh connection and closes it
when finished. No automatic retries are performed because they can produce duplicate bills.

## Hardware support and limits

The Android local Expo module uses **Bluetooth Classic SPP + ESC/POS raster printing**.
It renders text into monochrome bands so accented café and customer names do not depend
on the printer's installed character code page. 58 mm uses 384 dots / 32 columns; 80 mm
uses 576 dots / 48 columns. No auto-cut command is sent (the 2-inch model has no cutter).
Physical compatibility with the user's exact hardware still needs the test receipt.

Vyapar's public specifications list Bluetooth + USB but do not document an iPhone BLE
service or an MFi protocol for the 2-inch model. **Direct Bluetooth from iOS is not
implemented or claimed supported.** iOS supports PDF sharing and AirPrint to a compatible
printer or print server. This Bluetooth/USB-only printer is not automatically an AirPrint
printer. USB transport is outside this Bluetooth integration; a system driver may expose it
through system printing on supported computers/devices.

Sources:
- https://vyaparapp.in/hardware/thermal-printer
- https://docs.expo.dev/versions/v57.0.0/sdk/print/
- https://developer.android.com/develop/connectivity/bluetooth/connect-bluetooth-devices

Bluetooth permissions are requested only when connecting/listing devices. Denied permission,
Bluetooth off, missing pairing, unavailable native module, connection failure, duplicate jobs,
and a 45-second job timeout all surface actionable errors. Paired-device selection intentionally
includes device names without guessing which vendors are printers; test printing verifies it.
A successful send is **not proof of physical printing**. Out-of-paper / lid-open / battery states
are not reliably exposed by the documented generic connection. Check the printer before retrying.

PDF and system printing use a separate HTML receipt with escaped text and no remote assets.
On web, a receipt-only window is printed instead of the full application page. Browser popup
blocking is reported. The OS/browser print dialog controls final paper size, scaling and margins;
match its paper size to the app selection. Android opening the print dialog does not confirm printing.

## Tax and historical orders

New order items retain their menu tax mode and rate. Existing item prices and snapshots are
preserved when editing quantities. GST included in a menu price is separated from that price;
exclusive GST is added once. Coupons proportionally reduce added tax. Receipts split the GST
into CGST and SGST, with the last paise assigned so the two amounts sum to the exact GST total.
Mixed rates are listed separately and zero/full-discount totals remain zero.

This flow is for the existing café's **intra-state GST** model. It does not introduce IGST,
inter-state supply, refunds/credit notes, split payments, HSN configuration or a new invoice-number
scheme. The existing business identity and invoice numbering are retained.

Paid order totals are never rewritten by preview or printing. Old orders without tax snapshots
retain recorded totals and display a note instead of inventing a historical rate or loading today's
menu rate. Old orders with zero recorded tax cannot retroactively recover included GST reliably.

## Build and rollout

- Build a **new Android binary** to include `modules/cafe-thermal` and Bluetooth permission.
  Expo Go and older binaries cannot acquire this module through an OTA update.
- Deploy the reviewed `firestore.rules` change before releasing the updated coupon calculation:
  `firebase deploy --only firestore:rules --project <your-project-id>`.
  The rule allows verified proportional tax reduction and keeps the previous client's unchanged-tax
  coupon path valid. No production rules were deployed during implementation.
- Check the business address, GSTIN and existing invoice numbering before using the receipt in production.
- Run `npm run typecheck`, `npm test`, and `npx expo export --platform all`.
- The local Firestore test `tests/emulator/shared-coupons.cjs` includes discounted GST, rejection of
  arbitrary tax changes, and legacy client compatibility. It targets demo data on localhost:8189 only.

## Physical acceptance checks

Test on an Android device with the actual printer: first pairing, permission denied then granted,
Bluetooth off, printer powered off, lost pairing, another app holding the connection, a long bill,
accented/non-Latin names, a fully discounted bill, paper-out mid-print, reconnect and deliberate reprint.
Test PDF sharing on iPhone; test AirPrint only with a compatible printer/server. Check 58 mm edges,
rate/quantity legibility and that printed CGST + SGST + taxable amount equals the paid total.
