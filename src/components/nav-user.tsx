"use client"

import * as React from "react"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { LogOutIcon, KeyRoundIcon } from "lucide-react"
import { DataResetControl } from "@/components/data-reset-control"

export function NavUser({ user }: { user: { name: string; email: string; avatar: string } }) {
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState(false)
  async function logout() {
    setBusy(true)
    setError(false)
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" })
      if (error) { setError(true); return }
      window.location.replace("/login")
    } catch { setError(true) }
    finally { setBusy(false) }
  }
  return <div className="space-y-2 p-2">
    <div className="truncate text-sm group-data-[collapsible=icon]:hidden">{user.name}<p className="text-xs text-muted-foreground">{user.email}</p></div>
    <Button variant="ghost" className="w-full justify-start" render={<Link href="/account" />}><KeyRoundIcon /><span className="group-data-[collapsible=icon]:hidden">Нууц үг солих</span></Button>
    <DataResetControl />
    <Button variant="ghost" className="w-full justify-start" onClick={logout} disabled={busy}><LogOutIcon /><span className="group-data-[collapsible=icon]:hidden">{busy ? "Гарч байна…" : "Гарах"}</span></Button>
    {error && <p role="alert" className="text-xs text-destructive">Гарч чадсангүй. Дахин оролдоно уу.</p>}
  </div>
}
