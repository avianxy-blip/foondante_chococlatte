"use server";

import { revalidatePath } from "next/cache";
import { getRepository } from "@/lib/data";
import { requireAdmin } from "@/lib/auth";
import type { ActionResult, CreateOrderPayload, OrderStatus, OrderWithItems } from "@/lib/types";
import { isValidPhone, ORDER_STATUSES, todayISO } from "@/lib/utils";

interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  neededDate: string;
  neededTime: string;
  notes: string;
  items: { productId: string; quantity: number }[];
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan. Silakan coba lagi.";
}

export async function createOrderAction(
  input: CreateOrderInput,
): Promise<ActionResult<{ orderNumber: string; phone: string }>> {
  const name = input.customerName?.trim() ?? "";
  const phone = input.customerPhone?.trim() ?? "";
  const notes = input.notes?.trim() ?? "";

  if (name.length < 2 || name.length > 80) {
    return { ok: false, message: "Nama pelanggan harus terdiri dari 2–80 karakter." };
  }
  if (!isValidPhone(phone)) {
    return { ok: false, message: "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890." };
  }
  if (!input.neededDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.neededDate)) {
    return { ok: false, message: "Tanggal kebutuhan wajib dipilih." };
  }
  if (input.neededDate < todayISO()) {
    return { ok: false, message: "Tanggal kebutuhan tidak boleh di masa lalu." };
  }
  if (!input.neededTime || !/^\d{2}:\d{2}$/.test(input.neededTime)) {
    return { ok: false, message: "Waktu kebutuhan wajib dipilih." };
  }
  if (notes.length > 500) {
    return { ok: false, message: "Catatan maksimal 500 karakter." };
  }

  const lines = Array.isArray(input.items) ? input.items : [];
  if (lines.length === 0) {
    return { ok: false, message: "Keranjang masih kosong." };
  }
  if (lines.length > 10) {
    return { ok: false, message: "Terlalu banyak jenis produk dalam satu pesanan." };
  }
  const uniqueIds = new Set(lines.map((line) => line.productId));
  if (uniqueIds.size !== lines.length) {
    return { ok: false, message: "Ada produk duplikat dalam keranjang." };
  }
  for (const line of lines) {
    if (!line.productId || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
      return { ok: false, message: "Jumlah produk tidak valid." };
    }
  }

  try {
    const repo = await getRepository();
    const products = await repo.getProducts(false);
    const available = new Map(products.map((product) => [product.id, product]));
    const validated = lines.map((line) => {
      const product = available.get(line.productId);
      if (!product) throw new Error("Ada produk yang sudah tidak tersedia.");
      return { product_id: product.id, quantity: line.quantity };
    });

    const payload: CreateOrderPayload = {
      customer_name: name,
      customer_phone: phone,
      needed_date: input.neededDate,
      needed_time: input.neededTime,
      notes,
      items: validated,
    };

    const result = await repo.createOrder(payload);
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    return {
      ok: true,
      data: { orderNumber: result.orderNumber, phone },
      message: "Pesanan berhasil dibuat.",
    };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function lookupOrderAction(
  orderNumber: string,
  phone: string,
): Promise<ActionResult<OrderWithItems>> {
  const number = orderNumber?.trim().toUpperCase() ?? "";
  if (!number || !phone?.trim()) {
    return { ok: false, message: "Nomor pesanan dan nomor WhatsApp wajib diisi." };
  }
  if (!isValidPhone(phone)) {
    return { ok: false, message: "Nomor WhatsApp tidak valid." };
  }
  try {
    const repo = await getRepository();
    const order = await repo.getOrderForCustomer(number, phone);
    if (!order) {
      return {
        ok: false,
        message: "Pesanan tidak ditemukan. Periksa kembali nomor pesanan dan nomor WhatsApp.",
      };
    }
    return { ok: true, data: order };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function updateOrderStatusAction(
  orderId: string,
  status: OrderStatus,
): Promise<ActionResult> {
  await requireAdmin();
  if (!ORDER_STATUSES.includes(status)) {
    return { ok: false, message: "Status pesanan tidak valid." };
  }
  try {
    const repo = await getRepository();
    await repo.updateOrderStatus(orderId, status);
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true, message: "Status pesanan diperbarui." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function deleteOrderAction(orderId: string): Promise<ActionResult> {
  await requireAdmin();
  try {
    const repo = await getRepository();
    await repo.deleteOrder(orderId);
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    return { ok: true, message: "Pesanan dihapus." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}
