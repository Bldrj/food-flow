"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"
import { homePath, isProfile, toAppUser } from "@/lib/auth"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LoginForm({ className, ...props }: React.ComponentProps<"div">) {
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError(null)
    const supabase = createClient()
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: String(form.get("email")).trim(), password: String(form.get("password")),
      })
      if (error || !data.user) {
        setError("Нэвтэрч чадсангүй. Имэйл, нууц үгээ шалгаад дахин оролдоно уу.")
        return
      }
      const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).single()
      if (!isProfile(profile) || !profile.is_active) {
        await supabase.auth.signOut()
        setError("Таны эрх идэвхгүй эсвэл хараахан оноогдоогүй байна. Менежертээ хандана уу.")
        return
      }
      window.location.replace(homePath(toAppUser(profile)))
    } catch {
      setError("Холболт амжилтгүй боллоо. Дахин оролдоно уу.")
    } finally { setBusy(false) }
  }
  return <div className={cn("flex flex-col gap-6", className)} {...props}>
    <Card><CardContent className="p-6 md:p-8">
      <form onSubmit={submit} className="space-y-5">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold">Нэвтрэх</h1>
          <p className="text-sm text-muted-foreground">Өөрийн ажилтны бүртгэлээр нэвтэрнэ үү.</p>
        </div>
        <div className="space-y-2"><Label htmlFor="email">Имэйл</Label><Input id="email" name="email" type="email" autoComplete="username" required disabled={busy} /></div>
        <div className="space-y-2"><Label htmlFor="password">Нууц үг</Label><Input id="password" name="password" type="password" autoComplete="current-password" required disabled={busy} /></div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="w-full" type="submit" disabled={busy}>{busy ? "Нэвтэрч байна…" : "Нэвтрэх"}</Button>
        <p className="text-sm text-muted-foreground">Бүртгэл үүсгэх, нууц үг сэргээх бол менежертээ хандана уу.</p>
      </form>
    </CardContent></Card>
  </div>
}
