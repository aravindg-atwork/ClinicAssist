export type Gender = 'Male' | 'Female' | 'Other';
export type VisitStatus = 'waiting' | 'consult' | 'done' | 'cancelled';
export type PayMode = 'Cash' | 'UPI' | 'Card' | 'Other';
export type Shift = 'full' | 'morning' | 'evening' | 'dual';

export interface Patient {
  id: string; code: string; name: string; phone: string; age: string; gender: Gender;
  address: string; blood: string; allergies: string; conditions: string;
  emName: string; emPhone: string; sheet: Record<string, string>; createdAt: string;
}
export interface RxItem { id: string; name: string; dose: string; days: string; note: string }
export interface LineItem { id: string; name: string; price: number }
export interface Payment { id: string; amount: number; mode: PayMode; at: string; byId: string }
export interface Visit {
  id: string; patientId: string; doctorId: string; day: string; token: number; status: VisitStatus;
  isNew: boolean; complaint: string; diagnosis: string; advice: string; rx: RxItem[];
  treatments: LineItem[]; fee: number; discount: number; payments: Payment[]; receiptNo?: string;
  photos?: string[]; followUp?: string; followDone?: boolean; createdAt: string; startedAt?: string; doneAt?: string;
}
export interface Treatment { id: string; name: string; price: number; minutes: string; note: string; active: boolean }
export interface Product {
  id: string; name: string; category: string; unit: string; price: number; cost: number; gst: number;
  low: number; stock: number; sku: string; batch: string; expiry?: string; note: string; archived: boolean; photo?: string;
}
export interface SaleItem { productId: string; name: string; unit: string; qty: number; price: number; cost: number; gst: number }
export interface Sale {
  id: string; no: string; day: string; at: string; customer: string; phone: string; patientId?: string;
  items: SaleItem[]; discount: number; payments: Payment[]; notes: string;
}
export interface Role { id: string; name: string; note: string; perms: string[]; locked?: boolean }
export interface Staff {
  id: string; name: string; phone: string; email: string; designation: string; department?: string; photo?: string; roleId: string;
  isDoctor: boolean; active: boolean; salt: string; pinHash: string;
  fee?: number; discountLimit: number; shift: Shift; hours: { am: [string, string]; pm: [string, string] };
}
export interface Notice { id: string; kind: 'queue' | 'ready' | 'done' | 'payment'; title: string; body: string; at: string; read: boolean; visitId?: string }
export interface Settings {
  clinicName: string; clinicType: string; address: string; phone: string; email: string; regNo: string; logo?: string; shopLogo?: string;
  openDays: number[]; opens: string; closes: string; idPrefix: string; receiptPrefix: string;
  theme: 'system' | 'light' | 'dark'; waitMins: number; autoCall: boolean;
  defaultFee: number; returningOn: boolean; returningFee: number; feeUpfront: boolean;
  treatmentMode: boolean; treatmentPlusFee: boolean;
  alerts: { queue: boolean; ready: boolean; done: boolean; payment: boolean; vibrate: boolean; sound: boolean; phone: boolean };
  wa: { token: string; followUp: string; due: string; general: string };
  pdf: { color: string; showHeader: boolean; showDoctor: boolean; footer: string };
  sheetTemplate: 'naturopathy' | 'general'; sheetOff: string[];
}
export interface DB {
  v: 1; ready: boolean; settings: Settings; patients: Patient[]; visits: Visit[]; treatments: Treatment[];
  products: Product[]; sales: Sale[]; roles: Role[]; staff: Staff[]; notices: Notice[];
  seq: { patient: number; receipt: number; sale: number };
}
