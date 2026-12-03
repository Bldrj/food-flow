import { homePath, isProfile, toAppUser } from "@/lib/auth"
import { canAccessUser } from "@/lib/permissions"
import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getUser() нь токеныг сэргээж, session-ийг хүчинтэй байлгана.
  // createServerClient болон getUser хооронд өөр код бүү оруул.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  function redirectTo(path: string) {
    const url = request.nextUrl.clone()
    url.pathname = path
    url.search = ""
    const response = NextResponse.redirect(url)
    for (const cookie of supabaseResponse.cookies.getAll()) response.cookies.set(cookie)
    response.headers.set("Cache-Control", "private, no-store")
    return response
  }
  const pathname = request.nextUrl.pathname
  if (!user) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Нэвтрэх шаардлагатай" }, { status: 401 })
    return pathname === "/login" ? supabaseResponse : redirectTo("/login")
  }
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()
  if (!isProfile(profile) || !profile.is_active) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Хандах эрхгүй" }, { status: 403 })
    return pathname === "/login" ? supabaseResponse : redirectTo("/login")
  }
  const appUser = toAppUser(profile)
  if (pathname === "/login" || (pathname === "/" && profile.role === "station")) return redirectTo(homePath(appUser))
  if (!canAccessUser(appUser, pathname)) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Хандах эрхгүй" }, { status: 403 })
    return redirectTo(homePath(appUser))
  }
  supabaseResponse.headers.set("Cache-Control", "private, no-store")
  return supabaseResponse
}
