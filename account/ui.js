import { api, auth, signOut } from './client.js'
import {
  lang,
  t,
  localize,
  id,
  h,
  text,
  note,
  flow,
  line,
  actions,
  card,
  glyph,
  btn,
  iconButton,
  task,
  form,
  check,
  link,
  openTab,
  here,
  signin,
  closeSheet,
  errorText,
  toast,
} from './view.js'
import { programs, developer, landing } from './programs.js'
import { overview, profile, devices, privacy, support, inbox, downloads, protection } from './panels.js'

const area = document.body.dataset.area
const main = id('main')
const accountArea = area === 'account'
const publicId = accountArea && new URL(location.href).searchParams.get('profile')
const tabs = () => ({
  overview: [t('Overview', 'Aperçu'), 'house', overview],
  profile: [t('Profile', 'Profil'), 'user-round', profile],
  security: [t('Security', 'Sécurité'), 'shield-check', protection],
  privacy: [t('Privacy', 'Confidentialité'), 'lock-keyhole', privacy],
  devices: [t('Devices', 'Appareils'), 'laptop-minimal', devices],
  programs: [t('Programs', 'Programmes'), 'orbit', programs],
  downloads: [t('Downloads', 'Téléchargements'), 'download', downloads],
  developer: [t('Developer', 'Développement'), 'code-xml', developer],
  notifications: [t('Notifications', 'Notifications'), 'bell', inbox],
  feedback: [t('Feedback & help', 'Commentaires et aide'), 'life-buoy', support],
})
const isDark = matchMedia('(prefers-color-scheme:dark)')
let theme = isDark.matches ? 'dark' : 'light'
let ctx = null,
  generation = 0
