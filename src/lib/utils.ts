import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { OrderStatus, Product } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatIDR(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatProductPrice(
  product: Pick<Product, "price" | "price_unit">,
): string {
  const unit = product.price_unit?.trim();
  return unit ? `${formatIDR(product.price)} / ${unit}` : formatIDR(product.price);
}

export function formatDate(value: string): string {
  if (!value) return "-";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = dateOnly ? new Date(`${value}T00:00:00Z`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: dateOnly ? "UTC" : "Asia/Jakarta",
  }).format(date);
}

export function formatDateTime(value: string): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export function formatTime(value: string): string {
  if (!value) return "-";
  return value.slice(0, 5).replace(":", ".");
}

export function todayISO(): string {
  // Tanggal bisnis mengikuti WIB, bukan timezone server (produksi biasanya UTC).
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function normalizePhone(input: string): string {
  let digits = (input || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  return digits;
}

export function isValidPhone(input: string): boolean {
  return /^62\d{8,13}$/.test(normalizePhone(input));
}

export function formatPhoneDisplay(input: string): string {
  const digits = normalizePhone(input);
  if (!digits) return "-";
  const local = digits.startsWith("62") ? digits.slice(2) : digits;
  return `+62 ${local.replace(/(\d{3})(\d{4})(\d+)/, "$1-$2-$3")}`;
}

export function whatsappLink(phone: string, message?: string): string {
  const digits = normalizePhone(phone);
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

export const ORDER_STATUSES: OrderStatus[] = [
  "received",
  "processing",
  "ready",
  "completed",
];

export const STATUS_META: Record<
  OrderStatus,
  { label: string; short: string; className: string; dot: string; description: string }
> = {
  received: {
    label: "Pesanan Diterima",
    short: "Diterima",
    className: "bg-amber-50 text-amber-800 ring-amber-200",
    dot: "bg-amber-500",
    description: "Pesanan sudah masuk dan menunggu konfirmasi dapur.",
  },
  processing: {
    label: "Sedang Diproses",
    short: "Diproses",
    className: "bg-sky-50 text-sky-800 ring-sky-200",
    dot: "bg-sky-500",
    description: "Brownies sedang dibuat dengan bahan pilihan.",
  },
  ready: {
    label: "Siap Diambil",
    short: "Siap",
    className: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    dot: "bg-emerald-500",
    description: "Pesanan siap diambil atau menunggu pengiriman lokal.",
  },
  completed: {
    label: "Pesanan Selesai",
    short: "Selesai",
    className: "bg-stone-100 text-stone-700 ring-stone-200",
    dot: "bg-stone-500",
    description: "Pesanan telah diterima pelanggan. Terima kasih!",
  },
};

export function isLowStock(quantity: number, threshold: number): boolean {
  return quantity <= threshold;
}

export function orderNumberDemo(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  const y = part("year");
  const m = part("month");
  const d = part("day");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `FND-${y}${m}${d}-${suffix}`;
}

export const PRODUCT_PLACEHOLDER = "/images/signature.jpg";

export function safeImageUrl(url: string | undefined | null): string {
  if (!url) return PRODUCT_PLACEHOLDER;
  return url;
}
