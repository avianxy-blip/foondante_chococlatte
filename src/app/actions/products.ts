"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getRepository } from "@/lib/data";
import { requireAdmin } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/mode";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionResult, ProductInput } from "@/lib/types";
import { slugify } from "@/lib/utils";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 3 * 1024 * 1024;

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan. Silakan coba lagi.";
}

async function uploadImage(file: File, name: string): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Format gambar harus JPG, PNG, atau WEBP.");
  }
  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Ukuran gambar maksimal 3 MB.");
  }

  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";

  if (!isSupabaseConfigured) {
    const buffer = Buffer.from(await file.arrayBuffer());
    return `data:${file.type};base64,${buffer.toString("base64")}`;
  }

  const supabase = await createSupabaseServerClient();
  const path = `products/${Date.now()}-${slugify(name)}-${randomUUID().slice(0, 6)}.${extension}`;
  const { error } = await supabase.storage.from("product-images").upload(path, file, {
    cacheControl: "31536000",
    upsert: false,
    contentType: file.type,
  });
  if (error) throw new Error(`Gagal mengunggah foto: ${error.message}`);
  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}

function parseProduct(formData: FormData): { input: ProductInput; id: string; file: File | null } {
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const variant = String(formData.get("variant") ?? "").trim();
  const price = Number(String(formData.get("price") ?? "").replace(/[^\d]/g, ""));
  const priceUnit = String(formData.get("price_unit") ?? "").trim();
  const imageUrl = String(formData.get("image_url") ?? "").trim();
  const isAvailable = String(formData.get("is_available") ?? "true") === "true";
  const isBestSeller = String(formData.get("is_best_seller") ?? "false") === "true";
  const freeTopping = String(formData.get("free_topping") ?? "false") === "true";
  const rawFile = formData.get("image");
  const file = rawFile instanceof File && rawFile.size > 0 ? rawFile : null;

  if (name.length < 2 || name.length > 80) {
    throw new Error("Nama produk harus terdiri dari 2–80 karakter.");
  }
  if (description.length < 10 || description.length > 800) {
    throw new Error("Deskripsi produk harus terdiri dari 10–800 karakter.");
  }
  if (category.length < 2 || category.length > 40) {
    throw new Error("Kategori produk harus terdiri dari 2–40 karakter.");
  }
  if (variant.length > 60) {
    throw new Error("Nama varian maksimal 60 karakter.");
  }
  if (priceUnit.length < 1 || priceUnit.length > 20) {
    throw new Error("Satuan harga harus terdiri dari 1–20 karakter.");
  }
  if (!Number.isFinite(price) || price < 1000 || price > 50_000_000) {
    throw new Error("Harga produk harus antara Rp 1.000 dan Rp 50.000.000.");
  }
  if (imageUrl.length > 2000) {
    throw new Error("URL gambar terlalu panjang.");
  }

  return {
    id,
    file,
    input: {
      name,
      description,
      category,
      variant,
      price,
      price_unit: priceUnit,
      image_url: imageUrl,
      is_available: isAvailable,
      is_best_seller: isBestSeller,
      free_topping: freeTopping,
    },
  };
}

async function uniqueSlug(name: string, excludeId?: string): Promise<string> {
  const repo = await getRepository();
  const products = await repo.getProducts(true);
  const base = slugify(name) || "produk";
  let slug = base;
  let counter = 2;
  while (products.some((product) => product.slug === slug && product.id !== excludeId)) {
    slug = `${base}-${counter}`;
    counter += 1;
  }
  return slug;
}

export async function saveProductAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  try {
    const { input, id, file } = parseProduct(formData);
    const repo = await getRepository();

    let existing = null;
    if (id) {
      existing = await repo.getProductById(id);
      if (!existing) return { ok: false, message: "Produk tidak ditemukan." };
    }

    if (file) {
      input.image_url = await uploadImage(file, input.name);
    }
    if (!input.image_url) {
      input.image_url = existing?.image_url || "/images/signature.jpg";
    }
    input.slug = existing?.slug ?? (await uniqueSlug(input.name));

    if (id) {
      await repo.updateProduct(id, input);
    } else {
      await repo.createProduct(input);
    }

    revalidatePath("/");
    revalidatePath("/menu");
    revalidatePath(`/menu/${input.slug}`);
    revalidatePath("/admin/products");
    revalidatePath("/admin");
    return { ok: true, message: id ? "Produk diperbarui." : "Produk ditambahkan." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function toggleProductAction(
  id: string,
  available: boolean,
): Promise<ActionResult> {
  await requireAdmin();
  try {
    const repo = await getRepository();
    await repo.setProductAvailability(id, available);
    revalidatePath("/");
    revalidatePath("/menu");
    revalidatePath("/admin/products");
    return {
      ok: true,
      message: available ? "Produk ditandai tersedia." : "Produk ditandai tidak tersedia.",
    };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  try {
    const repo = await getRepository();
    await repo.deleteProduct(id);
    revalidatePath("/");
    revalidatePath("/menu");
    revalidatePath("/admin/products");
    return { ok: true, message: "Produk dihapus." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}
