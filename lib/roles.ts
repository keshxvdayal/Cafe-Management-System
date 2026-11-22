import type { Role } from "./types";

export interface RoleInfo {
  role: Role;
  title: string;
  person: string;
  pin: string;
  blurb: string;
  home: string;
}

export const ROLES: RoleInfo[] = [
  { role: "owner", title: "Owner", person: "Owner", pin: "1111", blurb: "Sees everything — sales, profit, all 7 outlets, reports and AI insights.", home: "/dashboard" },
  { role: "manager", title: "Outlet Manager", person: "Rohit Sharma", pin: "2222", blurb: "Runs the outlet — orders, stock, expenses, vendors and staff.", home: "/dashboard" },
  { role: "cashier", title: "Cashier", person: "Imran Khan", pin: "3333", blurb: "Takes orders, makes bills and closes the cash counter.", home: "/pos" },
  { role: "kitchen", title: "Kitchen", person: "Manoj Singh", pin: "4444", blurb: "Sees new orders on the kitchen screen and marks them ready.", home: "/kitchen" },
  { role: "waiter", title: "Waiter", person: "Ankit Negi", pin: "5555", blurb: "Takes table orders from the phone — sent straight to the kitchen.", home: "/pos" },
];

export type PageKey =
  | "dashboard" | "pos" | "kitchen" | "orders" | "menu" | "inventory" | "expenses" | "vendors"
  | "staff" | "customers" | "cash" | "reports" | "outlets" | "ai" | "settings";

export const ACCESS: Record<Role, PageKey[]> = {
  owner: ["dashboard", "ai", "outlets", "reports", "pos", "kitchen", "orders", "menu", "inventory", "expenses", "vendors", "staff", "customers", "cash", "settings"],
  manager: ["dashboard", "ai", "pos", "kitchen", "orders", "menu", "inventory", "expenses", "vendors", "staff", "customers", "cash", "reports"],
  cashier: ["pos", "orders", "cash", "customers"],
  kitchen: ["kitchen", "inventory"],
  waiter: ["pos", "kitchen"],
};

export function roleInfo(role: Role) {
  return ROLES.find((r) => r.role === role)!;
}
