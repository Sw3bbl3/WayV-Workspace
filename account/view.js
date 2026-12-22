// UI primitives for the consumer surfaces. Treat all service content as plain text.
import { readPreferences, requestedMotion } from '/preferences.js'
const prefs = readPreferences()
const params = new URL(location.href).searchParams
const explicit = params.get('lang')
const supported = (l) => ['fr', 'en'].includes(l)
export let lang = supported(explicit)
  ? explicit
  : (prefs.language || navigator.language || 'en').startsWith('fr')
    ? 'fr'
    : 'en'
export function localize(preferred) {
  if (!supported(explicit) && supported(preferred)) lang = preferred
  document.documentElement.lang = lang === 'fr' ? 'fr-CA' : 'en'
}
localize()
if (requestedMotion() === 'reduced') document.documentElement.dataset.motion = 'reduced'
export const t = (en, fr) => (lang === 'fr' ? fr : en)
export const tr = (data, key) => (lang === 'fr' && data[key + '_fr']) || data[key] || ''
export function date(v, withTime = false) {
  if (!v || !Number.isFinite(Date.parse(v))) return '—'
  return new Date(v).toLocaleString(t('en-CA', 'fr-CA'), {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
  })
}
export const id = (k) => document.getElementById(k)
export function h(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false))
  return node
}
export const text = (...content) => h('p', '', ...content)
export const note = (...content) => h('p', 'note', ...content)
export const meta = (content) => h('span', 'meta', content)
export const flow = (...children) => h('div', 'flow', ...children)
export const actions = (...children) => h('div', 'actions', ...children)
export const line = (left, right) => h('div', 'line', left, right)
export const card = (...children) => h('section', 'card', ...children)
export const section = (title, ...children) => h('section', 'stack', h('h2', '', title), ...children)
export const facts = (pairs) =>
  h(
    'dl',
    'facts',
    Object.entries(pairs)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => [h('dt', '', k), h('dd', '', v)]),
  )
export function glyph(name) {
  const span = h('i', 'glyph')
  span.style.maskImage = 'url(/account/icons/' + name + '.svg)'
  span.setAttribute('aria-hidden', 'true')
  return span
}
export function link(title, url, cls = '', newTab = false) {
  const a = h('a', cls, title)
  a.href = url
  if (newTab) {
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  }
  return a
}
export const here = (path, hash = '') => path + '?lang=' + lang + (hash ? '#' + hash : '')
export const account = (tab = 'overview') => here('/account/', tab)
export const openTab = (title, tab, cls = '') => link(title, account(tab), cls)
export const signin = (next = 'overview', create = false) =>
  here(create ? '/account/create/' : '/account/sign-in/') + '&next=' + encodeURIComponent(account(next))
