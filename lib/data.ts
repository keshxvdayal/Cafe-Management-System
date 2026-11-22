// Demo data for the Wafflesome HQ prototype.
// Everything is generated from a fixed seed, so the demo looks the same every time.
import type {
  AttendanceMark, Channel, Customer, DailyStat, DayClose, Expense, Ingredient, MenuItem, Order,
  OrderLine, Outlet, PayMode, PurchaseOrder, Recipe, Review, StaffMember, Table, Vendor, VendorBill,
  WastageEntry,
} from "./types";

export const DAY = 86_400_000;

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function startOfDay(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Start of the café's business day. Wafflesome is open 10 AM – 1 AM, so a "day" runs 5 AM → 5 AM.
 * Before 11 AM we keep showing the previous business day so the demo never looks empty.
 */
export function bizDayStart(now: number) {
  const d = startOfDay(now);
  return new Date(now).getHours() >= 11 ? d + 5 * 3600_000 : d - DAY + 5 * 3600_000;
}

/** When the outlet opened for the current business day (10 AM). */
export function bizOpen(now: number) {
  return bizDayStart(now) + 5 * 3600_000;
}

const pick =<T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length)];

function weightedPick<T extends { popularity: number }>(r: () => number, arr: T[]): T {
  const total = arr.reduce((s, x) => s + x.popularity, 0);
  let n = r() * total;
  for (const x of arr) {
    n -= x.popularity;
    if (n <= 0) return x;
  }
  return arr[arr.length - 1];
}

/* ---------------------------------- Outlets --------------------------------- */

export const OUTLETS: Outlet[] = [
  { id: "gk1", name: "Greater Kailash-1", short: "GK-1 (Flagship)", city: "New Delhi", address: "M-71, Greater Kailash-1, M Block", factor: 1.3, rent: 320000, manager: "Rohit Sharma" },
  { id: "pbagh", name: "Punjabi Bagh", short: "Punjabi Bagh", city: "New Delhi", address: "Shop 3, North Avenue Road, West Punjabi Bagh", factor: 1.05, rent: 260000, manager: "Simran Kaur" },
  { id: "cp", name: "Connaught Place", short: "Connaught Place", city: "New Delhi", address: "N-20, Connaught Circus, Block N", factor: 1.2, rent: 480000, manager: "Arjun Mehta" },
  { id: "mtown", name: "Model Town", short: "Model Town", city: "New Delhi", address: "F14-20, Model Town Phase 2", factor: 0.92, rent: 210000, manager: "Neha Gupta" },
  { id: "fbd", name: "Faridabad", short: "Faridabad", city: "Faridabad", address: "A-001, Puri 81 High Street, Sector 81", factor: 0.78, rent: 160000, manager: "Vikas Yadav" },
  { id: "kundli", name: "Kundli", short: "Kundli", city: "Sonipat", address: "Kundli, Sonipat, Haryana", factor: 0.62, rent: 130000, manager: "Pooja Rana" },
  { id: "kanpur", name: "Kanpur", short: "Kanpur", city: "Kanpur", address: "Kanpur, Uttar Pradesh", factor: 0.7, rent: 120000, manager: "Ankit Tiwari" },
];

/** The outlet whose day-to-day operations (orders, kitchen, stock) are live in this demo. */
export const LIVE_OUTLET = "gk1";

/* ----------------------------------- Menu ----------------------------------- */

export const CATEGORIES = [
  "Classic Waffles",
  "Signature Waffles",
  "Pancakes",
  "Savoury Waffles",
  "Hot Coffee",
  "Cold Coffee",
  "Frappes & Shakes",
  "Desserts",
];

const m = (id: string, name: string, category: string, price: number, popularity: number, bestseller = false): MenuItem =>
  ({ id, name, category, price, popularity, available: true, bestseller });

