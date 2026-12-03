import { NextRequest, NextResponse } from "next/server"
import { createClient as createAdminClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { isProfile } from "@/lib/auth"

export const maxDuration = 60

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } })
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return json({ error: "Хүсэлтийн эх сурвалж буруу." }, 403)
  }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return json({ error: "Нэвтрэх шаардлагатай." }, 401)
  const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle()
  if (error) return json({ error: "Менежерийн эрхийг шалгаж чадсангүй." }, 503)
  if (!isProfile(profile) || !profile.is_active || profile.role !== "manager") {
    return json({ error: "Зөвхөн менежер өгөгдөл цэвэрлэх эрхтэй." }, 403)
  }
  let input
  try { input = await request.json() } catch { return json({ error: "Хүсэлт буруу." }, 400) }
  if (!input || (input.kind !== "orders" && input.kind !== "all") || input.confirmation !== "УСТГАХ") {
    return json({ error: "Устгах хүрээг сонгож, УСТГАХ гэж бичиж баталгаажуулна уу." }, 400)
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return json({ error: "Өгөгдөл цэвэрлэх серверийн тохиргоо хийгдээгүй байна." }, 503)
  const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  // Only these two fixed functions are callable; never accept an RPC name from the client.
  const rpc = input.kind === "orders" ? "dev_reset_orders" : "dev_reset_all"
  const { error: resetError } = await admin.rpc(rpc, { p_confirm: "RESET" })
  if (resetError) return json({ error: "Өгөгдлийг цэвэрлэж чадсангүй. Дахин оролдохоос өмнө өгөгдлөө шалгана уу." }, 502)
  return json({ ok: true })
}