export function btn(title, fn, cls = 'secondary') {
  const b = h('button', cls, title)
  b.type = 'button'
  b.onclick = fn
  return b
}
export function iconButton(name, label, fn) {
  const b = btn(glyph(name), fn, 'icon')
  b.setAttribute('aria-label', label)
  b.title = label
  return b
}
let toastTimer
export function toast(message) {
  clearTimeout(toastTimer)
  id('toast').textContent = message
  toastTimer = setTimeout(() => (id('toast').textContent = ''), 4800)
}
export const alertBox = () => Object.assign(h('p', 'error'), { role: 'alert' })
export function errorText(e) {
  const reason = e?.message || e?.code
  const errors = {
    mfa_required: t(
      'Sign in again with your authenticator code.',
      'Reconnectez-vous avec le code de votre appli d’authentification.',
    ),
    invalid_image: t(
      'Choose a JPEG, PNG or WebP image under 5 MB and 24 megapixels.',
      'Choisissez une image JPEG, PNG ou WebP de moins de 5 Mo et 24 mégapixels.',
    ),
    deleting: t(
      'Your account is closing. Contact WayV for assistance.',
      'Votre compte est en cours de suppression. Communiquez avec WayV pour obtenir de l’aide.',
    ),
    transition_denied: t(
      'This application has changed. Refresh to see its current status.',
      'La demande a changé. Actualisez la page pour voir son état.',
    ),
    session_required: t('Sign in to continue.', 'Connectez-vous pour continuer.'),
    account_suspended: t(
      'Your access has been suspended. Contact WayV for assistance.',
      'Votre accès a été suspendu. Communiquez avec WayV pour obtenir de l’aide.',
    ),
    invalid_invite: t(
      'This invitation is unavailable. Check the code, expiry and account.',
      'Cette invitation est indisponible. Vérifiez le code, l’échéance et le compte.',
    ),
    rate_limited: t(
      'Too many requests. Try again in a few minutes.',
      'Trop de demandes. Réessayez dans quelques minutes.',
    ),
    username_taken: t('That username is already in use.', 'Ce nom d’utilisateur est déjà pris.'),
    terms_changed: t(
      'The terms have changed. Refresh and review the new version.',
      'Les conditions ont changé. Actualisez la page et consultez la nouvelle version.',
    ),
    closed: t('This program is closed.', 'Ce programme est fermé.'),
    capacity: t('This program is full.', 'Ce programme est complet.'),
    invalid_url: t('Enter a valid HTTPS address.', 'Entrez une adresse HTTPS valide.'),
  }
  if (e?.userMessage) return e.userMessage
  if (e?.code === '23505')
    return t(
      'This entry already exists. Check your details.',
      'Cette entrée existe déjà. Vérifiez les renseignements.',
    )
  if (/invitation|invite/.test(reason)) return errors.invalid_invite
  if (/suspended/.test(reason)) return errors.account_suspended
  if (/capacity|full/.test(reason)) return errors.capacity
  if (/closed/.test(reason)) return errors.closed
  if (/rate_limit/.test(reason)) return errors.rate_limited
  if (/username/.test(reason)) return errors.username_taken
  return Object.hasOwn(errors, reason)
    ? errors[reason]
    : t(
        'Couldn’t complete this request. Check your details and try again.',
        'Impossible de traiter la demande. Vérifiez vos renseignements et réessayez.',
      )
}
export async function busy(scope, fn, box) {
  if (scope.hasAttribute('aria-busy')) return
  const controls = [...scope.querySelectorAll('button,input,select,textarea')].filter((x) => !x.disabled)
  if (scope.matches('button')) controls.push(scope)
  if (box) box.textContent = ''
  scope.setAttribute('aria-busy', 'true')
  controls.forEach((c) => (c.disabled = true))
  try {
    return await fn()
  } catch (e) {
    if (box && box.isConnected) {
      box.textContent = errorText(e)
      box.tabIndex = -1
      box.focus()
    } else toast(errorText(e))
  } finally {
    controls.forEach((c) => (c.disabled = false))
    scope.removeAttribute('aria-busy')
  }
}
export const task = (title, fn, cls) => btn(title, (e) => busy(e.currentTarget, fn), cls)
export function field(name, label, value = '', opts = {}) {
  const { kind = 'text', choices, help, ...attrs } = opts
  const control = h(choices ? 'select' : kind === 'textarea' ? 'textarea' : 'input')
  if (choices) for (const [v, txt] of Object.entries(choices)) control.append(new Option(txt, v))
  else if (kind !== 'textarea') control.type = kind
  Object.assign(control, { name, ...attrs })
  if (kind === 'checkbox') control.checked = !!value
  else control.value = value ?? ''
  const container = h(
    'label',
    kind === 'checkbox' ? 'toggle' : 'field',
    kind === 'checkbox' ? [control, h('span', '', label)] : [label, control],
    help && h('small', '', help),
  )
  return container
}
export const check = (name, label, on = false, required = false) =>
  field(name, label, on, { kind: 'checkbox', required })
export function form(save, onSubmit, ...children) {
  const f = h('form', 'flow')
  const error = alertBox()
  const submit = h('button', 'primary', save)
  submit.type = 'submit'
  f.method = 'post'
  f.append(...children.flat().filter(Boolean), error, actions(submit))
  f.onsubmit = (e) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(f))
    for (const key in data) if (typeof data[key] === 'string') data[key] = data[key].trim()
    for (const c of f.elements) if (c.name && c.type === 'checkbox') data[c.name] = c.checked
    busy(f, () => onSubmit(data, e.submitter), error)
  }
  return f
}
export const closeSheet = () => id('sheet').close()
export function sheet(title, ...children) {
  const dialog = id('sheet')
  const head = h('h2', '', title)
  head.id = 'modalTitle'
  dialog.replaceChildren(
    line(head, iconButton('x', t('Close', 'Fermer'), closeSheet)),
    ...children.flat().filter(Boolean),
  )
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
export function confirmAction(title, message, action, fn) {
  const f = form(action, fn, text(message))
  f.querySelector('.actions').prepend(btn(t('Cancel', 'Annuler'), closeSheet))
  f.querySelector('button.primary').classList.add('danger')
  sheet(title, f)
}
