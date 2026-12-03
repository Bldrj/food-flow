"use client"
import * as React from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function AccountPage() {
  const [busy, setBusy] = React.useState(false)
  const [message, setMessage] = React.useState("")
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const password = String(data.get("password"))
    if (password !== data.get("confirm")) { setMessage("Нууц үг давтан оруулсантай таарахгүй байна."); return }
    setBusy(true); setMessage("")
    try {
      const { error } = await createClient().auth.updateUser({ password })
      setMessage(error ? "Нууц үг солигдсонгүй. Дахин нэвтэрч оролдоно уу." : "Нууц үг амжилттай солигдлоо.")
      if (!error) form.reset()
    } catch { setMessage("Холболт амжилтгүй боллоо.") }
    finally { setBusy(false) }
  }
  return <form className="max-w-md space-y-4" onSubmit={submit}>
    <h1 className="text-2xl font-semibold">Нууц үг солих</h1>
    <div className="space-y-2"><Label htmlFor="password">Шинэ нууц үг</Label><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></div>
    <div className="space-y-2"><Label htmlFor="confirm">Нууц үг давтах</Label><Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></div>
    {message && <p role="status" className="text-sm">{message}</p>}
    <Button type="submit" disabled={busy}>{busy ? "Хадгалж байна…" : "Хадгалах"}</Button>
  </form>
}
