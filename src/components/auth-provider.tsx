"use client"

import * as React from "react"
import { createClient } from "@/lib/supabase/client"
import type { AppUser } from "@/lib/auth"

const AuthContext = React.createContext<{ user: AppUser } | null>(null)

export function AuthProvider({ user, children }: { user: AppUser; children: React.ReactNode }) {
  React.useEffect(() => {
    const { data: { subscription } } = createClient().auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session && session.user.id !== user.id)) {
        window.location.replace("/login")
      }
    })
    return () => subscription.unsubscribe()
  }, [user.id])
  return <AuthContext.Provider value={{ user }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = React.useContext(AuthContext)
  if (!context) throw new Error("useAuth requires AuthProvider")
  return context
}
