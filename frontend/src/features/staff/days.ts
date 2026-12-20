import { timeZone } from '../../shared/format'

const formatter = new Intl.DateTimeFormat('uk-UA', {
  weekday: 'long', day: 'numeric', month: 'long', timeZone,
})

export function formatWorkDay(date: string) {
  return formatter.format(new Date(`${date}T12:00:00Z`))
}

export function groupByDay<T>(items: T[], dateKey: (item: T) => string) {
  const days = new Map<string, T[]>()
  for (const item of items) {
    const key = dateKey(item)
    const group = days.get(key)
    if (group) group.push(item)
    else days.set(key, [item])
  }
  return days
}
