"use server";

import { revalidatePath } from "next/cache";
import { getRepository } from "@/lib/data";
import { requireAdmin } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";
import { isValidPhone, normalizePhone } from "@/lib/utils";

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan. Silakan coba lagi.";
}

export async function saveSettingsAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  try {
    const storeName = String(formData.get("store_name") ?? "").trim();
    const whatsapp = String(formData.get("whatsapp") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim();
    const hours = String(formData.get("opening_hours") ?? "").trim();
    const threshold = Number(String(formData.get("low_stock_threshold") ?? ""));

    if (storeName.length < 3 || storeName.length > 80) {
      throw new Error("Nama toko harus terdiri dari 3–80 karakter.");
    }
    if (!isValidPhone(whatsapp)) {
      throw new Error("Nomor WhatsApp tidak valid.");
    }
    if (address.length > 200) throw new Error("Alamat maksimal 200 karakter.");
    if (hours.length > 120) throw new Error("Jam operasional maksimal 120 karakter.");
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1_000_000) {
      throw new Error("Batas stok menipis tidak valid.");
    }

    const repo = await getRepository();
    await repo.updateSettings({
      store_name: storeName,
      whatsapp: normalizePhone(whatsapp),
      address,
      opening_hours: hours,
      low_stock_threshold: Math.round(threshold),
    });
    revalidatePath("/", "layout");
    return { ok: true, message: "Pengaturan berhasil disimpan." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}
