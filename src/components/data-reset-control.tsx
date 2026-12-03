"use client"

import * as React from "react"
import { Trash2Icon } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const OPTIONS = {
  orders: {
    title: "Захиалга + үйлдвэрлэл",
    description: "Бүх огнооны захиалга, үйлдвэрлэлийн батч, хүргэлт, агуулахын зарлага, цехийн гүйцэтгэл, тооллого, шилжилт, материалын хүсэлт устана. Агуулахын орлого болон лавлагаа үлдэнэ. Зарлагаар хасагдсан үлдэгдэл буцаж нэмэгдэнэ.",
  },
  all: {
    title: "Бүх гүйлгээ",
    description: "Бүх огнооны захиалга, үйлдвэрлэлийн батч, хүргэлт, агуулахын орлого, зарлага, үлдэгдлийн гүйлгээ, цехийн гүйцэтгэл, тооллого, шилжилт, материалын хүсэлт устана. Лавлагаа болон ажилтны бүртгэл үлдэнэ.",
  },
} as const

export function DataResetControl() {
  const { user } = useAuth()
  const [open, setOpen] = React.useState(false)
  const [kind, setKind] = React.useState<keyof typeof OPTIONS>("orders")
  const [confirmation, setConfirmation] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [uncertain, setUncertain] = React.useState(false)
  const pending = React.useRef(false)

  if (user.role !== "manager") return null

  function changeOpen(next: boolean) {
    if (pending.current) return
    setOpen(next)
    setConfirmation("")
    setError(null)
    setUncertain(false)
  }

  async function reset(event: React.FormEvent) {
    event.preventDefault()
    if (pending.current || uncertain || confirmation !== "УСТГАХ") return
    pending.current = true
    setBusy(true)
    setError(null)
    try {
      const response = await fetch("/api/admin/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, confirmation }),
      })
      const result = await response.json()
      if (!response.ok) {
        setError(result.error || "Өгөгдлийг цэвэрлэж чадсангүй.")
        setUncertain(true)
        return
      }
      window.location.reload()
    } catch {
      setUncertain(true)
      setError("Үйлдлийн үр дүнг баталгаажуулж чадсангүй. Дахин устгахаас өмнө хуудсаа шинэчилж өгөгдлөө шалгана уу.")
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <>
    <Button variant="ghost" className="w-full justify-start text-destructive" onClick={() => changeOpen(true)} aria-label="Өгөгдөл цэвэрлэх">
      <Trash2Icon /><span className="group-data-[collapsible=icon]:hidden">Өгөгдөл цэвэрлэх</span>
    </Button>
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-lg" showCloseButton={!busy}>
        <form onSubmit={reset} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Өгөгдөл цэвэрлэх</DialogTitle>
            <DialogDescription>Устгах хүрээг сонгоно уу. Энэ үйлдлийг буцаах боломжгүй.</DialogDescription>
          </DialogHeader>
          <label className="grid gap-2 text-sm">
            Устгах өгөгдөл
            <select className="h-9 rounded-md border bg-background px-3" value={kind} disabled={busy} onChange={event => {
              setKind(event.target.value as keyof typeof OPTIONS)
              setConfirmation("")
            }}>
              {Object.entries(OPTIONS).map(([value, info]) => <option key={value} value={value}>{info.title}</option>)}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">{OPTIONS[kind].description}</p>
          <label className="grid gap-2 text-sm">
            Баталгаажуулахын тулд УСТГАХ гэж бичнэ үү
            <Input value={confirmation} onChange={event => setConfirmation(event.target.value)} disabled={busy} autoComplete="off" />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => changeOpen(false)}>Болих</Button>
            <Button type="submit" variant="destructive" disabled={busy || uncertain || confirmation !== "УСТГАХ"}>
              <Trash2Icon />{busy ? "Устгаж байна…" : "Устгах"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>
}
