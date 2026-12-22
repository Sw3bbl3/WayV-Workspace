// One first-party cookie. A refusal contains no preferences or unique identifier.
const secure = location.protocol === 'https:'
const preview = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
const name = secure ? '__Host-wayv-preferences' : 'wayv-preview-preferences'
const lifetime = 180 * 86400

export function readPreferences() {
  try {
    const entry = document.cookie.split(/;\s*/).find((item) => item.startsWith(name + '='))
    const raw = entry?.slice(name.length + 1)
    if (raw === 'no') return { accepted: false }
    const match = /^yes\.([a-z]{2,3}(?:-Han[st])?)\.(system|reduced|full)$/.exec(raw)
    if (match) return { accepted: true, language: match[1], motion: match[2] }
  } catch {} // The browser may block cookie access.
  return {}
}

export function writePreferences(accepted, language, motion) {
  if (!secure && !preview) return
  const value = accepted ? 'yes.' + language + '.' + motion : 'no'
  try {
    document.cookie = name + '=' + value + '; Path=/; Max-Age=' + lifetime +
      '; SameSite=Lax' + (secure ? '; Secure' : '')
  } catch {}
}

export function requestedMotion() {
  const mode = new URLSearchParams(location.search).get('motion')
  return mode === 'reduced' || mode === 'full' ? mode : readPreferences().motion || 'system'
}
