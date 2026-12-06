import type { Metadata } from "next";
import { getRepository } from "@/lib/data";
import { CartView } from "@/components/shop/cart-view";

export const metadata: Metadata = {
  title: "Cart",
  description: "Keranjang belanja brownies Fondante.Chocolate.",
};

export default async function CartPage() {
  const repo = await getRepository();
  const products = await repo.getProducts();
  return <CartView products={products} />;
}