export const SEED_MENU: MenuItem[] = [
  m("w-maple", "Classic Maple Butter Waffle", "Classic Waffles", 199, 6),
  m("w-honey", "Honey Butter Waffle", "Classic Waffles", 199, 3),
  m("w-nutella", "Nutella Classic Waffle", "Classic Waffles", 249, 9, true),
  m("w-dark", "Belgian Dark Chocolate Waffle", "Classic Waffles", 249, 7),
  m("w-white", "White Chocolate Waffle", "Classic Waffles", 249, 4),
  m("w-triple", "Triple Chocolate Waffle", "Classic Waffles", 289, 6),
  m("w-biscoff", "Lotus Biscoff Waffle", "Classic Waffles", 299, 7),
  m("s-strawnut", "Strawberry Nutella Waffle", "Signature Waffles", 329, 10, true),
  m("s-kitkat", "KitKat Crunch Waffle", "Signature Waffles", 309, 5),
  m("s-redvelvet", "Red Velvet Cream Cheese Waffle", "Signature Waffles", 319, 5),
  m("s-blueberry", "Blueberry Cheesecake Waffle", "Signature Waffles", 339, 3),
  m("s-banana", "Salted Caramel Banana Waffle", "Signature Waffles", 299, 3),
  m("p-strawnut", "Strawberry Nutella Pancake", "Pancakes", 319, 6, true),
  m("p-maple", "Classic Maple Pancake", "Pancakes", 229, 3),
  m("p-biscoff", "Biscoff Pancake", "Pancakes", 299, 3),
  m("v-cheesecorn", "Cheese Corn Waffle", "Savoury Waffles", 249, 3),
  m("v-paneer", "Peri Peri Paneer Waffle", "Savoury Waffles", 279, 3),
  m("v-pizza", "Pizza Waffle", "Savoury Waffles", 269, 3),
  m("c-espresso", "Espresso", "Hot Coffee", 129, 2),
  m("c-cappuccino", "Cappuccino", "Hot Coffee", 179, 6),
  m("c-latte", "Café Latte", "Hot Coffee", 189, 5),
  m("c-hazelnut", "Hazelnut Latte", "Hot Coffee", 219, 4),
  m("c-hotchoc", "Hot Chocolate", "Hot Coffee", 199, 4),
  m("i-sclatte", "Salted Caramel Iced Latte", "Cold Coffee", 249, 8, true),
  m("i-coldbrew", "Cold Brew", "Cold Coffee", 229, 4),
  m("i-americano", "Iced Americano", "Cold Coffee", 179, 3),
  m("i-orange", "Orange Coffee Spritz", "Cold Coffee", 259, 4),
  m("f-classic", "Classic Frappe", "Frappes & Shakes", 229, 6),
  m("f-nutella", "Nutella Frappe", "Frappes & Shakes", 269, 5),
  m("f-biscoff", "Biscoff Shake", "Frappes & Shakes", 279, 4),
  m("f-oreo", "Oreo Shake", "Frappes & Shakes", 249, 4),
  m("d-affogato", "Salted Caramel Affogato", "Desserts", 239, 4),
  m("d-montblanc", "Mont Blanc", "Desserts", 289, 3),
  m("d-sundae", "Waffle Sundae", "Desserts", 279, 4),
];

/* -------------------------------- Ingredients ------------------------------- */

const ing = (id: string, name: string, unit: string, stock: number, reorderAt: number, parLevel: number, cost: number, vendorId: string): Ingredient =>
  ({ id, name, unit, stock, reorderAt, parLevel, cost, vendorId });

export const SEED_INGREDIENTS: Ingredient[] = [
  ing("premix", "Waffle Premix", "kg", 38, 15, 60, 180, "v-bakery"),
  ing("rvpremix", "Red Velvet Premix", "kg", 4.2, 3, 10, 260, "v-bakery"),
  ing("milk", "Full Cream Milk", "L", 26, 20, 60, 66, "v-dairy"),
  ing("butter", "Butter", "kg", 7.5, 4, 12, 560, "v-dairy"),
  ing("whipcream", "Whipped Cream", "L", 3.2, 4, 12, 300, "v-dairy"),
  ing("icecream", "Vanilla Ice Cream", "L", 9, 6, 20, 350, "v-dairy"),
  ing("creamcheese", "Cream Cheese", "kg", 2.4, 1.5, 5, 900, "v-dairy"),
  ing("cheese", "Mozzarella Cheese", "kg", 3.8, 2, 8, 520, "v-dairy"),
  ing("paneer", "Paneer", "kg", 2.1, 1.5, 5, 420, "v-dairy"),
  ing("beans", "House Blend Coffee Beans", "kg", 4.6, 3, 10, 1400, "v-coffee"),
  ing("nutella", "Nutella", "kg", 5.5, 4, 15, 900, "v-imports"),
  ing("darkchoc", "Belgian Dark Chocolate", "kg", 6.2, 3, 12, 800, "v-imports"),
  ing("whitechoc", "White Chocolate", "kg", 3.1, 2, 8, 850, "v-imports"),
  ing("biscoff", "Lotus Biscoff Spread", "kg", 2.2, 3, 10, 1100, "v-imports"),
  ing("maple", "Maple Syrup", "L", 4.0, 2, 8, 1200, "v-imports"),
  ing("caramel", "Salted Caramel Sauce", "L", 3.4, 2, 8, 500, "v-imports"),
  ing("blueberry", "Blueberry Compote", "kg", 1.6, 1.5, 5, 950, "v-imports"),
  ing("hazelnut", "Hazelnut Syrup", "L", 2.6, 1, 4, 900, "v-imports"),
  ing("chestnut", "Chestnut Cream", "kg", 1.4, 1, 4, 1400, "v-imports"),
  ing("cocoa", "Hot Chocolate Powder", "kg", 2.8, 1.5, 6, 700, "v-imports"),
  ing("strawberry", "Fresh Strawberries", "kg", 2.4, 3, 8, 400, "v-fruits"),
  ing("banana", "Banana", "kg", 4, 2, 6, 60, "v-fruits"),
  ing("orange", "Fresh Orange Juice", "L", 3, 2, 6, 160, "v-fruits"),
  ing("veggies", "Corn & Veggies", "kg", 3.5, 2, 6, 80, "v-fruits"),
  ing("kitkat", "KitKat Bars", "pcs", 60, 40, 150, 20, "v-bakery"),
  ing("oreo", "Oreo Biscuits", "kg", 2.5, 1.5, 5, 400, "v-bakery"),
  ing("sugar", "Sugar", "kg", 18, 8, 30, 45, "v-bakery"),
  ing("ice", "Ice", "kg", 30, 20, 60, 10, "v-bakery"),
  ing("cups", "Cups & Lids", "pcs", 420, 300, 1500, 6, "v-pack"),
  ing("boxes", "Waffle Boxes", "pcs", 180, 250, 1000, 12, "v-pack"),
];

