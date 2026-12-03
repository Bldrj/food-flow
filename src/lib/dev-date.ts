/** Date → "YYYY-MM-DD" локал цагийн бүсээр (toISOString нь UTC руу хөрвүүлж
 *  УБ-ын цагаар өглөөний 08:00-аас өмнө өмнөх өдрийг буцаадаг тул хэрэглэхгүй) */
export function toLocalDateString(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

/** Дэлгэцүүдийн default "өнөөдөр" — төхөөрөмжийн локал огноо. */
export function today(): string {
  return toLocalDateString(new Date())
}
