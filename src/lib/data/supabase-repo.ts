import { createSupabaseServerClient } from "../supabase/server";
import type {
  CreateOrderPayload,
  InventoryInput,
  InventoryItem,
  OrderItem,
  OrderStatus,
  OrderWithItems,
  Product,
  ProductInput,
  SettingsInput,
  StoreSettings,
} from "../types";
import { normalizePhone, slugify } from "../utils";

type Row = Record<string, unknown>;

function num(value: unknown): number {
  return Number(value ?? 0);
}

function mapProduct(row: Row): Product {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description ?? ""),
    category: String(row.category ?? "Signature"),
    variant: String(row.variant ?? ""),
    price: num(row.price),
    price_unit: String(row.price_unit ?? "box"),
    image_url: String(row.image_url ?? ""),
    is_available: Boolean(row.is_available),
    is_best_seller: Boolean(row.is_best_seller),
    free_topping: Boolean(row.free_topping),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapOrderItem(row: Row): OrderItem {
  return {
    id: String(row.id),
    order_id: String(row.order_id),
    product_id: row.product_id ? String(row.product_id) : null,
    product_name: String(row.product_name),
    unit_price: num(row.unit_price),
    quantity: num(row.quantity),
    subtotal: num(row.subtotal),
  };
}

function mapOrder(row: Row, items: Row[]): OrderWithItems {
  return {
    id: String(row.id),
    order_number: String(row.order_number),
    customer_name: String(row.customer_name),
    customer_phone: String(row.customer_phone),
    needed_date: String(row.needed_date),
    needed_time: String(row.needed_time),
    notes: String(row.notes ?? ""),
    total: num(row.total),
    status: String(row.status) as OrderStatus,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    items: items.map(mapOrderItem),
  };
}

