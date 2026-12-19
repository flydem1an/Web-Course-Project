export const timeZone = 'Europe/Kyiv'
const dateTime = new Intl.DateTimeFormat('uk-UA', { timeZone, dateStyle: 'medium', timeStyle: 'short' })
const clock = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const day = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
const money = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH', maximumFractionDigits: 2, minimumFractionDigits: 0 })

export const formatPrice = (minor: number) => money.format(minor / 100)
export const formatVisit = (value: string) => dateTime.format(new Date(value))
export const formatTime = (value: string) => clock.format(new Date(value))
export const kyivDate = (value: Date = new Date()) => day.format(value)

export function addDays(value: string, days: number) {
  const instant = new Date(`${value}T00:00:00Z`)
  instant.setUTCDate(instant.getUTCDate() + days)
  return instant.toISOString().slice(0, 10)
}

export function kyivInstant(date: string, time: string) {
  const nominal = Date.parse(`${date}T${time}:00Z`)
  const offsets = new Set([-86400000, 86400000].map((step) => {
    const probe = new Date(nominal + step)
    return Date.parse(`${kyivDate(probe)}T${clock.format(probe)}:00Z`) - probe.getTime()
  }))
  const matches = [...offsets].map((offset) => new Date(nominal - offset))
    .filter((candidate) => kyivDate(candidate) === date && clock.format(candidate) === time)
  if (matches.length !== 1) throw new Error('Оберіть однозначний час за Києвом.')
  return matches[0].toISOString()
}
