export type Role = "owner" | "manager" | "cashier" | "kitchen" | "waiter";

export type Channel = "dine-in" | "takeaway" | "zomato" | "swiggy";
export type PayMode = "cash" | "upi" | "card" | "online";
export type OrderStatus = "new" | "preparing" | "ready" | "served" | "paid" | "cancelled";

export interface Outlet {
  id: string;
  name: string;
  short: string;
  city: string;
  address: string;
  factor: number; // relative size vs average outlet
  rent: number; // monthly
  manager: string;
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  available: boolean;
  popularity: number; // relative weight used for demo data
  bestseller?: boolean;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string; // kg, L, pcs
  stock: number;
  reorderAt: number; // alert level
  parLevel: number; // ideal level after reorder
  cost: number; // ₹ per unit
  vendorId: string;
}

export type Recipe = Record<string, [string, number][]>; // itemId -> [ingredientId, qty]

export interface OrderLine {
  itemId: string;
  qty: number;
  note?: string;
}

export interface Order {
  id: string;
  no: number;
  tableId: string | null;
  channel: Channel;
  lines: OrderLine[];
  status: OrderStatus;
  createdAt: number;
  readyAt?: number;
  paidAt?: number;
  payment?: PayMode;
  discountPct: number;
  customerId?: string;
  takenBy: string;
  cancelReason?: string;
  cancelledBy?: string;
  cancelledAt?: number;
}

export interface Table {
  id: string;
  label: string;
  seats: number;
  zone: string;
}

export interface Expense {
  id: string;
  date: number;
  category: string;
  description: string;
  amount: number;
  paidVia: "cash" | "upi" | "bank";
  vendorId?: string;
  addedBy: string;
}

export interface Vendor {
  id: string;
  name: string;
  supplies: string;
  phone: string;
  paymentTermsDays: number;
}

export interface VendorBill {
  id: string;
  vendorId: string;
  date: number;
  amount: number;
  paid: number;
  note: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  shift: "Morning" | "Evening" | "Full day";
  salary: number;
  phone: string;
  joined: string;
  advance: number;
}

export type AttendanceMark = "present" | "late" | "absent" | "leave" | "off";

export interface Customer {
  id: string;
  name: string;
  phone: string;
  visits: number;
  spend: number;
  points: number;
  lastVisit: number;
  favourite: string;
  birthday: string; // "MM-DD"
  tier: "Regular" | "Silver" | "Gold";
}

export interface Review {
  id: string;
  customer: string;
  rating: number;
  source: "Google" | "Zomato" | "Swiggy" | "In-store";
  text: string;
  date: number;
  replied: boolean;
}

export interface WastageEntry {
  id: string;
  date: number;
  ingredientId: string;
  qty: number;
  reason: string;
}

export interface PurchaseOrder {
  id: string;
  vendorId: string;
  date: number;
  lines: { ingredientId: string; qty: number }[];
  status: "ordered" | "received";
  total: number;
}

export interface DayClose {
  id: string;
  date: number;
  expected: number;
  counted: number;
  closedBy: string;
  note: string;
}

export interface DailyStat {
  date: number;
  sales: number;
  orders: number;
  foodCost: number;
  expenses: number;
  channel: Record<Channel, number>;
  payment: Record<PayMode, number>;
}
