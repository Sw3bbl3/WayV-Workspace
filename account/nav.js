// Defer the Auth client until the tab has a session. Ordinary visitors keep
// the existing anonymous submission path and do not need account storage.
import { requestedMotion } from '/preferences.js'
const root = document.documentElement
const toggle = document.getElementById('wayv-toggle')
const panel = document.getElementById('wayv-links')
const callout = document.querySelector('.wayv-programs')
const wrapper = toggle.parentElement
const burger = document.querySelector('header .menu')
let member = false
let version = 0
const language = () => (root.lang.startsWith('fr') ? 'fr' : 'en')
const t = (en, fr) => (language() === 'fr' ? fr : en)
function url(path, fragment = '') {
  const q = new URLSearchParams({ lang: language() })
  if (requestedMotion() === 'reduced') q.set('motion', 'reduced')
  return path + '?' + q + (fragment ? '#' + fragment : '')
}
function render() {
  const label = member ? t('Account', 'Compte') : t('Sign in', 'Connexion')
  wrapper.lang = language()
  wrapper.dir = 'ltr'
  toggle.setAttribute('aria-label', label)
  toggle.querySelector('span').textContent = label
  const entry = (title, path, tab) => {
    const a = document.createElement('a')
    a.textContent = title
    a.href = url(path, tab)
    return a
  }
  const early = t('Get early access', 'Accès anticipé')
  const dev = t('Developer Program', 'Programme de développement')
  if (callout) {
    callout.lang = language()
    callout.dir = 'ltr'
    callout.querySelector('h2').textContent = t(
      'Test Aurora or build for it.',
      'Testez Aurora ou créez des applis.',
    )
    const [earlyLink, devLink] = callout.querySelectorAll('a')
    earlyLink.href = url('/early-access/')
    devLink.href = url('/developers/')
    earlyLink.textContent = early
    devLink.textContent = dev
  }
  const heading = document.createElement('strong')
  heading.textContent = 'WayV ID'
  panel.replaceChildren(heading)
  if (member) {
    panel.append(
      entry(t('My account', 'Mon compte'), '/account/'),
      entry(t('My programs', 'Mes programmes'), '/account/', 'programs'),
    )
  } else {
    panel.append(
      entry(t('Sign in', 'Se connecter'), '/account/sign-in/'),
      entry(t('Create WayV ID', 'Créer un WayV ID'), '/account/create/'),
    )
  }
  panel.append(entry(early, '/early-access/'), entry(dev, '/developers/'))
  if (member) {
    const signout = document.createElement('button')
    signout.type = 'button'
    signout.textContent = t('Sign out', 'Déconnexion')
    signout.onclick = async () => {
      signout.disabled = true
      try {
        const { signOut } = await import('./client.js')
        await signOut()
        version++
        member = false
        close()
        render()
        toggle.focus()
      } catch {
        signout.disabled = false
        signout.textContent = t('Retry sign-out', 'Réessayer la déconnexion')
      }
    }
    panel.append(signout)
  }
}
function close() {
  panel.hidden = true
  toggle.setAttribute('aria-expanded', 'false')
}
toggle.onclick = () => {
  if (!panel.hidden) return close()
  if (burger?.getAttribute('aria-expanded') === 'true') burger.click()
  panel.hidden = false
  toggle.setAttribute('aria-expanded', 'true')
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !panel.hidden) {
    close()
    toggle.focus()
  }
})
document.addEventListener('click', (e) => {
  if (!wrapper.contains(e.target) || e.target.closest('#wayv-links a')) close()
})
document.addEventListener('focusin', (e) => {
  if (!wrapper.contains(e.target)) close()
})
new MutationObserver(render).observe(root, { attributes: true, attributeFilter: ['lang'] })
async function refresh() {
  const seq = ++version
  let hasAccount = false
  try {
    if (sessionStorage.getItem('wayv-id-v1')) {
      const { supa } = await import('./config.js')
      const result = await supa.auth.getUser()
      hasAccount = Boolean(result.data.user)
    }
  } catch {}
  if (seq === version && member !== hasAccount) {
    member = hasAccount
    render()
  }
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    close()
    refresh()
  }
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh()
})
render()
refresh()