const waffle = (extra: [string, number][]): [string, number][] => [["premix", 0.12], ["butter", 0.02], ...extra];
const bev = (extra: [string, number][]): [string, number][] => [["cups", 1], ...extra];

export const RECIPES: Recipe = {
  "w-maple": waffle([["maple", 0.03], ["butter", 0.015]]),
  "w-honey": waffle([["sugar", 0.03], ["butter", 0.015]]),
  "w-nutella": waffle([["nutella", 0.06]]),
  "w-dark": waffle([["darkchoc", 0.06]]),
  "w-white": waffle([["whitechoc", 0.06]]),
  "w-triple": waffle([["darkchoc", 0.04], ["whitechoc", 0.03], ["nutella", 0.02]]),
  "w-biscoff": waffle([["biscoff", 0.05]]),
  "s-strawnut": waffle([["nutella", 0.05], ["strawberry", 0.06], ["whipcream", 0.03]]),
  "s-kitkat": waffle([["darkchoc", 0.04], ["kitkat", 2]]),
  "s-redvelvet": [["rvpremix", 0.12], ["butter", 0.02], ["creamcheese", 0.05]],
  "s-blueberry": waffle([["creamcheese", 0.04], ["blueberry", 0.05]]),
  "s-banana": waffle([["caramel", 0.04], ["banana", 0.1]]),
  "p-strawnut": [["premix", 0.14], ["milk", 0.05], ["nutella", 0.05], ["strawberry", 0.06]],
  "p-maple": [["premix", 0.14], ["milk", 0.05], ["maple", 0.03], ["butter", 0.02]],
  "p-biscoff": [["premix", 0.14], ["milk", 0.05], ["biscoff", 0.05]],
  "v-cheesecorn": waffle([["cheese", 0.06], ["veggies", 0.06]]),
  "v-paneer": waffle([["paneer", 0.07], ["veggies", 0.04]]),
  "v-pizza": waffle([["cheese", 0.07], ["veggies", 0.06]]),
  "c-espresso": bev([["beans", 0.018]]),
  "c-cappuccino": bev([["beans", 0.018], ["milk", 0.18]]),
  "c-latte": bev([["beans", 0.018], ["milk", 0.22]]),
  "c-hazelnut": bev([["beans", 0.018], ["milk", 0.22], ["hazelnut", 0.02]]),
  "c-hotchoc": bev([["cocoa", 0.03], ["milk", 0.22]]),
  "i-sclatte": bev([["beans", 0.018], ["milk", 0.2], ["caramel", 0.03], ["ice", 0.15]]),
  "i-coldbrew": bev([["beans", 0.025], ["ice", 0.15]]),
  "i-americano": bev([["beans", 0.018], ["ice", 0.15]]),
  "i-orange": bev([["beans", 0.018], ["orange", 0.12], ["ice", 0.12]]),
  "f-classic": bev([["beans", 0.015], ["milk", 0.2], ["icecream", 0.06], ["ice", 0.1]]),
  "f-nutella": bev([["beans", 0.012], ["milk", 0.2], ["nutella", 0.03], ["icecream", 0.06]]),
  "f-biscoff": bev([["milk", 0.22], ["biscoff", 0.03], ["icecream", 0.08]]),
  "f-oreo": bev([["milk", 0.22], ["oreo", 0.04], ["icecream", 0.08]]),
  "d-affogato": [["beans", 0.018], ["icecream", 0.1], ["caramel", 0.02]],
  "d-montblanc": [["chestnut", 0.06], ["whipcream", 0.05], ["sugar", 0.02]],
  "d-sundae": waffle([["icecream", 0.12], ["darkchoc", 0.03]]),
};

export function itemFoodCost(itemId: string, ingredients: Ingredient[]) {
  const r = RECIPES[itemId] ?? [];
  return r.reduce((s, [iid, q]) => s + (ingredients.find((i) => i.id === iid)?.cost ?? 0) * q, 0);
}

/* ---------------------------------- Vendors --------------------------------- */