function mapInventory(row: Row): InventoryItem {
  return {
    id: String(row.id),
    name: String(row.name),
    quantity: num(row.quantity),
    unit: String(row.unit),
    low_stock_threshold: num(row.low_stock_threshold),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapSettings(row: Row | null): StoreSettings {
  return {
    store_name: String(row?.store_name ?? "FONDANTÉ CHOCOLATE"),
    whatsapp: String(row?.whatsapp ?? "6281234567890"),
    address: String(row?.address ?? ""),
    opening_hours: String(row?.opening_hours ?? ""),
    low_stock_threshold: num(row?.low_stock_threshold ?? 500),
    updated_at: String(row?.updated_at ?? new Date().toISOString()),
  };
}

function fail(message: string): never {
  throw new Error(message);
}

async function client() {
  return createSupabaseServerClient();
}

export const supabaseRepository = {
  mode: "supabase" as const,

  async getProducts(includeUnavailable = false): Promise<Product[]> {
    const supabase = await client();
    let query = supabase.from("products").select("*").order("created_at", { ascending: true });
    if (!includeUnavailable) query = query.eq("is_available", true);
    const { data, error } = await query;
    if (error) fail(error.message);
    return (data ?? []).map((row) => mapProduct(row as Row));
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    if (error) fail(error.message);
    return data ? mapProduct(data as Row) : null;
  },

  async getProductById(id: string): Promise<Product | null> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) fail(error.message);
    return data ? mapProduct(data as Row) : null;
  },

  async createProduct(input: ProductInput): Promise<Product> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("products")
      .insert({
        name: input.name,
        slug: input.slug || slugify(input.name),
        description: input.description,
        category: input.category,
        variant: input.variant,
        price: input.price,
        price_unit: input.price_unit,
        image_url: input.image_url,
        is_available: input.is_available,
        is_best_seller: input.is_best_seller,
        free_topping: input.free_topping,
      })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") fail("Slug produk sudah digunakan. Ubah nama produk.");
      fail(error.message);
    }
    return mapProduct(data as Row);
  },

  async updateProduct(id: string, input: ProductInput): Promise<Product> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("products")
      .update({
        name: input.name,
        slug: input.slug || slugify(input.name),
        description: input.description,
        category: input.category,
        variant: input.variant,
        price: input.price,
        price_unit: input.price_unit,
        image_url: input.image_url,
        is_available: input.is_available,
        is_best_seller: input.is_best_seller,
        free_topping: input.free_topping,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") fail("Slug produk sudah digunakan. Ubah nama produk.");
      fail(error.message);
    }
    return mapProduct(data as Row);
  },

  async setProductAvailability(id: string, available: boolean): Promise<void> {
    const supabase = await client();
    const { error } = await supabase
      .from("products")
      .update({ is_available: available, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) fail(error.message);
  },

  async deleteProduct(id: string): Promise<void> {
    const supabase = await client();
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) fail(error.message);
  },

  async createOrder(
    payload: CreateOrderPayload,
  ): Promise<{ id: string; orderNumber: string }> {
    const supabase = await client();
    const { data, error } = await supabase.rpc("create_order", {
      p_customer_name: payload.customer_name,
      p_customer_phone: normalizePhone(payload.customer_phone),
      p_needed_date: payload.needed_date,
      p_needed_time: payload.needed_time,
      p_notes: payload.notes,
      p_items: payload.items.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
      })),
    });
    if (error) fail(error.message);
    const result = (Array.isArray(data) ? data[0] : data) as Row | null;
    if (!result?.order_number || !result?.id) {
      fail("Pesanan gagal dibuat. Silakan coba lagi.");
    }
    return { id: String(result.id), orderNumber: String(result.order_number) };
  },

  async getOrderForCustomer(
    orderNumber: string,
    phone: string,
  ): Promise<OrderWithItems | null> {
    const supabase = await client();
    const { data, error } = await supabase.rpc("get_order_by_number", {
      p_order_number: orderNumber.trim().toUpperCase(),
      p_phone: normalizePhone(phone),
    });
    if (error) fail(error.message);
    const row = (Array.isArray(data) ? data[0] : data) as Row | null;
    if (!row) return null;
    return mapOrder(row, (row.items as Row[]) ?? []);
  },

  async getOrders(): Promise<OrderWithItems[]> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false });
    if (error) fail(error.message);
    return (data ?? []).map((row) => {
      const record = row as Row;
      return mapOrder(record, (record.order_items as Row[]) ?? []);
    });
  },

  async getOrderById(id: string): Promise<OrderWithItems | null> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", id)
      .maybeSingle();
    if (error) fail(error.message);
    if (!data) return null;
    const record = data as Row;
    return mapOrder(record, (record.order_items as Row[]) ?? []);
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
    const supabase = await client();
    const { error } = await supabase
      .from("orders")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) fail(error.message);
  },

  async deleteOrder(id: string): Promise<void> {
    const supabase = await client();
    const { error } = await supabase.from("orders").delete().eq("id", id);
    if (error) fail(error.message);
  },

  async getInventory(): Promise<InventoryItem[]> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("inventory")
      .select("*")
      .order("name", { ascending: true });
    if (error) fail(error.message);
    return (data ?? []).map((row) => mapInventory(row as Row));
  },

  async createInventory(input: InventoryInput): Promise<InventoryItem> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("inventory")
      .insert(input)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") fail("Bahan baku dengan nama tersebut sudah ada.");
      fail(error.message);
    }
    return mapInventory(data as Row);
  },

  async updateInventory(id: string, input: InventoryInput): Promise<InventoryItem> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("inventory")
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") fail("Bahan baku dengan nama tersebut sudah ada.");
      fail(error.message);
    }
    return mapInventory(data as Row);
  },

  async deleteInventory(id: string): Promise<void> {
    const supabase = await client();
    const { error } = await supabase.from("inventory").delete().eq("id", id);
    if (error) fail(error.message);
  },

  async getSettings(): Promise<StoreSettings> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error) fail(error.message);
    return mapSettings(data as Row | null);
  },

  async updateSettings(input: SettingsInput): Promise<StoreSettings> {
    const supabase = await client();
    const { data, error } = await supabase
      .from("settings")
      .upsert({ id: 1, ...input, updated_at: new Date().toISOString() })
      .select("*")
      .single();
    if (error) fail(error.message);
    return mapSettings(data as Row);
  },
};

export type SupabaseRepository = typeof supabaseRepository;
