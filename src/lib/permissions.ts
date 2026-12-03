import type { Role, AppUser } from "@/lib/auth"

export const ALL_ROLES: Role[] = [
  "manager",
  "storekeeper",
  "station",
]

export const PAGE_ROLES: Record<string, Role[]> = {
  "/": ALL_ROLES,
  "/users": ["manager"],
  "/api/users": ["manager"],
  "/api/admin/reset": ["manager"],
  "/account": ALL_ROLES,
  "/customers": ["manager"],
  "/suppliers": ["manager"],
  "/materials": ["manager"],
  "/products": ["manager"],
  "/tech-cards": ["manager"],
  "/orders": ["manager"],
  "/production": ["manager", "storekeeper"],
  "/stations": ["manager", "station"],
  "/reports": ["manager"],
  "/warehouse": ["manager", "storekeeper"],
  "/warehouse/receipts": ["manager", "storekeeper"],
  "/warehouse/issues": ["manager", "storekeeper"],
}

export function canAccess(role: Role, pathname: string): boolean {
  // Яг таарсан зам, эсвэл хамгийн урт эцэг зам ("/warehouse/receipts/[id]"
  // гэх мэт дэд хуудсууд эцгийнхээ эрхийг өвлөнө)
  const key = Object.keys(PAGE_ROLES)
    .filter((k) => pathname === k || (k !== "/" && pathname.startsWith(k + "/")))
    .sort((a, b) => b.length - a.length)[0]
  return key ? PAGE_ROLES[key].includes(role) : false
}

export function canAccessUser(user: Pick<AppUser, "role" | "station">, pathname: string): boolean {
  if (!canAccess(user.role, pathname)) return false
  if (user.role === "station" && pathname.startsWith("/stations/")) {
    return !!user.station && (pathname === `/stations/${user.station}` || pathname.startsWith(`/stations/${user.station}/`))
  }
  return true
}