export const SEED_VENDORS: Vendor[] = [
  { id: "v-dairy", name: "Shree Krishna Dairy", supplies: "Milk, butter, cream, cheese, paneer, ice cream", phone: "98110 4xxxx", paymentTermsDays: 7 },
  { id: "v-coffee", name: "Hill Estate Coffee Roasters", supplies: "House blend coffee beans", phone: "98730 2xxxx", paymentTermsDays: 15 },
  { id: "v-imports", name: "Gourmet Pantry Imports", supplies: "Nutella, Biscoff, chocolates, syrups, sauces", phone: "99100 7xxxx", paymentTermsDays: 30 },
  { id: "v-fruits", name: "FreshFarm Azadpur Mandi", supplies: "Strawberries, bananas, oranges, vegetables", phone: "98185 6xxxx", paymentTermsDays: 0 },
  { id: "v-bakery", name: "Kumar Bakery Supplies", supplies: "Waffle premix, sugar, biscuits, ice", phone: "98990 1xxxx", paymentTermsDays: 15 },
  { id: "v-pack", name: "Delhi Eco Packaging Co.", supplies: "Cups, lids, waffle boxes, bags", phone: "93120 8xxxx", paymentTermsDays: 30 },
];

/* ---------------------------------- Tables ---------------------------------- */

export const TABLES: Table[] = [
  ...Array.from({ length: 8 }, (_, i) => ({ id: `T${i + 1}`, label: `T${i + 1}`, seats: i < 4 ? 2 : 4, zone: "Ground Floor" })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: `T${i + 9}`, label: `T${i + 9}`, seats: i < 2 ? 6 : 4, zone: "First Floor" })),
];

/* ----------------------------------- Staff ---------------------------------- */

export const SEED_STAFF: StaffMember[] = [
  { id: "s1", name: "Rohit Sharma", role: "Outlet Manager", shift: "Full day", salary: 48000, phone: "98xxx 11223", joined: "2019-04-02", advance: 0 },
  { id: "s2", name: "Kavya Iyer", role: "Asst. Manager", shift: "Evening", salary: 32000, phone: "98xxx 22314", joined: "2021-08-17", advance: 0 },
  { id: "s3", name: "Imran Khan", role: "Cashier", shift: "Morning", salary: 19000, phone: "97xxx 33410", joined: "2022-01-10", advance: 2000 },
  { id: "s4", name: "Priya Verma", role: "Cashier", shift: "Evening", salary: 19000, phone: "99xxx 44521", joined: "2023-03-05", advance: 0 },
  { id: "s5", name: "Aman Joshi", role: "Head Barista", shift: "Morning", salary: 26000, phone: "98xxx 55632", joined: "2020-11-21", advance: 0 },
  { id: "s6", name: "Sahil Bansal", role: "Barista", shift: "Evening", salary: 18000, phone: "96xxx 66743", joined: "2023-07-14", advance: 1500 },
  { id: "s7", name: "Deepak Rawat", role: "Barista", shift: "Morning", salary: 17500, phone: "98xxx 77854", joined: "2024-02-01", advance: 0 },
  { id: "s8", name: "Manoj Singh", role: "Head Waffle Chef", shift: "Full day", salary: 30000, phone: "97xxx 88965", joined: "2018-06-11", advance: 0 },
  { id: "s9", name: "Ravi Kumar", role: "Waffle Chef", shift: "Morning", salary: 20000, phone: "99xxx 99076", joined: "2022-09-19", advance: 3000 },
  { id: "s10", name: "Sunil Pal", role: "Waffle Chef", shift: "Evening", salary: 20000, phone: "98xxx 10187", joined: "2023-12-02", advance: 0 },
  { id: "s11", name: "Ankit Negi", role: "Server", shift: "Morning", salary: 15000, phone: "96xxx 21298", joined: "2024-05-08", advance: 0 },
  { id: "s12", name: "Rahul Das", role: "Server", shift: "Evening", salary: 15000, phone: "98xxx 32309", joined: "2024-08-23", advance: 0 },
  { id: "s13", name: "Meena Devi", role: "Server", shift: "Evening", salary: 15000, phone: "97xxx 43410", joined: "2025-01-15", advance: 1000 },
  { id: "s14", name: "Gopal Prasad", role: "Housekeeping", shift: "Full day", salary: 13000, phone: "99xxx 54521", joined: "2021-03-30", advance: 0 },
];

/** Attendance for the last 30 days (index 0 = today). */
export function seedAttendance(now: number): Record<string, Record<number, AttendanceMark>> {
  const r = mulberry32(77);
  const out: Record<string, Record<number, AttendanceMark>> = {};
  const today = startOfDay(now);
  for (const s of SEED_STAFF) {
    out[s.id] = {};
    const weeklyOff = Math.floor(r() * 7);
    for (let d = 0; d < 30; d++) {
      const date = today - d * DAY;
      const dow = new Date(date).getDay();
      let mark: AttendanceMark;
      if (dow === weeklyOff) mark = "off";
      else {
        const x = r();
        mark = x < 0.84 ? "present" : x < 0.92 ? "late" : x < 0.96 ? "leave" : "absent";
      }
      if (d === 0 && (s.id === "s6" || s.id === "s12")) mark = "absent";
      if (d === 0 && s.id === "s13") mark = "late";
      if (d === 0 && mark === "off" && s.id === "s1") mark = "present";
      out[s.id][date] = mark;
    }
  }
  return out;
}

