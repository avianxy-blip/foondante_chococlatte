"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  Loader2,
  MessageCircle,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { createOrderAction } from "@/app/actions/orders";
import type { Product } from "@/lib/types";
import { formatIDR, formatProductPrice, isValidPhone, todayISO, whatsappLink } from "@/lib/utils";
import { useCart } from "./cart-provider";
import { QuantityStepper } from "./quantity-stepper";

interface Props {
  products: Product[];
  whatsapp: string;
}

export function CheckoutForm({ products, whatsapp }: Props) {
  const router = useRouter();
  const { items, ready, remove, setQuantity, clear } = useCart();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    date: "",
    time: "",
    notes: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const productMap = new Map(products.map((product) => [product.id, product]));
  const lines = items.map((line) => ({ line, product: productMap.get(line.productId) }));
  const availableLines = lines.filter(
    (entry): entry is { line: (typeof items)[number]; product: Product } => Boolean(entry.product),
  );
  const unavailable = lines.filter((entry) => !entry.product);
  const total = availableLines.reduce(
    (sum, entry) => sum + entry.product.price * entry.line.quantity,
    0,
  );
  const count = availableLines.reduce((sum, entry) => sum + entry.line.quantity, 0);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    if (error) setError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!form.name.trim() || form.name.trim().length < 2) {
      setError("Masukkan nama pelanggan (minimal 2 karakter).");
      return;
    }
    if (!isValidPhone(form.phone)) {
      setError("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.");
      return;
    }
    if (!form.date) {
      setError("Pilih tanggal brownies dibutuhkan.");
      return;
    }
    if (form.date < todayISO()) {
      setError("Tanggal kebutuhan tidak boleh di masa lalu.");
      return;
    }
    if (!form.time) {
      setError("Pilih waktu brownies dibutuhkan.");
      return;
    }
    if (availableLines.length === 0) {
      setError("Keranjang tidak memiliki produk yang tersedia.");
      return;
    }
    if (unavailable.length > 0) {
      setError("Hapus produk yang tidak tersedia sebelum membuat pesanan.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const result = await createOrderAction({
        customerName: form.name,
        customerPhone: form.phone,
        neededDate: form.date,
        neededTime: form.time,
        notes: form.notes,
        items: availableLines.map((entry) => ({
          productId: entry.product.id,
          quantity: entry.line.quantity,
        })),
      });
      if (!result.ok) {
        setError(result.message);
        setSubmitting(false);
        return;
      }
      clear();
      const orderNumber = result.data?.orderNumber ?? "";
      router.push(`/order/${encodeURIComponent(orderNumber)}?phone=${encodeURIComponent(form.phone)}`);
    } catch {
      setError("Pesanan gagal dibuat. Periksa koneksi lalu coba lagi.");
      setSubmitting(false);
    }
  }

  if (!ready) {
    return (
      <div className="container-page py-20">
        <div className="flex items-center justify-center gap-3 text-sm text-cocoa-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat checkout...
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-page py-16 sm:py-24">
        <div className="card mx-auto max-w-lg px-8 py-14 text-center">
          <h1 className="font-display text-4xl text-cocoa-950">Belum ada pesanan untuk checkout</h1>
          <p className="mt-3 text-sm leading-relaxed text-cocoa-500">
            Keranjangmu masih kosong. Pilih dessert terlebih dahulu, lalu kembali ke halaman ini.
          </p>
          <Link href="/menu" className="btn-primary mt-7 px-7">
            Lihat Menu <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-12 sm:py-16">
      <Link
        href="/cart"
        className="inline-flex items-center gap-2 text-xs font-medium text-cocoa-400 transition hover:text-cocoa-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke keranjang
      </Link>
      <div className="mt-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Checkout</p>
          <h1 className="mt-3 font-display text-5xl tracking-tight text-cocoa-950">Detail Pesanan</h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-cocoa-500">
            Isi data di bawah ini. Pesanan langsung tersimpan — tanpa akun dan tanpa perlu chat
            terlebih dahulu.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[11px] font-medium text-cocoa-600 shadow-sm">
          <ShieldCheck className="h-3.5 w-3.5 text-sage-600" /> Data hanya digunakan untuk pesanan
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_0.85fr] lg:items-start">
        <div className="space-y-6">
          <section className="admin-card">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cocoa-800 text-xs font-bold text-cream-50">
                1
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-cocoa-800">
                Informasi Pelanggan
              </h2>
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="customer-name">
                  Nama Pelanggan <span className="text-red-500">*</span>
                </label>
                <input
                  id="customer-name"
                  className="field"
                  placeholder="Nama lengkap"
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  maxLength={80}
                  autoComplete="name"
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="customer-phone">
                  Nomor WhatsApp <span className="text-red-500">*</span>
                </label>
                <input
                  id="customer-phone"
                  className="field"
                  placeholder="0812 3456 7890"
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  inputMode="tel"
                  autoComplete="tel"
                  required
                />
                <p className="mt-1.5 text-[10px] text-cocoa-400">
                  Nomor ini dipakai untuk melacak pesanan.
                </p>
              </div>
            </div>
          </section>

          <section className="admin-card">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cocoa-800 text-xs font-bold text-cream-50">
                2
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-cocoa-800">
                Jadwal Kebutuhan
              </h2>
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="needed-date">
                  Tanggal Dibutuhkan <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-300" />
                  <input
                    id="needed-date"
                    type="date"
                    className="field pl-11"
                    value={form.date}
                    min={todayISO()}
                    onChange={(event) => update("date", event.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="needed-time">
                  Waktu Dibutuhkan <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Clock3 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-300" />
                  <input
                    id="needed-time"
                    type="time"
                    className="field pl-11"
                    value={form.time}
                    onChange={(event) => update("time", event.target.value)}
                    required
                  />
                </div>
              </div>
            </div>
            <p className="mt-3 rounded-xl bg-cream-100 px-3 py-2 text-[10px] leading-relaxed text-cocoa-500">
              Kami menyarankan pemesanan minimal H-2 agar brownies dapat disiapkan fresh sesuai
              jadwal.
            </p>
          </section>

          <section className="admin-card">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cocoa-800 text-xs font-bold text-cream-50">
                3
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-cocoa-800">
                Catatan Tambahan
              </h2>
            </div>
            <div className="mt-5">
              <label className="label" htmlFor="order-notes">
                Catatan <span className="font-normal normal-case tracking-normal text-cocoa-400">(opsional)</span>
              </label>
              <textarea
                id="order-notes"
                className="field min-h-[110px] resize-y"
                placeholder="Contoh: mohon dipotong 9 bagian, tambahkan kartu ucapan, alamat pengambilan, dll."
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
                maxLength={500}
              />
              <p className="mt-1.5 text-right text-[10px] text-cocoa-400">{form.notes.length}/500</p>
            </div>
          </section>

          <div className="flex items-start gap-3 rounded-2xl border border-cocoa-100 bg-white p-4 text-[11px] leading-relaxed text-cocoa-500">
            <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel-600" />
            <p>
              Setelah pesanan dibuat, tim Fondante akan mengonfirmasi detail dan pengambilan melalui
              WhatsApp. Butuh bantuan sebelum memesan?{" "}
              <a
                href={whatsappLink(whatsapp, "Halo Fondante, saya ingin bertanya sebelum memesan.")}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-cocoa-800 underline underline-offset-2"
              >
                Hubungi kami
              </a>
              .
            </p>
          </div>
        </div>

        <aside className="card sticky top-24 overflow-hidden">
          <div className="border-b border-cocoa-100 bg-cream-100/60 px-5 py-4">
            <h2 className="font-display text-2xl text-cocoa-900">Ringkasan Pesanan</h2>
            <p className="mt-0.5 text-[11px] text-cocoa-400">{count} item · {availableLines.length} produk</p>
          </div>

          <div className="max-h-[300px] space-y-4 overflow-y-auto px-5 py-4">
            {availableLines.map(({ product, line }) => (
              <div key={product.id} className="flex gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="h-16 w-16 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-cocoa-900">{product.name}</p>
                    <button
                      type="button"
                      onClick={() => remove(product.id)}
                      className="text-[10px] text-cocoa-400 underline-offset-2 hover:text-red-600 hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                  <p className="mt-0.5 text-[10px] text-cocoa-400">{formatProductPrice(product)}</p>
                  {product.variant && (
                    <p className="mt-0.5 text-[9px] font-medium text-cocoa-300">{product.variant}</p>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <QuantityStepper
                      value={line.quantity}
                      min={1}
                      max={50}
                      size="sm"
                      onChange={(next) => setQuantity(product.id, next)}
                      label={`Jumlah ${product.name}`}
                    />
                    <p className="text-xs font-bold text-cocoa-900">
                      {formatIDR(product.price * line.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {unavailable.length > 0 && (
            <div className="mx-5 mb-2 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[10px] text-amber-800">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p>Ada produk yang tidak tersedia. Hapus dari keranjang untuk melanjutkan.</p>
            </div>
          )}

          <div className="border-t border-cocoa-100 px-5 py-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-cocoa-500">Total Pembayaran</span>
              <span className="font-display text-3xl text-cocoa-950">{formatIDR(total)}</span>
            </div>
            <p className="mt-1 text-[10px] text-cocoa-400">
              Belum termasuk biaya pengiriman (jika ada).
            </p>

            {error && (
              <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[11px] leading-relaxed text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || unavailable.length > 0 || availableLines.length === 0}
              className="btn-primary mt-5 w-full py-4 text-xs uppercase tracking-[0.16em]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Membuat pesanan...
                </>
              ) : (
                <>
                  Buat Pesanan <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
            <p className="mt-3 text-center text-[10px] leading-relaxed text-cocoa-400">
              Dengan membuat pesanan, kamu menyetujui untuk dihubungi melalui WhatsApp terkait
              pesanan ini.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
