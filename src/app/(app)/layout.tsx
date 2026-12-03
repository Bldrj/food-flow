import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { isProfile, toAppUser } from "@/lib/auth"
import { AuthProvider } from "@/components/auth-provider"
import { AppShell } from "@/components/app-shell"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()
  if (!isProfile(profile) || !profile.is_active) redirect("/login?reason=access")
  return <AuthProvider user={toAppUser(profile)}><AppShell>{children}</AppShell></AuthProvider>
}