/* --------------------------------- Customers -------------------------------- */

const FIRST = ["Aarav", "Ananya", "Vivaan", "Diya", "Ishaan", "Saanvi", "Kabir", "Myra", "Reyansh", "Aditi", "Arjun", "Kiara", "Rohan", "Tara", "Dev", "Meher", "Yash", "Nisha", "Karan", "Riya", "Aryan", "Sara", "Varun", "Isha", "Nikhil", "Pihu", "Manav", "Zoya", "Raghav", "Jiya", "Kunal", "Anvi", "Siddharth", "Naina", "Harsh", "Avni", "Pranav", "Trisha", "Om", "Mahi"];
const LAST = ["Malhotra", "Kapoor", "Khanna", "Bhatia", "Arora", "Chopra", "Sethi", "Gupta", "Agarwal", "Jain", "Mehra", "Bajaj", "Ahuja", "Sood", "Saxena", "Goel"];

export function seedCustomers(now: number): Customer[] {
  const r = mulberry32(42);
  return FIRST.map((f, i) => {
    const visits = Math.max(1, Math.round(r() ** 2 * 48));
    const spend = Math.round(visits * (320 + r() * 380));
    const tier: Customer["tier"] = visits >= 25 ? "Gold" : visits >= 10 ? "Silver" : "Regular";
    const lastDays = i % 7 === 3 ? 30 + Math.floor(r() * 40) : Math.floor(r() * 24);
    return {
      id: `c${i + 1}`,
      name: `${f} ${pick(r, LAST)}`,
      phone: `9${Math.floor(r() * 9)}xxx xx${String(Math.floor(r() * 900) + 100)}`,
      visits,
      spend,
      points: Math.round(spend / 20) - Math.round(r() * visits * 4),
      lastVisit: startOfDay(now) - lastDays * DAY,
      favourite: weightedPick(r, SEED_MENU).name,
      birthday: `${String((i % 12) + 1).padStart(2, "0")}-${String(Math.floor(r() * 27) + 1).padStart(2, "0")}`,
      tier,
    };
  });
}

export function seedReviews(now: number): Review[] {
  const t = startOfDay(now);
  return [
    { id: "r1", customer: "Ananya K.", rating: 5, source: "Google", text: "Best Strawberry Nutella waffle in Delhi. Crispy, hot and not too sweet!", date: t - 0 * DAY, replied: false },
    { id: "r2", customer: "Vikram S.", rating: 4, source: "Zomato", text: "Loved the salted caramel iced latte. Delivery took a little long.", date: t - 1 * DAY, replied: false },
    { id: "r3", customer: "Megha T.", rating: 2, source: "Swiggy", text: "Waffle was soggy by the time it arrived. Packaging needs vents.", date: t - 1 * DAY, replied: false },
    { id: "r4", customer: "Rahul B.", rating: 5, source: "In-store", text: "Staff was super friendly, Mont Blanc was a delight.", date: t - 2 * DAY, replied: true },
    { id: "r5", customer: "Sana M.", rating: 5, source: "Google", text: "Our Sunday ritual. The Biscoff waffle never disappoints.", date: t - 3 * DAY, replied: true },
    { id: "r6", customer: "Dhruv A.", rating: 3, source: "Zomato", text: "Good taste but they ran out of strawberries in the evening.", date: t - 4 * DAY, replied: false },
    { id: "r7", customer: "Ira P.", rating: 4, source: "Google", text: "Orange coffee spritz is unique. Seating is a bit cramped on weekends.", date: t - 5 * DAY, replied: true },
    { id: "r8", customer: "Kunal J.", rating: 5, source: "In-store", text: "Pizza waffle!! Who knew savoury waffles could be this good.", date: t - 6 * DAY, replied: true },
    { id: "r9", customer: "Ritika G.", rating: 4, source: "Swiggy", text: "Fresh and tasty. Would love a smaller size option.", date: t - 8 * DAY, replied: false },
    { id: "r10", customer: "Anmol D.", rating: 5, source: "Google", text: "100% veg and real ingredients — you can taste the difference.", date: t - 9 * DAY, replied: true },
  ];
}

/* -------------------------------- Live orders ------------------------------- */

