export const STATIONS = ["prep", "hot", "hot_aux", "packaging"] as const
export type Station = (typeof STATIONS)[number]
export type Role = "manager" | "storekeeper" | "station"
export type Profile = {
  id: string
  name: string
  email: string
  role: Role
  station: Station | null
  is_active: boolean
}
export type AppUser = Omit<Profile, "station"> & {
  station?: Station
  roleLabel: string
}
export const ROLE_LABELS: Record<Role, string> = {
  manager: "Менежер", storekeeper: "Нярав", station: "Цехийн ажилтан",
}
export function isProfile(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false
  const p = value as Profile
  return typeof p.id === "string" && typeof p.name === "string" &&
    typeof p.email === "string" && typeof p.is_active === "boolean" &&
    ["manager", "storekeeper", "station"].includes(p.role) &&
    (p.role === "station" ? STATIONS.includes(p.station as Station) : p.station === null)
}
export function toAppUser(profile: Profile): AppUser {
  return { ...profile, station: profile.station ?? undefined, roleLabel: ROLE_LABELS[profile.role] }
}
export function homePath(user: Pick<AppUser, "role" | "station">) {
  return user.role === "station" && user.station ? `/stations/${user.station}` : "/"
}
