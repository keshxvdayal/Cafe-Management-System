import {
  BarChart3, Bell, BookOpen, Boxes, ChefHat, ClipboardList, IndianRupee, LayoutDashboard, Settings,
  ShoppingBag, Sparkles, Store, Truck, UserRound, Users, Wallet,
} from "lucide-react";
import type { PageKey } from "@/lib/roles";

export interface NavItem {
  key: PageKey;
  href: string;
  label: string;
  hint: string;
  icon: typeof Bell;
}

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      { key: "dashboard", href: "/dashboard", label: "Dashboard", hint: "Today at a glance", icon: LayoutDashboard },
      { key: "ai", href: "/ai", label: "AI Assistant", hint: "Smart tips & questions", icon: Sparkles },
      { key: "outlets", href: "/outlets", label: "All Outlets", hint: "Compare 7 stores", icon: Store },
      { key: "reports", href: "/reports", label: "Reports", hint: "Monthly profit & loss", icon: BarChart3 },
    ],
  },
  {
    section: "Daily work",
    items: [
      { key: "pos", href: "/pos", label: "Take Order", hint: "Tables, billing", icon: ShoppingBag },
      { key: "kitchen", href: "/kitchen", label: "Kitchen Screen", hint: "Orders to prepare", icon: ChefHat },
      { key: "orders", href: "/orders", label: "Orders & Bills", hint: "Every bill today", icon: ClipboardList },
      { key: "cash", href: "/cash", label: "Cash Counter", hint: "Day-end closing", icon: Wallet },
    ],
  },
  {
    section: "Manage",
    items: [
      { key: "menu", href: "/menu", label: "Menu & Prices", hint: "Items, recipes", icon: BookOpen },
      { key: "inventory", href: "/inventory", label: "Stock", hint: "Ingredients & alerts", icon: Boxes },
      { key: "expenses", href: "/expenses", label: "Expenses", hint: "Every rupee spent", icon: IndianRupee },
      { key: "vendors", href: "/vendors", label: "Vendors", hint: "Suppliers & dues", icon: Truck },
      { key: "staff", href: "/staff", label: "Staff", hint: "Attendance & salary", icon: Users },
      { key: "customers", href: "/customers", label: "Customers", hint: "Loyalty & reviews", icon: UserRound },
      { key: "settings", href: "/settings", label: "Logins & Access", hint: "Who sees what", icon: Settings },
    ],
  },
];

export const ALL_NAV = NAV.flatMap((s) => s.items);
