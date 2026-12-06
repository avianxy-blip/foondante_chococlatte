import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ReceiptText } from "lucide-react";
import { getRepository } from "@/lib/data";
import { OrderLookup } from "@/components/shop/order-lookup";
import { OrderReceipt } from "@/components/shop/order-receipt";

interface PageProps {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ phone?: string | string[] }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orderNumber } = await params;
  return {
    title: `Pesanan ${decodeURIComponent(orderNumber)}`,
    description: "Detail konfirmasi pesanan Fondante.Chocolate.",
    robots: { index: false, follow: false },
  };
}

export default async function OrderPage({ params, searchParams }: PageProps) {
  const { orderNumber } = await params;
  const query = await searchParams;
  const phoneParam = Array.isArray(query.phone) ? query.phone[0] : query.phone;
  const phone = phoneParam?.trim() ?? "";
  const number = decodeURIComponent(orderNumber).trim().toUpperCase();

  const repo = await getRepository();
  const settings = await repo.getSettings();

  let order = null;
  let lookupFailed = false;
  if (phone) {
    try {
      order = await repo.getOrderForCustomer(number, phone);
      lookupFailed = !order;
    } catch {
      lookupFailed = true;
    }
  }

  if (order) {
    return (
      <div className="container-page py-12 sm:py-16">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sage-500/10 text-sage-600">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <p className="eyebrow mt-5 justify-center">Terima kasih</p>
            <h1 className="mt-3 font-display text-4xl leading-tight tracking-tight text-cocoa-950 sm:text-5xl">
              Pesananmu sudah <span className="italic text-caramel-600">kami terima.</span>
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-cocoa-500">
              Simpan nomor pesanan di bawah ini. Kamu dapat memantau status pesanan kapan saja
              melalui halaman My Orders.
            </p>
          </div>

          <div className="mt-9">
            <OrderReceipt order={order} whatsapp={settings.whatsapp} showSuccessNote />
          </div>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/track" className="btn-primary">
              <ReceiptText className="h-4 w-4" /> My Orders
            </Link>
            <Link href="/menu" className="btn-secondary">
              Pesan lagi <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <p className="eyebrow justify-center">Konfirmasi Pesanan</p>
          <h1 className="mt-3 font-display text-4xl tracking-tight text-cocoa-950 sm:text-5xl">
            Verifikasi pesananmu
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-cocoa-500">
            {lookupFailed
              ? "Detail pesanan tidak dapat ditampilkan. Periksa kembali nomor WhatsApp yang digunakan saat memesan."
              : "Masukkan nomor WhatsApp yang digunakan saat memesan untuk menampilkan detail pesanan ini."}
          </p>
        </div>

        <div className="mt-8">
          <OrderLookup defaultOrderNumber={number} whatsapp={settings.whatsapp} />
        </div>
      </div>
    </div>
  );
}
