export function getTimestampMs(isoString) {
  if (!isoString) return 0
  const parsed = Date.parse(isoString)
  return Number.isNaN(parsed) ? 0 : parsed
}

export function isIncomingNewerOrEqual(existingRow, incomingRow) {
  if (!existingRow) return true
  if (!incomingRow) return false
  const existingMs = getTimestampMs(existingRow.updated_at ?? existingRow.created_at)
  const incomingMs = getTimestampMs(incomingRow.updated_at ?? incomingRow.created_at)
  return incomingMs >= existingMs
}

export function mergeRowByUpdatedAt(list, incomingRow, sortFn) {
  if (!incomingRow?.id) return list
  const idx = list.findIndex((item) => item.id === incomingRow.id)
  let next
  if (idx === -1) {
    next = [...list, incomingRow]
  } else {
    if (!isIncomingNewerOrEqual(list[idx], incomingRow)) {
      return list
    }
    next = list.map((item, i) => (i === idx ? { ...item, ...incomingRow } : item))
  }
  return typeof sortFn === 'function' ? next.sort(sortFn) : next
}

export function removeRowById(list, id) {
  if (!id) return list
  return list.filter((item) => item.id !== id)
}