function randomLines(r: () => number, menu: MenuItem[]): OrderLine[] {
  const n = r() < 0.45 ? 1 : r() < 0.75 ? 2 : r() < 0.92 ? 3 : 4;
  const lines: OrderLine[] = [];
  for (let i = 0; i < n; i++) {
    const it = weightedPick(r, menu);
    const ex = lines.find((l) => l.itemId === it.id);
    if (ex) ex.qty++;
    else lines.push({ itemId: it.id, qty: r() < 0.85 ? 1 : 2 });
  }
  return lines;
}

const WAITERS = ["Ankit", "Rahul", "Meena"];
const NOTES = ["Less sweet", "Extra crispy", "No whipped cream", "Oat milk", "Extra hot", "Cut in 4"];

/** Today's orders for the live outlet: paid orders through the day, plus a few still in the kitchen. */
export function seedOrders(now: number): Order[] {
  const r = mulberry32(2013);
  const orders: Order[] = [];
  // Spread orders from opening (10 AM) until ~45 min ago or closing (1 AM), busier in the evening.
  const start = bizOpen(now);
  const end = Math.min(now - 45 * 60_000, start + 15 * 3600_000);
  const span = Math.max(end - start, 30 * 60_000);
  const dow = new Date(start).getDay();
  const perHour = 10.5 * (dow === 0 ? 1.4 : dow === 6 ? 1.33 : dow === 5 ? 1.15 : 1);
  const count = Math.max(14, Math.round((span / 3600_000) * perHour));
  const rush = (t: number) => { const h = new Date(t).getHours(); return h >= 17 && h < 23 ? 1 : h >= 12 && h < 15 ? 0.75 : 0.5; };
  const times: number[] = [];
  while (times.length < count) { const t = start + r() * span; if (r() < rush(t)) times.push(t); }
  times.sort((a, b) => a - b);
  times.forEach((t, i) => {
    const x = r();
    const channel: Channel = x < 0.52 ? "dine-in" : x < 0.68 ? "takeaway" : x < 0.86 ? "zomato" : "swiggy";
    const y = r();
    const payment: PayMode = channel === "zomato" || channel === "swiggy" ? "online" : y < 0.58 ? "upi" : y < 0.8 ? "card" : "cash";
    orders.push({
      id: `o${i + 1}`,
      no: 1001 + i,
      tableId: channel === "dine-in" ? TABLES[Math.floor(r() * TABLES.length)].id : null,
      channel,
      lines: randomLines(r, SEED_MENU),
      status: r() < 0.03 ? "cancelled" : "paid",
      createdAt: t,
      readyAt: Math.min(now - 2 * 60_000, t + (6 + r() * 9) * 60_000),
      paidAt: Math.min(now - 60_000, t + (25 + r() * 30) * 60_000),
      payment,
      discountPct: r() < 0.12 ? 10 : 0,
      customerId: r() < 0.3 ? `c${Math.floor(r() * 40) + 1}` : undefined,
      takenBy: pick(r, WAITERS),
    });
  });
  // Orders still in progress right now
  const live: [string | null, Channel, OrderStatusLite, number][] = [
    ["T3", "dine-in", "new", 2],
    ["T7", "dine-in", "preparing", 6],
    [null, "zomato", "preparing", 9],
    ["T10", "dine-in", "ready", 13],
    ["T5", "dine-in", "served", 28],
    ["T12", "dine-in", "served", 41],
    [null, "swiggy", "new", 1],
  ];
  live.forEach(([tableId, channel, status, minsAgo], i) => {
    const lines = randomLines(r, SEED_MENU);
    if (i === 0) lines[0].note = pick(r, NOTES);
    if (i === 2) lines[0].note = "Pack sauces separately";
    orders.push({
      id: `o${count + i + 1}`,
      no: 1001 + count + i,
      tableId,
      channel,
      lines,
      status,
      createdAt: now - minsAgo * 60_000,
      readyAt: status === "ready" || status === "served" ? now - Math.max(minsAgo - 10, 1) * 60_000 : undefined,
      discountPct: 0,
      takenBy: pick(r, WAITERS),
    });
  });
  return orders;
}
type OrderStatusLite = "new" | "preparing" | "ready" | "served";

/* ------------------------------ Expenses & bills ---------------------------- */

export const EXPENSE_CATEGORIES = [
  "Raw Material",
  "Rent",
  "Salaries",
  "Electricity",
  "Gas (LPG)",
  "Packaging",
  "Repairs & Maintenance",
  "Marketing",
  "Aggregator Commission",
  "Cleaning & Supplies",
  "Miscellaneous",
];