function current() {
  const key = location.hash.slice(1)
  return Object.hasOwn(tabs(), key) ? key : 'overview'
}
// Keep invitation secrets out of logs, persistent storage, history and sign-in redirects.
function consumeFragment() {
  if (!accountArea || !location.hash.startsWith('#invite=')) return ''
  const code = new URLSearchParams(location.hash.slice(1)).get('invite') || ''
  history.replaceState(null, '', location.pathname + location.search + '#programs')
  return code.slice(0, 256)
}
function switchLanguage() {
  const next = t('fr', 'en')
  const url = new URL(location.href)
  url.searchParams.set('lang', next)
  location.assign(url)
}
function logout() {
  return task(
    [glyph('log-out'), t('Sign out', 'Déconnexion')],
    async () => {
      await signOut()
      location.replace(here('/account/sign-in/'))
    },
    'plain',
  )
}
function chrome(user) {
  const label = 'WayV ID'
  const mark = h('img', 'logo')
  mark.src = '/assets/brand/wayv-wordmark.svg'
  mark.alt = 'WayV'
  const themeButton = iconButton(
    theme === 'dark' ? 'sun' : 'moon',
    theme === 'dark' ? t('Light mode', 'Mode clair') : t('Dark mode', 'Mode sombre'),
    () => {
      theme = theme === 'dark' ? 'light' : 'dark'
      document.documentElement.dataset.theme = theme
      const label = theme === 'dark' ? t('Light mode', 'Mode clair') : t('Dark mode', 'Mode sombre')
      themeButton.title = label
      themeButton.setAttribute('aria-label', label)
      themeButton.replaceChildren(glyph(theme === 'dark' ? 'sun' : 'moon'))
    },
  )
  themeButton.id = 'mode'
  document.documentElement.dataset.theme = theme
  const langButton = btn(t('FR', 'EN'), switchLanguage, 'icon')
  langButton.lang = t('fr', 'en')
  langButton.setAttribute('aria-label', t('FR · Français', 'EN · English'))
  id('skip').textContent = t('Skip to content', 'Aller au contenu')
  const brand = link([mark, h('span', '', 'ID')], here('/'), 'wordmark')
  const tools = actions(
    langButton,
    themeButton,
    user
      ? accountArea && !publicId
        ? logout()
        : openTab(t('My account', 'Mon compte'), 'overview', 'secondary')
      : link(
          t('Sign in', 'Connexion'),
          signin(area === 'developers' ? 'developer' : accountArea ? current() : 'programs'),
          'plain',
        ),
  )
  id('bar').replaceChildren(h('div', 'bound toolbar', brand, tools))
  id('foot').replaceChildren(
    h(
      'div',
      'bound footer',
      h('span', '', label),
      actions(
        link(t('Early Access', 'Accès anticipé'), here('/early-access/')),
        link(t('Developers', 'Développement'), here('/developers/')),
        link(t('Privacy', 'Confidentialité'), here('/privacy/')),
        link(t('Terms', 'Conditions'), here('/terms/')),
        link(t('Contact', 'Contact'), here('/contact/')),
      ),
    ),
  )
}
function enroll(user) {
  return h(
    'div',
    'narrow',
    h('h1', '', t('Finish creating your WayV ID', 'Terminer la création de votre WayV ID')),
    text(user.email),
    card(
      form(
        t('Create WayV ID', 'Créer un WayV ID'),
        async (data) => {
          await api('enroll', { ...data, language: lang })
          await update(t('Welcome to WayV.', 'Bienvenue chez WayV.'))
        },
        check(
          'terms',
          [
            t('I accept the ', 'J’accepte les '),
            link(t('terms of use', 'conditions d’utilisation'), here('/terms/'), '', true),
          ],
          false,
          true,
        ),
        check(
          'privacy',
          [
            t('I have read the ', 'J’ai lu l’'),
            link(t('privacy notice', 'avis de confidentialité'), here('/privacy/'), '', true),
          ],
          false,
          true,
        ),
        check(
          'founder',
          t(
            'Request a Founding Member number if eligible (optional)',
            'Demander un numéro de membre fondateur si admissible (facultatif)',
          ),
        ),
        note(
          t(
            'You can choose communication preferences later in Privacy.',
            'Vous pourrez choisir vos préférences de communication plus tard dans Confidentialité.',
          ),
        ),
      ),
    ),
  )
}
function signInNotice(invite) {
  const tab = current()
  return h(
    'div',
    'narrow',
    h('h1', '', t('Sign in to WayV ID', 'Connectez-vous à WayV ID')),
    text(
      invite
        ? t(
            'Sign in and reopen the invitation in this tab, or copy your invitation code now and enter it in Programs. Keep the code private.',
            'Après la connexion, rouvrez l’invitation dans cet onglet. Vous pouvez aussi copier votre code maintenant et le saisir dans Programmes. Gardez ce code confidentiel.',
          )
        : t(
            'Manage your account, applications and downloads.',
            'Gérez votre compte, vos demandes et vos téléchargements.',
          ),
    ),
    invite &&
      navigator.clipboard &&
      task(
        t('Copy invitation code', 'Copier le code d’invitation'),
        async () => {
          await navigator.clipboard.writeText(invite)
          toast(t('Invitation code copied.', 'Code d’invitation copié.'))
        },
        'plain',
      ),
    actions(
      link(t('Sign in', 'Se connecter'), signin(tab), 'primary'),
      link(t('Create WayV ID', 'Créer un WayV ID'), signin(tab, true), 'secondary'),
    ),
  )
}
function dashboard(token) {
  const tab = current()
  const nav = h('nav', 'sidenav')
  nav.setAttribute('aria-label', t('Account', 'Compte'))
  for (const [key, [label, icon]] of Object.entries(tabs())) {
    const unread = key === 'notifications' && ctx.me.notifications.filter((n) => !n.read_at).length
    const linkEl = openTab([glyph(icon), label, unread > 0 && h('span', 'counter', unread)], key, 'tab')
    if (key === tab) linkEl.setAttribute('aria-current', 'page')
    nav.append(linkEl)
  }
  const [title, , panel] = tabs()[tab]
  document.title = title + ' · WayV ID'
  const menu = h(
    'details',
    'compactmenu',
    h('summary', '', glyph('menu'), t('Account menu', 'Menu du compte')),
    nav.cloneNode(true),
  )
  const top =
    tab !== 'overview' &&
    line(
      h('h1', '', title),
      iconButton('refresh-cw', t('Refresh', 'Actualiser'), () => update()),
    )
  return h('div', 'layout', h('aside', '', nav), h('div', 'content', menu, top, panel(ctx, token)))
}
function publicProfile(info) {
  document.title = t('Public profile', 'Profil public') + ' · WayV ID'
  if (!info)
    return h(
      'div',
      'narrow',
      h('h1', '', t('Profile unavailable', 'Profil indisponible')),
      text(t('This profile is private or could not be found.', 'Ce profil est privé ou introuvable.')),
    )
  return h(
    'div',
    'narrow',
    card(
      h('span', 'meta', t('Public profile', 'Profil public')),
      h('h1', '', info.display_name || info.username || publicId),
      info.username && text('@' + info.username),
      note(publicId),
      info.founder_number &&
        h('span', 'badge', t('Founding Member', 'Membre fondateur') + ' № ' + info.founder_number),
    ),
  )
}
function display(token = '', focus = false) {
  closeSheet()
  const { user, me, catalog } = ctx
  chrome(user)
  let body
  if (!accountArea) {
    document.title =
      (area === 'developers'
        ? t('Developer Program', 'Programme de développement')
        : t('Early Access', 'Accès anticipé')) + ' · WayV ID'
    body = landing(area, user, catalog)
  } else if (publicId) body = publicProfile(ctx.summary)
  else if (!user) body = signInNotice(token)
  else if (!me.profile) body = enroll(user)
  else body = dashboard(token)
  main.replaceChildren(body)
  if (focus) main.focus({ preventScroll: true })
}
async function update(message, token = '', focus = false) {
  const seq = ++generation
  const previous = ctx?.user
  try {
    const user = await auth()
    if (seq !== generation) return
    if (previous && previous.id !== user?.id) {
      ctx = null
      main.replaceChildren()
      closeSheet()
    }
    const [catalog, me, summary] = await Promise.all([
      publicId ? [] : api('catalog'),
      accountArea && user && !publicId ? api('me') : null,
      publicId && /^WY-[0-9A-F]{16}$/.test(publicId) ? api('public_profile', { public_id: publicId }) : null,
    ])
    if (seq !== generation) return
    localize(me?.profile?.language)
    ctx = { user, me, catalog, summary, update }
    display(token, focus)
    if (message) toast(message)
  } catch (error) {
    if (seq !== generation) return
    ctx = null
    closeSheet()
    chrome(previous)
    const signedOut = ['session_required', 'mfa_required'].includes(error.message)
    main.replaceChildren(
      h(
        'div',
        'narrow',
        h('h1', '', 'WayV ID'),
        text(errorText(error)),
        actions(
          signedOut
            ? link(t('Sign in', 'Connexion'), signin(current()), 'primary')
            : btn(t('Retry', 'Réessayer'), () => update()),
          link(t('Contact WayV', 'Contacter WayV'), here('/contact/')),
          !previous && logout(),
        ),
      ),
    )
  }
}
id('sheet').addEventListener('close', () => {
  if (!id('sheet').open) id('sheet').replaceChildren()
})
id('skip').onclick = (e) => {
  e.preventDefault()
  main.focus()
}
window.addEventListener('hashchange', () => {
  const token = consumeFragment()
  if (ctx) display(token, true)
  else update(null, token, true)
  window.scrollTo(0, 0)
})
main.addEventListener('click', (e) => {
  const target = e.target.closest('a[aria-current="page"]')
  if (target) {
    e.preventDefault()
    main.querySelector('details.compactmenu')?.removeAttribute('open')
    main.focus()
  }
})
window.addEventListener('pagehide', () => {
  generation++
  ctx = null
  closeSheet()
  main.replaceChildren()
  id('bar').replaceChildren()
  id('toast').replaceChildren()
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) update()
})
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !ctx) return
  try {
    const uid = ctx.user?.id
    if (uid !== (await auth())?.id) await update()
  } catch {
    await update()
  }
})
const code = consumeFragment()
chrome(null)
update(null, code)
