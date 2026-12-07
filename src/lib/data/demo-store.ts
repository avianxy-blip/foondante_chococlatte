import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import type {
  CreateOrderPayload,
  InventoryInput,
  InventoryItem,
  Order,
  OrderItem,
  OrderStatus,
  OrderWithItems,
  Product,
  ProductInput,
  SettingsInput,
  StoreSettings,
} from "../types";

import { normalizePhone, orderNumberDemo, slugify, todayISO } from "../utils";

interface DemoAdmin {
  email: string;
  full_name: string;
  salt: string;
  password_hash: string;
}

interface DemoDb {
  products: Product[];
  orders: OrderWithItems[];
  inventory: InventoryItem[];
  settings: StoreSettings;
  admin: DemoAdmin;
}

const PRIMARY_DB_DIR = path.join(process.cwd(), ".data");
// Hosting serverless (Vercel/Lambda) hanya mengizinkan penulisan di os.tmpdir().
// Fallback ini menjaga Mode Demo tetap tampil saat filesystem project read-only.
const FALLBACK_DB_DIR = path.join(os.tmpdir(), "fondante-demo-data");

let DB_DIR = PRIMARY_DB_DIR;
let DB_PATH = path.join(DB_DIR, "db.json");

function isReadOnlyFsError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  // Vercel mengembalikan ENOENT (bukan EROFS) saat membuat folder di /var/task.
  return code === "EROFS" || code === "EACCES" || code === "EPERM" || code === "ENOENT";
}

let queue: Promise<unknown> = Promise.resolve();

function isoDaysAgo(days: number, hours = 0): string {
  return new Date(Date.now() - days * 86_400_000 - hours * 3_600_000).toISOString();
}

