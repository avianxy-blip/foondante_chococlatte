import type { Metadata } from "next";
import { getRepository } from "@/lib/data";
import { CheckoutForm } from "@/components/shop/checkout-form";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Selesaikan pesanan brownies Fondante.Chocolate.",
};

export default async function CheckoutPage() {
  const repo = await getRepository();
  const [products, settings] = await Promise.all([repo.getProducts(), repo.getSettings()]);
  return <CheckoutForm products={products} whatsapp={settings.whatsapp} />;
}
