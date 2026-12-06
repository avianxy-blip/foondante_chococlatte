export type OrderStatus = "received" | "processing" | "ready" | "completed";

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  variant: string;
  price: number;
  price_unit: string;
  image_url: string;
  is_available: boolean;
  is_best_seller: boolean;
  free_topping: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  needed_date: string;
  needed_time: string;
  notes: string;
  total: number;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  low_stock_threshold: number;
  created_at: string;
  updated_at: string;
}

export interface StoreSettings {
  store_name: string;
  whatsapp: string;
  address: string;
  opening_hours: string;
  low_stock_threshold: number;
  updated_at: string;
}

export interface AdminProfile {
  id: string;
  email: string;
  full_name: string;
}

export interface ProductInput {
  name: string;
  slug?: string;
  description: string;
  category: string;
  variant: string;
  price: number;
  price_unit: string;
  image_url: string;
  is_available: boolean;
  is_best_seller: boolean;
  free_topping: boolean;
}

export const PRODUCT_CATEGORIES = ["Foncup", "Signature", "Minibite"] as const;

export interface InventoryInput {
  name: string;
  quantity: number;
  unit: string;
  low_stock_threshold: number;
}

export interface SettingsInput {
  store_name: string;
  whatsapp: string;
  address: string;
  opening_hours: string;
  low_stock_threshold: number;
}

export interface CreateOrderPayload {
  customer_name: string;
  customer_phone: string;
  needed_date: string;
  needed_time: string;
  notes: string;
  items: { product_id: string; quantity: number }[];
}

export interface CartLine {
  productId: string;
  quantity: number;
}

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; message: string };