export function seedExpenses(now: number): Expense[] {
  const r = mulberry32(99);
  const out: Expense[] = [];
  const today = startOfDay(bizOpen(now));
  let n = 0;
  const add = (daysAgo: number, category: string, description: string, amount: number, paidVia: Expense["paidVia"], vendorId?: string) =>
    out.push({ id: `e${++n}`, date: Math.min(now - 30 * 60_000, today - daysAgo * DAY + 11 * 3600_000 + Math.floor(r() * 8) * 3600_000), category, description, amount: Math.round(amount), paidVia, vendorId, addedBy: "Rohit Sharma" });

  for (let d = 0; d < 60; d++) {
    add(d, "Raw Material", "Fresh strawberries & fruits", 1800 + r() * 1400, "cash", "v-fruits");
    add(d, "Raw Material", "Daily milk & dairy", 2600 + r() * 900, "upi", "v-dairy");
    if (d % 3 === 0) add(d, "Cleaning & Supplies", "Cleaning supplies & tissues", 300 + r() * 500, "cash");
    if (d % 4 === 1) add(d, "Gas (LPG)", "2 commercial LPG cylinders", 3900, "upi");
    if (d % 7 === 2) add(d, "Raw Material", "Imported spreads & chocolate", 14000 + r() * 6000, "bank", "v-imports");
    if (d % 7 === 5) add(d, "Packaging", "Cups, lids & waffle boxes", 5200 + r() * 2200, "bank", "v-pack");
    if (d % 10 === 3) add(d, "Raw Material", "Coffee beans — house blend", 12600 + r() * 2000, "bank", "v-coffee");
    if (d % 6 === 4) add(d, "Raw Material", "Waffle premix & sugar", 7800 + r() * 2500, "bank", "v-bakery");
    if (d % 9 === 6) add(d, "Repairs & Maintenance", pick(r, ["Waffle iron servicing", "Coffee machine descaling", "AC servicing", "Plumber visit"]), 1200 + r() * 3200, "upi");
    if (d % 12 === 2) add(d, "Marketing", pick(r, ["Instagram promotion", "Influencer visit", "Flyers printing"]), 4000 + r() * 8000, "bank");
    if (d % 7 === 0) add(d, "Aggregator Commission", "Zomato & Swiggy weekly commission", 18000 + r() * 6000, "bank");
  }
  // monthly fixed costs
  for (const monthsAgo of [0, 1]) {
    const dt = new Date(today);
    dt.setMonth(dt.getMonth() - monthsAgo, 1);
    const daysAgo = Math.round((today - dt.getTime()) / DAY);
    if (daysAgo <= 60) {
      add(daysAgo, "Rent", "Monthly shop rent — M-71 GK-1", 320000, "bank");
      add(daysAgo, "Electricity", "BSES electricity bill", 58000 + r() * 9000, "bank");
      add(daysAgo, "Salaries", "Staff salaries (14 people)", 307500, "bank");
    }
  }
  // today's entries (keep "Today's spend" lively)
  add(0, "Miscellaneous", "Tea & snacks for staff", 340, "cash");
  return out.sort((a, b) => b.date - a.date);
}

export function seedBills(now: number): VendorBill[] {
  const t = startOfDay(now);
  return [
    { id: "b1", vendorId: "v-imports", date: t - 26 * DAY, amount: 86400, paid: 50000, note: "Nutella, Biscoff, chocolate — Oct stock" },
    { id: "b2", vendorId: "v-imports", date: t - 9 * DAY, amount: 42300, paid: 0, note: "Syrups & sauces" },
    { id: "b3", vendorId: "v-coffee", date: t - 18 * DAY, amount: 56000, paid: 56000, note: "40 kg house blend" },
    { id: "b4", vendorId: "v-coffee", date: t - 4 * DAY, amount: 28000, paid: 0, note: "20 kg house blend" },
    { id: "b5", vendorId: "v-dairy", date: t - 10 * DAY, amount: 38200, paid: 20000, note: "Weekly dairy supply" },
    { id: "b6", vendorId: "v-dairy", date: t - 3 * DAY, amount: 24600, paid: 0, note: "Weekly dairy supply" },
    { id: "b7", vendorId: "v-pack", date: t - 21 * DAY, amount: 31800, paid: 31800, note: "Cups & boxes" },
    { id: "b8", vendorId: "v-pack", date: t - 6 * DAY, amount: 18900, paid: 0, note: "Eco cups 2000 pcs" },
    { id: "b9", vendorId: "v-bakery", date: t - 12 * DAY, amount: 22400, paid: 10000, note: "Premix 100 kg" },
    { id: "b10", vendorId: "v-fruits", date: t - 1 * DAY, amount: 6200, paid: 6200, note: "Strawberries & bananas" },
  ];
}

export function seedWastage(now: number): WastageEntry[] {
  const t = startOfDay(now);
  return [
    { id: "w1", date: now - 3 * 3600_000, ingredientId: "strawberry", qty: 0.4, reason: "Over-ripe / spoiled" },
    { id: "w2", date: t - 1 * DAY + 22 * 3600_000, ingredientId: "milk", qty: 2, reason: "Expired" },
    { id: "w3", date: t - 2 * DAY + 16 * 3600_000, ingredientId: "premix", qty: 0.6, reason: "Batter mistake" },
    { id: "w4", date: t - 3 * DAY + 20 * 3600_000, ingredientId: "whipcream", qty: 0.5, reason: "Left out of fridge" },
    { id: "w5", date: t - 5 * DAY + 18 * 3600_000, ingredientId: "icecream", qty: 0.8, reason: "Freezer issue" },
  ];
}

