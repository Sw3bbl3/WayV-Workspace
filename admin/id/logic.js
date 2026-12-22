// The server independently validates permissions, status and capacity on every change.
const pending = ['submitted', 'under_review', 'waitlisted']
export function decisions(status) {
  if (pending.includes(status))
    return ['under_review', 'waitlisted', 'invited', 'accepted', 'declined', 'expired'].filter(
      (item) => item !== status,
    )
  if (status === 'invited') return ['declined', 'expired']
  if (status === 'accepted') return ['suspended']
  if (status === 'suspended') return ['accepted']
  return []
}
export function commonDecisions(rows) {
  return decisions(rows[0]?.status).filter((key) => rows.every((row) => decisions(row.status).includes(key)))
}
export function invitationState(row) {
  if (row.revoked_at) return 'revoked'
  if (row.uses >= row.max_uses) return 'redeemed'
  if (Date.parse(row.expires_at) <= Date.now()) return 'expired'
  return 'active'
}
export const emailsOf = (raw) => [
  ...new Set(
    raw
      .trim()
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((item) => item.toLowerCase()),
  ),
]
export const dateInput = (time) => {
  if (!time) return ''
  const value = new Date(time)
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const iso = (value) => (value ? new Date(value).toISOString() : null)
export async function batch(rows, perform, stillActive) {
  const successes = [],
    failures = []
  for (const row of rows) {
    if (!stillActive()) break
    try {
      successes.push({ row, result: await perform(row) })
    } catch (error) {
      failures.push({ row, error })
      // Avoid sending additional requests when a session or network fails.
      if (
        ['mfa_required', 'forbidden', 'rate_limited', 'unauthorized'].includes(error.message) ||
        error instanceof TypeError
      )
        break
    }
  }
  return { successes, failures, unattempted: rows.length - successes.length - failures.length }
}
