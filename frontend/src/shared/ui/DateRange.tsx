export interface DateRangeValue { from: string; to: string }

export function DateRange({ value, change }: { value: DateRangeValue; change: (range: DateRangeValue) => void }) {
  return <div className="field-pair">
    <label>Від дати<input type="date" value={value.from} onChange={(event) => change({ ...value, from: event.target.value })} /></label>
    <label>До дати<input type="date" value={value.to} onChange={(event) => change({ ...value, to: event.target.value })} /></label>
  </div>
}

export function rangeQuery({ from, to }: DateRangeValue) {
  return from && to && from <= to ? new URLSearchParams({ date_from: from, date_to: to }) : null
}
