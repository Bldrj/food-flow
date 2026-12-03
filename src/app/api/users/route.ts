import { NextRequest, NextResponse } from "next/server"
import { createClient as createAdminClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { isProfile, STATIONS } from "@/lib/auth"

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } })
}

function adminError(error: { code?: string; status?: number }, fallback: string) {
  if (error.code === "email_exists" || error.code === "user_already_exists") {
    return json({ error: "Энэ имэйлээр бүртгэл аль хэдийн үүссэн байна. Ажилтны жагсаалтаас сонгон засна уу.", code: "email_exists" }, 409)
  }
  if (error.code === "weak_password") {
    return json({ error: "Нууц үг Supabase-ийн шаардлагад хүрэхгүй байна. Өөр нууц үг сонгоно уу.", code: "weak_password" }, 400)
  }
  if (error.code === "email_address_invalid") {
    return json({ error: "Имэйл хаягийн хэлбэр буруу байна.", code: "email_address_invalid" }, 400)
  }
  if (error.status === 401 || error.status === 403) {
    return json({ error: "Ажилтан удирдах серверийн түлхүүр хүчингүй эсвэл эрх хүрэхгүй байна.", code: "admin_configuration" }, 503)
  }
  return json({ error: fallback, code: "admin_unavailable" }, 502)
}

async function managerContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { response: json({ error: "Нэвтрэх шаардлагатай" }, 401) }
  const { data: actor, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle()
  if (error) return { response: json({ error: "Ажилтны эрхийг шалгаж чадсангүй. Дахин оролдоно уу." }, 503) }
  if (!isProfile(actor) || !actor.is_active || actor.role !== "manager") {
    return { response: json({ error: "Хандах эрхгүй" }, 403) }
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return { response: json({ error: "Ажилтан удирдах серверийн тохиргоо хийгдээгүй байна." }, 503) }
  const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  return { admin, actorId: user.id }
}

export async function GET() {
  const context = await managerContext()
  if (context.response) return context.response
  const { data, error } = await context.admin.from("profiles")
    .select("id,email,name,role,station,is_active").order("name").order("id")
  if (error) return json({ error: "Ажилтнуудыг ачаалж чадсангүй. Дахин оролдоно уу." }, 502)
  return json({ users: data ?? [] })
}

export async function POST(request: NextRequest) {
  // Cookie-authenticated mutations must originate from this app.
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return json({ error: "Хүсэлтийн эх сурвалж буруу" }, 403)
  }
  const context = await managerContext()
  if (context.response) return context.response
  const { admin, actorId } = context
  let input
  try { input = await request.json() } catch {
    return NextResponse.json({ error: "Хүсэлт буруу" }, { status: 400 })
  }
  const { id, name, email, password, role, station, is_active } = input ?? {}
  if (typeof name !== "string" || !name.trim() || name.trim().length > 120 ||
      !["manager", "storekeeper", "station"].includes(role) ||
      (role === "station" && !STATIONS.includes(station)) || typeof is_active !== "boolean" ||
      (id !== undefined && (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id))) ||
      (password !== undefined && (typeof password !== "string" || password.length < 8 || password.length > 128)) ||
      (!id && (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password))) {
    return NextResponse.json({ error: "Мэдээллээ шалгана уу. Нууц үг 8–128 тэмдэгт байна." }, { status: 400 })
  }
  if (id === actorId && (role !== "manager" || !is_active)) {
    return NextResponse.json({ error: "Өөрийн менежерийн эрхийг хаах боломжгүй." }, { status: 400 })
  }
  const profile = { name: name.trim(), role, station: role === "station" ? station : null, is_active }
  if (id) {
    // Reject unknown IDs before changing an Auth password.
    const { data: existing } = await admin.from("profiles").select("id").eq("id", id).single()
    if (!existing) return NextResponse.json({ error: "Ажилтан олдсонгүй" }, { status: 404 })
    const { error } = await admin.from("profiles").update(profile).eq("id", id)
    if (error) return NextResponse.json({ error: "Эрхийг хадгалж чадсангүй." }, { status: 500 })
    if (password) {
      const { error: passwordError } = await admin.auth.admin.updateUserById(id, { password })
      if (passwordError) return NextResponse.json({ error: "Эрх хадгалагдсан боловч нууц үг солигдсонгүй. Дахин оролдоно уу." }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  }
  const { data, error } = await admin.auth.admin.createUser({ email: email.trim(), password, email_confirm: true })
  if (error) return adminError(error, "Бүртгэл үүсгэх үйлчилгээтэй холбогдож чадсангүй. Дахин оролдоно уу.")
  if (!data.user) return json({ error: "Бүртгэл үүсгэх үйлчилгээ хэрэглэгч буцаасангүй." }, 502)
  const { error: profileError } = await admin.from("profiles").insert({ ...profile, id: data.user.id, email: data.user.email! })
  if (profileError) {
    // A missing profile cannot access any app data; compensate the Auth insert.
    await admin.auth.admin.deleteUser(data.user.id)
    return NextResponse.json({ error: "Цехийн эрх оноож чадсангүй. Дахин оролдоно уу." }, { status: 500 })
  }
  return NextResponse.json({ ok: true }, { status: 201 })
}