export function seedPurchaseOrders(now: number): PurchaseOrder[] {
  const t = startOfDay(now);
  return [
    { id: "PO-2041", vendorId: "v-fruits", date: t - 0 * DAY, lines: [{ ingredientId: "strawberry", qty: 5 }, { ingredientId: "banana", qty: 3 }], status: "ordered", total: 2180 },
    { id: "PO-2040", vendorId: "v-dairy", date: t - 1 * DAY, lines: [{ ingredientId: "whipcream", qty: 8 }, { ingredientId: "milk", qty: 40 }], status: "ordered", total: 5040 },
    { id: "PO-2039", vendorId: "v-coffee", date: t - 4 * DAY, lines: [{ ingredientId: "beans", qty: 20 }], status: "received", total: 28000 },
  ];
}

export function seedDayCloses(now: number): DayClose[] {
  const r = mulberry32(5);
  const t = startOfDay(now);
  return Array.from({ length: 7 }, (_, i) => {
    const expected = Math.round(9000 + r() * 7000);
    const diff = i === 2 ? -450 : i === 5 ? 120 : 0;
    return { id: `dc${i}`, date: t - (i + 1) * DAY + 25 * 3600_000, expected, counted: expected + diff, closedBy: i % 2 ? "Kavya Iyer" : "Rohit Sharma", note: diff < 0 ? "Short — change given wrongly" : diff > 0 ? "Extra — tip left in drawer" : "" };
  });
}

/* ----------------------------- Historical numbers --------------------------- */

const historyCache = new Map<string, DailyStat[]>();

/** Daily totals for one outlet for the last `days` days (index 0 = oldest, last = yesterday). */
export function outletHistory(outletId: string, now: number, days = 90): DailyStat[] {
  const key = `${outletId}-${startOfDay(now)}-${days}`;
  const hit = historyCache.get(key);
  if (hit) return hit;
  const outlet = OUTLETS.find((o) => o.id === outletId)!;
  const r = mulberry32(outletId.split("").reduce((s, c) => s + c.charCodeAt(0), 0) * 31);
  const out: DailyStat[] = [];
  const today = startOfDay(now);
  for (let d = days; d >= 1; d--) {
    const date = today - d * DAY;
    const dow = new Date(date).getDay();
    const weekend = dow === 0 ? 1.42 : dow === 6 ? 1.35 : dow === 5 ? 1.15 : 1;
    const trend = 1 + (days - d) * 0.0016;
    const sales = Math.round(55000 * outlet.factor * weekend * trend * (0.88 + r() * 0.24));
    const orders = Math.round(sales / (395 + r() * 50));
    const foodCost = Math.round(sales * (0.29 + r() * 0.04 + (d < 8 ? 0.02 : 0)));
    const fixedDaily = outlet.rent / 30 + 12000 * outlet.factor;
    const expenses = Math.round(fixedDaily + sales * (0.1 + r() * 0.04));
    const online = 0.3 + r() * 0.08;
    const dine = 0.52 - r() * 0.06;
    const zom = online * 0.55;
    const channel = { "dine-in": Math.round(sales * dine), takeaway: 0, zomato: Math.round(sales * zom), swiggy: Math.round(sales * (online - zom)) };
    channel.takeaway = sales - channel["dine-in"] - channel.zomato - channel.swiggy;
    const offline = sales - channel.zomato - channel.swiggy;
    const upi = Math.round(offline * (0.55 + r() * 0.08));
    const card = Math.round(offline * (0.22 + r() * 0.05));
    out.push({ date, sales, orders, foodCost, expenses, channel, payment: { upi, card, cash: offline - upi - card, online: channel.zomato + channel.swiggy } });
  }
  historyCache.set(key, out);
  return out;
}

/** Item-wise units sold in the last 30 days for an outlet (scaled from popularity). */
export function itemSales30(outletId: string | "all", now: number, menu: MenuItem[]) {
  const ids = outletId === "all" ? OUTLETS.map((o) => o.id) : [outletId];
  const totalSales = ids.reduce((s, id) => s + outletHistory(id, now, 30).reduce((a, d) => a + d.sales, 0), 0);
  const r = mulberry32(ids.length * 13 + 7);
  const weights = menu.map((mi) => mi.popularity * (0.8 + r() * 0.4));
  const avgPrice = menu.reduce((s, mi, i) => s + mi.price * weights[i], 0) / weights.reduce((a, b) => a + b, 0);
  const totalUnits = (totalSales / 1.05) / avgPrice;
  const wsum = weights.reduce((a, b) => a + b, 0);
  return menu.map((mi, i) => {
    const units = Math.round((totalUnits * weights[i]) / wsum);
    return { item: mi, units, revenue: units * mi.price };
  });
}
