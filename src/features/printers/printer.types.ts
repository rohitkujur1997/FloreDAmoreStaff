export type PrinterConnectionType =
  | "bluetooth"
  | "usb"
  | "wifi";


export type PrinterPurpose = "bill";


export type PrinterPaperWidth =
  | 58
  | 80;


export interface CafePrinter {
  id: string;

  businessId: string;

  name: string;

  connectionType:
    PrinterConnectionType;

  purpose:
    PrinterPurpose;

  paperWidth:
    PrinterPaperWidth;

  bluetoothAddress?:
    string;

  host?:
    string;

  port?:
    number;

  active:
    boolean;
}