function dateAfter(days: number): string {
  const base = new Date(`${todayISO()}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function seedOrderNumber(suffix: string): string {
  return `FND-${todayISO().slice(2).replace(/-/g, "")}-${suffix}`;
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("hex");
}

function buildSeed(): DemoDb {
  const now = new Date().toISOString();
  const salt = randomUUID().replace(/-/g, "");
  const password = process.env.DEMO_ADMIN_PASSWORD?.trim() || "fondante123";

  const foncup: Product = {
    id: randomUUID(),
    name: "FONCUP",
    slug: "foncup",
    description:
      "Dessert cokelat dalam cup dengan tekstur lembut dan rasa cokelat yang nikmat.",
    category: "Foncup",
    variant: "500 ml",
    price: 20000,
    price_unit: "cup",
    image_url: "/images/foncup.jpg",
    is_available: true,
    is_best_seller: false,
    free_topping: false,
    created_at: isoDaysAgo(30),
    updated_at: now,
  };
  const signature: Product = {
    id: randomUUID(),
    name: "SIGNATURE",
    slug: "signature",
    description:
      "Produk signature Fondanté Chocolate dengan tampilan premium dan topping pilihan pelanggan.",
    category: "Signature",
    variant: "Free Topping",
    price: 70000,
    price_unit: "box",
    image_url: "/images/signature.jpg",
    is_available: true,
    is_best_seller: false,
    free_topping: true,
    created_at: isoDaysAgo(29),
    updated_at: now,
  };
  const minibite: Product = {
    id: randomUUID(),
    name: "MINIBITE",
    slug: "minibite",
    description:
      "Camilan cokelat mini dengan ukuran praktis dan cocok untuk teman santai.",
    category: "Minibite",
    variant: "Mini bite",
    price: 5000,
    price_unit: "pcs",
    image_url: "/images/minibite.jpg",
    is_available: true,
    is_best_seller: true,
    free_topping: false,
    created_at: isoDaysAgo(28),
    updated_at: now,
  };

  const makeOrder = (
    orderNumber: string,
    name: string,
    phone: string,
    daysAgo: number,
    status: OrderStatus,
    lines: { product: Product; quantity: number }[],
    needed: number,
    time: string,
  ): OrderWithItems => {
    const orderId = randomUUID();
    const items: OrderItem[] = lines.map((line) => ({
      id: randomUUID(),
      order_id: orderId,
      product_id: line.product.id,
      product_name: line.product.name,
      unit_price: line.product.price,
      quantity: line.quantity,
      subtotal: line.product.price * line.quantity,
    }));
    const total = items.reduce((sum, item) => sum + item.subtotal, 0);
    const createdAt = isoDaysAgo(daysAgo, 3);
    return {
      id: orderId,
      order_number: orderNumber,
      customer_name: name,
      customer_phone: phone,
      needed_date: dateAfter(needed),
      needed_time: time,
      notes: "",
      total,
      status,
      created_at: createdAt,
      updated_at: createdAt,
      items,
    };
  };

  const orders: OrderWithItems[] = [
    makeOrder(
      seedOrderNumber("K7M2"),
      "Nadia Putri",
      "6281234567891",
      0,
      "received",
      [
        { product: foncup, quantity: 1 },
        { product: minibite, quantity: 6 },
      ],
      2,
      "10:00",
    ),
    makeOrder(
      seedOrderNumber("Q4WP"),
      "Raka Pratama",
      "6285712345678",
      1,
      "processing",
      [{ product: signature, quantity: 1 }],
      1,
      "14:30",
    ),
    makeOrder(
      seedOrderNumber("ZR8T"),
      "Sinta Maharani",
      "6281398765432",
      2,
      "ready",
      [{ product: foncup, quantity: 2 }],
      0,
      "16:00",
    ),
    makeOrder(
      seedOrderNumber("HN3C"),
      "Dimas Aditya",
      "6287811122233",
      4,
      "completed",
      [{ product: minibite, quantity: 12 }],
      -1,
      "11:00",
    ),
  ];

  return {
    products: [foncup, signature, minibite],
    orders,
    inventory: [
      {
        id: randomUUID(),
        name: "Dark Chocolate Couverture",
        quantity: 2500,
        unit: "gram",
        low_stock_threshold: 1000,
        created_at: isoDaysAgo(30),
        updated_at: now,
      },
      {
        id: randomUUID(),
        name: "Unsalted Butter",
        quantity: 1800,
        unit: "gram",
        low_stock_threshold: 800,
        created_at: isoDaysAgo(30),
        updated_at: now,
      },
      {
        id: randomUUID(),
        name: "Almond Slice",
        quantity: 350,
        unit: "gram",
        low_stock_threshold: 500,
        created_at: isoDaysAgo(30),
        updated_at: now,
      },
      {
        id: randomUUID(),
        name: "Chocolate Chip",
        quantity: 900,
        unit: "gram",
        low_stock_threshold: 500,
        created_at: isoDaysAgo(30),
        updated_at: now,
      },
      {
        id: randomUUID(),
        name: "Telur Ayam",
        quantity: 24,
        unit: "butir",
        low_stock_threshold: 12,
        created_at: isoDaysAgo(30),
        updated_at: now,
      },
      {
        id: randomUUID(),
        name: "Gula Kastor",
        quantity: 4000,
        unit: "gram",
        low_stock_threshold: 1000,
        created_at: isoDaysAgo(30),
        updated_at: now,
      },
    ],
    settings: {
      store_name: "FONDANTÉ CHOCOLATE",
      whatsapp: "6281234567890",
      address: "Jl. Kaliurang KM 5, Sleman, Yogyakarta",
      opening_hours: "Senin – Sabtu, 08.00 – 20.00 WIB",
      low_stock_threshold: 500,
      updated_at: now,
    },
    admin: {
      email: (process.env.DEMO_ADMIN_EMAIL?.trim() || "admin@fondante.id").toLowerCase(),
      full_name: "Gungraka Admin",
      salt,
      password_hash: hashPassword(password, salt),
    },
  };
}

function normalizeDb(db: DemoDb): DemoDb {
  // Kompatibilitas untuk data demo lama yang belum memiliki field katalog baru.
  db.products = db.products.map((product) => ({
    ...product,
    category: product.category || "Signature",
    variant: product.variant || "",
    price_unit: product.price_unit || "box",
    is_best_seller: Boolean(product.is_best_seller),
    free_topping: Boolean(product.free_topping),
  }));
  return db;
}

async function writeDb(db: DemoDb) {
  await fs.mkdir(DB_DIR, { recursive: true });
  // Tulis ke file sementara lalu rename agar pembaca tidak pernah melihat
  // JSON setengah jadi saat ada request bersamaan.
  const tempPath = `${DB_PATH}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(tempPath, JSON.stringify(db, null, 2), "utf8");
    await fs.rename(tempPath, DB_PATH);
  } catch (error) {
    await fs.unlink(tempPath).catch(() => undefined);
    throw error;
  }
}

async function persist(db: DemoDb) {
  try {
    await writeDb(db);
  } catch (error) {
    if (DB_DIR !== FALLBACK_DB_DIR && isReadOnlyFsError(error)) {
      DB_DIR = FALLBACK_DB_DIR;
      DB_PATH = path.join(DB_DIR, "db.json");
      console.warn(
        "Mode Demo: folder .data tidak bisa ditulis (filesystem read-only). " +
          "Data sementara disimpan di " + FALLBACK_DB_DIR + ". Gunakan Supabase untuk data permanen.",
      );
      await writeDb(db);
      return;
    }
    throw error;
  }
}

