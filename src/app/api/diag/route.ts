import { NextResponse } from "next/server";
import os from "node:os";
import { getRepository } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/mode";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const info: Record<string, unknown> = {
    supabaseConfigured: isSupabaseConfigured,
    cwd: process.cwd(),
    tmpdir: os.tmpdir(),
    vercel: process.env.VERCEL ?? null,
  };

  try {
    const repo = await getRepository();
    info.repo = (repo as { mode?: string }).mode ?? "unknown";
    const products = await repo.getProducts();
    info.products = products.length;
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    info.errorName = err?.name ?? null;
    info.errorCode = err?.code ?? null;
    info.errorMessage = err?.message ?? String(error);
  }

  return NextResponse.json(info, { headers: { "cache-control": "no-store" } });
}
