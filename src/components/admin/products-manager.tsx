"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Check,
  ExternalLink,
  ImagePlus,
  Loader2,
  Package,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteProductAction,
  saveProductAction,
  toggleProductAction,
} from "@/app/actions/products";
import type { Product } from "@/lib/types";
import { cn, formatIDR } from "@/lib/utils";
import { PageHeader } from "./page-header";
import { ConfirmDialog } from "./confirm-dialog";

export function ProductsManager({ products }: { products: Product[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const stats = useMemo(
    () => ({
      total: products.length,
      available: products.filter((product) => product.is_available).length,
      unavailable: products.filter((product) => !product.is_available).length,
    }),
    [products],
  );

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setFormOpen(true);
  }

  async function toggle(product: Product) {
    if (togglingId) return;
    setTogglingId(product.id);
    setFeedback(null);
    const result = await toggleProductAction(product.id, !product.is_available);
    setFeedback({
      kind: result.ok ? "success" : "error",
      text: result.message ?? "Terjadi kesalahan.",
    });
    if (result.ok) router.refresh();
    setTogglingId(null);
  }

  async function remove() {
    if (!deleteTarget) return;
    const result = await deleteProductAction(deleteTarget.id);
    if (!result.ok) {
      setFeedback({ kind: "error", text: result.message });
      return;
    }
    setFeedback({ kind: "success", text: `Produk ${deleteTarget.name} dihapus.` });
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <>
      <PageHeader
        eyebrow="Products Management"
        title="Produk"
        description="Kelola katalog dessert: kategori, varian, foto, harga, label Best Seller, Free Topping, dan ketersediaan. Perubahan langsung tampil di website customer."
        action={
          <button type="button" onClick={openCreate} className="btn-primary btn-sm">
            <Plus className="h-3.5 w-3.5" /> Tambah Produk
          </button>
        }
      />

      {feedback && (
        <div
          role="status"
          className={cn(
            "mb-5 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs",
            feedback.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700",
          )}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Tutup">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="mb-6 grid grid-cols-3 gap-3">
        {[
          { label: "Total produk", value: stats.total, tone: "text-cocoa-950" },
          { label: "Tersedia", value: stats.available, tone: "text-emerald-700" },
          { label: "Tidak tersedia", value: stats.unavailable, tone: "text-amber-700" },
        ].map((item) => (
          <div key={item.label} className="admin-card !p-4 sm:!p-5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-cocoa-400 sm:text-[10px]">
              {item.label}
            </p>
            <p className={cn("mt-1.5 font-display text-3xl", item.tone)}>{item.value}</p>
          </div>
        ))}
      </div>

      {products.length === 0 ? (
        <div className="card px-6 py-16 text-center">
          <Package className="mx-auto h-9 w-9 text-cocoa-300" />
          <h2 className="mt-4 font-display text-3xl text-cocoa-900">Belum ada produk</h2>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-cocoa-500">
            Tambahkan produk pertama agar pelanggan dapat melihat menu dan melakukan pemesanan.
          </p>
          <button type="button" onClick={openCreate} className="btn-primary mt-6">
            <Plus className="h-4 w-4" /> Tambah Produk
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <article
              key={product.id}
              className="group overflow-hidden rounded-3xl border border-cocoa-100 bg-white shadow-card transition hover:shadow-soft"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-cream-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={product.image_url}
                  alt={product.name}
                  className={cn(
                    "h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]",
                    !product.is_available && "grayscale",
                  )}
                />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-cocoa-950/50 to-transparent" />
                <button
                  type="button"
                  role="switch"
                  aria-checked={product.is_available}
                  aria-label={`Ketersediaan ${product.name}`}
                  onClick={() => toggle(product)}
                  disabled={togglingId === product.id}
                  className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-cream-50/95 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-cocoa-700 shadow-sm backdrop-blur transition hover:bg-white"
                >
                  {togglingId === product.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        product.is_available ? "bg-emerald-500" : "bg-amber-500",
                      )}
                    />
                  )}
                  {product.is_available ? "Tersedia" : "Tidak tersedia"}
                </button>
                <Link
                  href={`/menu/${product.slug}`}
                  target="_blank"
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-cream-50/95 text-cocoa-700 shadow-sm backdrop-blur transition hover:bg-white"
                  aria-label={`Lihat ${product.name} di website`}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-caramel-600">
                      {product.category}
                    </p>
                    <h2 className="mt-0.5 truncate font-display text-2xl leading-tight text-cocoa-900">
                      {product.name}
                    </h2>
                    <p className="mt-0.5 truncate text-[9px] uppercase tracking-[0.12em] text-cocoa-300">
                      {product.variant || `/${product.slug}`}
                    </p>
                  </div>
                  <p className="shrink-0 rounded-full bg-cream-100 px-2.5 py-1 text-[10px] font-bold text-cocoa-800">
                    {formatIDR(product.price)} / {product.price_unit}
                  </p>
                </div>
                <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-[11px] leading-relaxed text-cocoa-500">
                  {product.description}
                </p>
                {(product.is_best_seller || product.free_topping) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {product.is_best_seller && (
                      <span className="rounded-full bg-caramel-500/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-caramel-700">
                        Best Seller
                      </span>
                    )}
                    {product.free_topping && (
                      <span className="rounded-full bg-sage-500/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-sage-700">
                        Free Topping
                      </span>
                    )}
                  </div>
                )}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(product)}
                    className="btn-secondary btn-sm flex-1 !px-3 !py-2"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(product)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-cocoa-200 text-cocoa-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    aria-label={`Hapus ${product.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {formOpen && (
        <ProductFormModal
          product={editing}
          onClose={() => setFormOpen(false)}
          onSaved={(message) => {
            setFormOpen(false);
            setFeedback({ kind: "success", text: message });
            router.refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus produk?"
        description={
          deleteTarget
            ? `${deleteTarget.name} akan dihapus dari katalog dan tidak bisa dipesan lagi. Riwayat pesanan lama tetap menyimpan nama produk.`
            : ""
        }
        confirmLabel="Hapus Produk"
        onClose={() => setDeleteTarget(null)}
        onConfirm={remove}
      />
    </>
  );
}

function ToggleCard({
  label,
  description,
  checked,
  onChange,
  activeClass,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
  activeClass: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-cocoa-100 bg-cream-50 px-4 py-3.5">
      <div>
        <p className="text-xs font-semibold text-cocoa-800">{label}</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-cocoa-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onChange}
        className={cn(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition",
          checked ? activeClass : "bg-cocoa-200",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-all",
            checked ? "left-[22px]" : "left-0.5",
          )}
        >
          {checked && <Check className="h-3 w-3 text-cocoa-700" />}
        </span>
      </button>
    </label>
  );
}

function ProductFormModal({
  product,
  onClose,
  onSaved,
}: {
  product: Product | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState({
    name: product?.name ?? "",
    description: product?.description ?? "",
    category: product?.category ?? "Signature",
    variant: product?.variant ?? "",
    price: product ? String(product.price) : "",
    priceUnit: product?.price_unit ?? "box",
    imageUrl: product?.image_url ?? "",
    available: product?.is_available ?? true,
    bestSeller: product?.is_best_seller ?? false,
    freeTopping: product?.free_topping ?? false,
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(product?.image_url ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function update(field: keyof typeof form, value: string | boolean) {
    setForm((current) => ({ ...current, [field]: value }));
    if (error) setError("");
  }

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    if (!picked) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(picked.type)) {
      setError("Format gambar harus JPG, PNG, atau WEBP.");
      return;
    }
    if (picked.size > 3 * 1024 * 1024) {
      setError("Ukuran gambar maksimal 3 MB.");
      return;
    }
    setFile(picked);
    setError("");
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result ?? ""));
    reader.readAsDataURL(picked);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const priceValue = Number(form.price);
    if (form.name.trim().length < 2) {
      setError("Nama produk minimal 2 karakter.");
      return;
    }
    if (form.description.trim().length < 10) {
      setError("Deskripsi produk minimal 10 karakter.");
      return;
    }
    if (form.category.trim().length < 2) {
      setError("Kategori produk minimal 2 karakter.");
      return;
    }
    if (!form.priceUnit.trim()) {
      setError("Satuan harga wajib diisi. Contoh: cup, box, atau pcs.");
      return;
    }
    if (!Number.isFinite(priceValue) || priceValue < 1000) {
      setError("Harga minimal Rp 1.000.");
      return;
    }

    setSaving(true);
    setError("");
    const data = new FormData();
    data.set("id", product?.id ?? "");
    data.set("name", form.name.trim());
    data.set("description", form.description.trim());
    data.set("category", form.category.trim());
    data.set("variant", form.variant.trim());
    data.set("price", String(Math.round(priceValue)));
    data.set("price_unit", form.priceUnit.trim());
    data.set("image_url", file ? product?.image_url ?? "" : form.imageUrl.trim());
    data.set("is_available", String(form.available));
    data.set("is_best_seller", String(form.bestSeller));
    data.set("free_topping", String(form.freeTopping));
    if (file) data.set("image", file);

    const result = await saveProductAction(data);
    if (!result.ok) {
      setError(result.message);
      setSaving(false);
      return;
    }
    onSaved(result.message ?? "Produk disimpan.");
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <div className="fixed inset-0 bg-cocoa-950/45 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        className="relative my-4 w-full max-w-2xl overflow-hidden rounded-3xl border border-cocoa-100 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-cocoa-100 px-5 py-4 sm:px-6">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-caramel-600">
              {product ? "Edit Produk" : "Produk Baru"}
            </p>
            <h2 id="product-modal-title" className="mt-0.5 font-display text-2xl text-cocoa-950">
              {product ? product.name : "Tambah Produk"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-cocoa-400 transition hover:bg-cream-100"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[calc(100vh-12rem)] overflow-y-auto">
          <div className="space-y-5 px-5 py-5 sm:px-6">
            <div className="grid gap-4 sm:grid-cols-[1fr_0.8fr]">
              <div>
                <label htmlFor="product-name" className="label">Nama Produk <span className="text-red-500">*</span></label>
                <input
                  id="product-name"
                  className="field"
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  placeholder="Contoh: FONCUP"
                  maxLength={80}
                  required
                />
              </div>
              <div>
                <label htmlFor="product-category" className="label">Kategori <span className="text-red-500">*</span></label>
                <input
                  id="product-category"
                  className="field"
                  list="product-category-options"
                  value={form.category}
                  onChange={(event) => update("category", event.target.value)}
                  placeholder="Foncup, Signature, Minibite"
                  maxLength={40}
                  required
                />
                <datalist id="product-category-options">
                  <option value="Foncup" />
                  <option value="Signature" />
                  <option value="Minibite" />
                </datalist>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-[1fr_0.8fr_0.7fr]">
              <div>
                <label htmlFor="product-variant" className="label">Varian / Ukuran</label>
                <input
                  id="product-variant"
                  className="field"
                  value={form.variant}
                  onChange={(event) => update("variant", event.target.value)}
                  placeholder="Contoh: 500 ml"
                  maxLength={60}
                />
              </div>
              <div>
                <label htmlFor="product-price" className="label">Harga (Rp) <span className="text-red-500">*</span></label>
                <input
                  id="product-price"
                  className="field"
                  value={form.price}
                  onChange={(event) => update("price", event.target.value.replace(/[^\d]/g, ""))}
                  placeholder="20000"
                  inputMode="numeric"
                  required
                />
              </div>
              <div>
                <label htmlFor="product-price-unit" className="label">Satuan <span className="text-red-500">*</span></label>
                <input
                  id="product-price-unit"
                  className="field"
                  value={form.priceUnit}
                  onChange={(event) => update("priceUnit", event.target.value)}
                  placeholder="cup"
                  maxLength={20}
                  required
                />
              </div>
            </div>
            <p className="-mt-2 text-[10px] text-cocoa-400">
              Tampil sebagai {formatIDR(Number(form.price) || 0)} / {form.priceUnit || "satuan"}.
            </p>

            <div>
              <label htmlFor="product-description" className="label">Deskripsi <span className="text-red-500">*</span></label>
              <textarea
                id="product-description"
                className="field min-h-[100px] resize-y"
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
                placeholder="Jelaskan rasa, tekstur, ukuran, dan keunggulan produk."
                maxLength={800}
                required
              />
              <p className="mt-1 text-right text-[10px] text-cocoa-400">{form.description.length}/800</p>
            </div>

            <div>
              <span className="label">Foto Produk</span>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-2xl border border-cocoa-100 bg-cream-100 sm:w-40">
                  {preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview} alt="Pratinjau produk" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-cocoa-300">
                      <ImagePlus className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <label
                    htmlFor="product-image"
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-cocoa-200 bg-cream-50 px-4 py-3 text-[11px] font-medium text-cocoa-600 transition hover:border-caramel-400 hover:bg-cream-100"
                  >
                    <ImagePlus className="h-4 w-4" />
                    {file ? file.name : "Pilih foto (JPG, PNG, WEBP)"}
                  </label>
                  <input
                    id="product-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFile}
                    className="sr-only"
                  />
                  <p className="mt-1.5 text-[10px] text-cocoa-400">Maksimal 3 MB. Rasio ideal 4:3.</p>
                  <label htmlFor="product-image-url" className="label mt-3 !mb-1.5">atau URL gambar</label>
                  <input
                    id="product-image-url"
                    className="field !py-2 text-xs"
                    value={form.imageUrl}
                    onChange={(event) => {
                      update("imageUrl", event.target.value);
                      if (!file) setPreview(event.target.value);
                    }}
                    placeholder="https://... atau /images/..."
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <ToggleCard
                label="Produk tersedia"
                description="Tampil di menu customer."
                checked={form.available}
                onChange={() => update("available", !form.available)}
                activeClass="bg-emerald-500"
              />
              <ToggleCard
                label="Best Seller"
                description="Tampilkan label BEST SELLER."
                checked={form.bestSeller}
                onChange={() => update("bestSeller", !form.bestSeller)}
                activeClass="bg-caramel-600"
              />
              <ToggleCard
                label="Free Topping"
                description="Tampilkan info FREE TOPPING."
                checked={form.freeTopping}
                onChange={() => update("freeTopping", !form.freeTopping)}
                activeClass="bg-sage-600"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[11px] leading-relaxed text-red-700">
                {error}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-cocoa-100 bg-cream-50 px-5 py-4 sm:px-6">
            <button type="button" onClick={onClose} className="btn-secondary btn-sm" disabled={saving}>
              Batal
            </button>
            <button type="submit" className="btn-primary btn-sm" disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {saving ? "Menyimpan..." : product ? "Simpan Perubahan" : "Tambah Produk"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
