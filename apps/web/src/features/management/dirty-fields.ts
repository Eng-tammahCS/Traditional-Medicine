// PATCH only the controls the operator changed. Sending the complete form can
// silently revert unrelated changes another administrator made meanwhile.
export function dirtyFields<T extends object>(before: T, fields: Partial<T>) {
  const changed: Partial<T> = {}
  for (const key of Object.keys(fields) as (keyof T)[]) {
    if (fields[key] !== before[key]) changed[key] = fields[key]
  }
  return changed
}
