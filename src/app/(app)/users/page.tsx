"use client"

import * as React from "react"
import { useAuth } from "@/components/auth-provider"
import { isProfile, ROLE_LABELS, STATIONS, type Profile, type Role, type Station } from "@/lib/auth"
import { STATION_LABELS } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

async function fetchUsers(signal?: AbortSignal): Promise<Profile[]> {
  const response = await fetch("/api/users", { cache: "no-store", signal })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error ?? "Ажилтнуудыг ачаалж чадсангүй.")
  if (!Array.isArray(result.users) || !result.users.every(isProfile)) {
    throw new Error("Ажилтны жагсаалтын мэдээлэл буруу байна.")
  }
  return result.users
}

export default function UsersPage() {
  const { user } = useAuth()
  const [users, setUsers] = React.useState<Profile[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Profile | null>(null)
  const [role, setRole] = React.useState<Role>("station")
  const [station, setStation] = React.useState<Station>("prep")
  const [busy, setBusy] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const load = React.useCallback(async () => {
    try {
      const profiles = await fetchUsers()
      setUsers(profiles)
      setError(null)
    } catch (error) {
      setError(error instanceof Error ? error.message : "Ажилтнуудыг ачаалж чадсангүй.")
    } finally { setLoading(false) }
  }, [])
  React.useEffect(() => {
    const controller = new AbortController()
    fetchUsers(controller.signal).then(profiles => {
      if (controller.signal.aborted) return
      setUsers(profiles)
      setError(null)
      setLoading(false)
    }).catch(error => {
      if (controller.signal.aborted) return
      setError(error instanceof Error ? error.message : "Ажилтнуудыг ачаалж чадсангүй.")
      setLoading(false)
    })
    return () => controller.abort()
  }, [])
  function edit(profile: Profile | null) {
    setEditing(profile); setRole(profile?.role ?? "station"); setStation(profile?.station ?? "prep"); setFormError(null); setOpen(true)
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true); setFormError(null)
    try {
      const password = String(form.get("password") ?? "")
      const response = await fetch("/api/users", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing?.id, name: form.get("name"), email: form.get("email"),
          password: password || undefined, role, station: role === "station" ? station : null,
          is_active: editing?.id === user.id || form.get("active") === "on" }),
      })
      const result = await response.json()
      if (!response.ok) {
        setFormError(result.error ?? "Хадгалж чадсангүй")
        if (result.code === "email_exists") await load()
        return
      }
      setOpen(false); await load()
    } catch { setFormError("Холболт амжилтгүй боллоо. Дахин оролдоно уу.") }
    finally { setBusy(false) }
  }
  return <div className="space-y-4">
    <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Ажилтнууд</h1><Button onClick={() => edit(null)}>Ажилтан нэмэх</Button></div>
    <p className="text-sm text-muted-foreground">Ажилтан бүр өөрийн имэйл, нууц үгээр нэвтэрнэ. Цехийн ажилтан зөвхөн харьяалах цехийнхээ бүртгэлийг өөрчилнө.</p>
    {error && <div className="flex items-center gap-3"><p role="alert" className="text-destructive">{error}</p><Button variant="outline" onClick={() => void load()}>Дахин ачаалах</Button></div>}
    {loading ? <p>Ачаалж байна…</p> : <div className="overflow-x-auto rounded-lg border"><table className="w-full text-left text-sm">
      <thead><tr className="border-b"><th className="p-3">Нэр / Имэйл</th><th>Эрх</th><th>Цех</th><th>Төлөв</th><th><span className="sr-only">Үйлдэл</span></th></tr></thead>
      <tbody>{!loading && !error && users.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">Ажилтан бүртгэгдээгүй байна.</td></tr>}{users.map(p => <tr key={p.id} className="border-b last:border-0"><td className="p-3">{p.name}<div className="text-muted-foreground">{p.email}</div></td><td>{ROLE_LABELS[p.role]}</td><td>{p.station ? STATION_LABELS[p.station] : "—"}</td><td>{p.is_active ? "Идэвхтэй" : "Хаалттай"}</td><td className="p-3"><Button variant="outline" onClick={() => edit(p)}>Засах</Button></td></tr>)}</tbody>
    </table></div>}
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value) }}><DialogContent><DialogHeader><DialogTitle>{editing ? "Ажилтны эрх засах" : "Ажилтан нэмэх"}</DialogTitle></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="name">Нэр</Label><Input id="name" name="name" defaultValue={editing?.name} maxLength={120} required /></div>
        <div className="space-y-2"><Label htmlFor="email">Имэйл</Label><Input id="email" name="email" type="email" defaultValue={editing?.email} disabled={!!editing} required /></div>
        <div className="space-y-2"><Label htmlFor="password">{editing ? "Шинэ нууц үг (солих бол)" : "Нууц үг"}</Label><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required={!editing} /><p className="text-xs text-muted-foreground">8-аас доошгүй тэмдэгт. Ажилтан нэвтэрсний дараа нууц үгээ сольж болно.</p></div>
        <div className="space-y-2"><Label htmlFor="role">Эрх</Label><select id="role" className="w-full rounded-md border bg-background p-2" value={role} disabled={editing?.id === user.id} onChange={e => setRole(e.target.value as Role)}>{Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        {role === "station" && <div className="space-y-2"><Label htmlFor="station">Цех</Label><select id="station" className="w-full rounded-md border bg-background p-2" value={station} onChange={e => setStation(e.target.value as Station)}>{STATIONS.map(s => <option key={s} value={s}>{STATION_LABELS[s]}</option>)}</select></div>}
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={editing?.is_active ?? true} disabled={editing?.id === user.id} />Нэвтрэх эрх идэвхтэй</label>
        {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
        <Button type="submit" disabled={busy}>{busy ? "Хадгалж байна…" : "Хадгалах"}</Button>
      </form>
    </DialogContent></Dialog>
  </div>
}