async function load(): Promise<DemoDb> {
  // Selalu baca dari file: Server Actions dan halaman dapat berjalan pada
  // bundle terpisah di dev, sehingga cache di level module bisa basi.
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    return normalizeDb(JSON.parse(raw) as DemoDb);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw new Error(
        "Data demo tidak dapat dibaca. Periksa file .data/db.json atau hapus file tersebut untuk membuat data baru.",
      );
    }
    const seed = buildSeed();
    await persist(seed);
    return seed;
  }
}

export async function readDemoDb(): Promise<DemoDb> {
  return load();
}

async function mutate<T>(fn: (db: DemoDb) => T | Promise<T>): Promise<T> {
  const task = queue.then(async () => {
    const db = await load();
    const result = await fn(db);
    await persist(db);
    return result;
  });
  queue = task.catch(() => undefined);
  return task;
}

function uniqueSlug(db: DemoDb, name: string, excludeId?: string): string {
  const base = slugify(name) || "produk";
  let slug = base;
  let counter = 2;
  while (db.products.some((product) => product.slug === slug && product.id !== excludeId)) {
    slug = `${base}-${counter}`;
    counter += 1;
  }
  return slug;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export const demoRepository = {
  mode: "demo" as const,

  async getProducts(includeUnavailable = false): Promise<Product[]> {
    const db = await load();
    return clone(
      db.products.filter((product) => includeUnavailable || product.is_available),
    ).sort((a, b) => a.created_at.localeCompare(b.created_at));
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    const db = await load();
    return clone(db.products.find((product) => product.slug === slug) ?? null);
  },

  async getProductById(id: string): Promise<Product | null> {
    const db = await load();
    return clone(db.products.find((product) => product.id === id) ?? null);
  },

  async createProduct(input: ProductInput): Promise<Product> {
    return mutate((db) => {
      const now = new Date().toISOString();
      const product: Product = {
        id: randomUUID(),
        name: input.name,
        slug: uniqueSlug(db, input.name),
        description: input.description,
        category: input.category,
        variant: input.variant,
        price: input.price,
        price_unit: input.price_unit,
        image_url: input.image_url,
        is_available: input.is_available,
        is_best_seller: input.is_best_seller,
        free_topping: input.free_topping,
        created_at: now,
        updated_at: now,
      };
      db.products.push(product);
      return clone(product);
    });
  },

  async updateProduct(id: string, input: ProductInput): Promise<Product> {
    return mutate((db) => {
      const product = db.products.find((item) => item.id === id);
      if (!product) throw new Error("Produk tidak ditemukan.");
      product.name = input.name;
      product.slug = uniqueSlug(db, input.slug || input.name, id);
      product.description = input.description;
      product.category = input.category;
      product.variant = input.variant;
      product.price = input.price;
      product.price_unit = input.price_unit;
      product.image_url = input.image_url;
      product.is_available = input.is_available;
      product.is_best_seller = input.is_best_seller;
      product.free_topping = input.free_topping;
      product.updated_at = new Date().toISOString();
      return clone(product);
    });
  },

  async setProductAvailability(id: string, available: boolean): Promise<void> {
    await mutate((db) => {
      const product = db.products.find((item) => item.id === id);
      if (!product) throw new Error("Produk tidak ditemukan.");
      product.is_available = available;
      product.updated_at = new Date().toISOString();
    });
  },

  async deleteProduct(id: string): Promise<void> {
    await mutate((db) => {
      db.products = db.products.filter((item) => item.id !== id);
      db.orders.forEach((order) => {
        order.items.forEach((item) => {
          if (item.product_id === id) item.product_id = null;
        });
      });
    });
  },

  async createOrder(payload: CreateOrderPayload): Promise<{ id: string; orderNumber: string }> {
    return mutate((db) => {
      if (!payload.items.length) throw new Error("Keranjang masih kosong.");
      const orderId = randomUUID();
      const now = new Date().toISOString();
      const items: OrderItem[] = [];

      for (const line of payload.items) {
        const product = db.products.find((item) => item.id === line.product_id);
        if (!product) throw new Error("Ada produk yang tidak ditemukan.");
        if (!product.is_available) {
          throw new Error(`${product.name} sedang tidak tersedia.`);
        }
        if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
          throw new Error("Jumlah produk tidak valid.");
        }
        items.push({
          id: randomUUID(),
          order_id: orderId,
          product_id: product.id,
          product_name: product.name,
          unit_price: product.price,
          quantity: line.quantity,
          subtotal: product.price * line.quantity,
        });
      }

      let orderNumber = orderNumberDemo();
      while (db.orders.some((order) => order.order_number === orderNumber)) {
        orderNumber = orderNumberDemo();
      }

      const total = items.reduce((sum, item) => sum + item.subtotal, 0);
      const order: OrderWithItems = {
        id: orderId,
        order_number: orderNumber,
        customer_name: payload.customer_name,
        customer_phone: normalizePhone(payload.customer_phone),
        needed_date: payload.needed_date,
        needed_time: payload.needed_time,
        notes: payload.notes,
        total,
        status: "received",
        created_at: now,
        updated_at: now,
        items,
      };
      db.orders.unshift(order);
      return { id: order.id, orderNumber: order.order_number };
    });
  },

  async getOrderForCustomer(orderNumber: string, phone: string): Promise<OrderWithItems | null> {
    const db = await load();
    const normalized = normalizePhone(phone);
    const order = db.orders.find(
      (item) =>
        item.order_number.toUpperCase() === orderNumber.trim().toUpperCase() &&
        normalizePhone(item.customer_phone) === normalized,
    );
    return order ? clone(order) : null;
  },

  async getOrders(): Promise<OrderWithItems[]> {
    const db = await load();
    return clone(db.orders).sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async getOrderById(id: string): Promise<OrderWithItems | null> {
    const db = await load();
    return clone(db.orders.find((order) => order.id === id) ?? null);
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
    await mutate((db) => {
      const order = db.orders.find((item) => item.id === id);
      if (!order) throw new Error("Pesanan tidak ditemukan.");
      order.status = status;
      order.updated_at = new Date().toISOString();
    });
  },

  async deleteOrder(id: string): Promise<void> {
    await mutate((db) => {
      db.orders = db.orders.filter((order) => order.id !== id);
    });
  },

  async getInventory(): Promise<InventoryItem[]> {
    const db = await load();
    return clone(db.inventory).sort((a, b) => a.name.localeCompare(b.name));
  },

  async createInventory(input: InventoryInput): Promise<InventoryItem> {
    return mutate((db) => {
      if (db.inventory.some((item) => item.name.toLowerCase() === input.name.toLowerCase())) {
        throw new Error("Bahan baku dengan nama tersebut sudah ada.");
      }
      const now = new Date().toISOString();
      const item: InventoryItem = {
        id: randomUUID(),
        ...input,
        created_at: now,
        updated_at: now,
      };
      db.inventory.push(item);
      return clone(item);
    });
  },

  async updateInventory(id: string, input: InventoryInput): Promise<InventoryItem> {
    return mutate((db) => {
      const item = db.inventory.find((row) => row.id === id);
      if (!item) throw new Error("Bahan baku tidak ditemukan.");
      if (
        db.inventory.some(
          (row) => row.id !== id && row.name.toLowerCase() === input.name.toLowerCase(),
        )
      ) {
        throw new Error("Bahan baku dengan nama tersebut sudah ada.");
      }
      Object.assign(item, input, { updated_at: new Date().toISOString() });
      return clone(item);
    });
  },

  async deleteInventory(id: string): Promise<void> {
    await mutate((db) => {
      db.inventory = db.inventory.filter((item) => item.id !== id);
    });
  },

  async getSettings(): Promise<StoreSettings> {
    const db = await load();
    return clone(db.settings);
  },

  async updateSettings(input: SettingsInput): Promise<StoreSettings> {
    return mutate((db) => {
      db.settings = { ...db.settings, ...input, updated_at: new Date().toISOString() };
      return clone(db.settings);
    });
  },
};

export async function verifyDemoAdmin(email: string, password: string) {
  const db = await load();
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail !== db.admin.email) return null;
  const hash = hashPassword(password, db.admin.salt);
  const expected = Buffer.from(db.admin.password_hash, "hex");
  const provided = Buffer.from(hash, "hex");
  if (expected.length !== provided.length) return null;
  if (!timingSafeEqual(expected, provided)) return null;
  return { email: db.admin.email, full_name: db.admin.full_name };
}

export async function getDemoAdminProfile() {
  const db = await load();
  return { email: db.admin.email, full_name: db.admin.full_name };
}

export type { DemoDb };
export type DemoRepository = typeof demoRepository;
export type { Order };
export const DEMO_TODAY = todayISO;
