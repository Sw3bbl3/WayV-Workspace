import { t, label, lang, date, failure } from './i18n.js'
export const $ = (id) => document.getElementById(id)
export const node = (tag, cls, ...children) => {
  const target = document.createElement(tag)
  if (cls) target.className = cls
  target.append(...children.filter((x) => x !== undefined && x !== null))
  return target
}
export const div = (cls, ...parts) => node('div', cls, ...parts)
export const row = (...parts) => div('row', ...parts)
export const stack = (...parts) => div('stack', ...parts)
export const muted = (text) => node('p', '', text)
export const small = (text) => node('small', '', text)
export const heading = (text) => node('h2', '', text)
export const panel = (title, ...parts) => node('section', 'panel', heading(title), ...parts)
export const action = (text, fn, cls = '') => {
  const b = node('button', cls, text)
  b.type = 'button'
  b.onclick = fn
  return b
}
export function icon(name) {
  const i = node('i')
  i.setAttribute('aria-hidden', 'true')
  i.style.setProperty('--icon', 'url("/assets/icons/' + name + '.svg")')
  return i
}
export function iconButton(name, text, fn) {
  const b = action(icon(name), fn, 'icon')
  b.title = text
  b.setAttribute('aria-label', text)
  return b
}
export function link(name, href, cls = 'button') {
  const a = node('a', cls, name)
  a.href = href
  return a
}
export const option = (value, text = label(value)) => new Option(text, value)
export function select(name, options, current) {
  const control = node(
    'select',
    '',
    ...options.map((item) => (typeof item === 'string' ? option(item) : item)),
  )
  control.setAttribute('aria-label', name)
  if (current != null) control.value = current
  return control
}
export function field(key, val = '', options = {}) {
  const { type = 'text', title = label(key), hint, choices, ...attrs } = options
  const input = choices ? select(title, choices, val) : node(type === 'textarea' ? 'textarea' : 'input')
  if (!choices) {
    if (type !== 'textarea') input.type = type
    if (type === 'checkbox') input.checked = !!val
    else input.value = val ?? ''
  }
  Object.assign(input, { name: key, ...attrs })
  const name = title + (attrs.required ? ' *' : '')
  return type === 'checkbox'
    ? node('label', 'check', input, name)
    : node('label', '', name, input, hint ? small(hint) : null)
}
export const val = (form, key) => form.elements.namedItem(key).value.trim()
export const checked = (form, key) => form.elements.namedItem(key).checked
export const pair = (key, obj, attrs) =>
  div(
    'grid',
    field(key, obj[key], { ...attrs, title: label(key) + t(' · English', ' · Anglais') }),
    field(key + '_fr', obj[key + '_fr'], { ...attrs, title: label(key) + t(' · French', ' · Français') }),
  )
export function badge(key) {
  const kind = ['approved', 'active', 'published', 'accepted', 'redeemed'].includes(key)
    ? 'success'
    : ['suspended', 'revoked', 'declined', 'withdrawn', 'expired'].includes(key)
      ? 'danger'
      : ''
  return node('span', 'badge ' + kind, label(key))
}
export const asText = (value) =>
  typeof value === 'boolean'
    ? value
      ? t('Yes', 'Oui')
      : t('No', 'Non')
    : Array.isArray(value)
      ? value.join(' · ')
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value)
export function facts(entries) {
  const dl = node('dl')
  for (const [name, value] of entries) {
    if (value === '' || value == null || (Array.isArray(value) && !value.length)) continue
    dl.append(node('dt', '', name), node('dd', '', value instanceof Node ? value : asText(value)))
  }
  return dl
}
export const fieldsOf = (data, keys) =>
  facts(
    keys.map((key) => {
      const value = data[key]
      const display =
        value && (key.endsWith('_at') || key === 'release_date')
          ? date(value)
          : value && ['status', 'kind', 'mode', 'channel', 'decision', 'category', 'visibility'].includes(key)
            ? label(value)
            : value
      return [label(key), display]
    }),
  )
export const group = (name, ...parts) => node('details', '', node('summary', '', name), ...parts)
export const section = (name, ...parts) => node('fieldset', '', node('legend', '', name), ...parts)
export const editor = $('editor')
const confirmation = $('confirm')
export function popup(title, ...content) {
  const h = heading(title)
  h.id = 'dialog-title'
  editor.replaceChildren(
    stack(
      div(
        'split',
        h,
        iconButton('x', t('Close', 'Fermer'), () => editor.close()),
      ),
      ...content,
    ),
  )
  if (!editor.open) editor.showModal()
  editor.scrollTop = 0
  h.tabIndex = -1
  h.focus({ preventScroll: true })
}
editor.addEventListener('close', () => {
  if (!editor.open) editor.replaceChildren()
})
export function ask(message, text = t('Confirm', 'Confirmer')) {
  return new Promise((resolve) => {
    const h = heading(t('Confirm change', 'Confirmer la modification'))
    h.id = 'confirm-title'
    const yes = action(text, () => confirmation.close('yes'), 'primary')
    const cancel = action(t('Cancel', 'Annuler'), () => confirmation.close('no'))
    confirmation.returnValue = ''
    confirmation.replaceChildren(stack(h, muted(message), div('actions', cancel, yes)))
    confirmation.onclose = () => {
      confirmation.replaceChildren()
      resolve(confirmation.returnValue === 'yes')
    }
    confirmation.showModal()
    cancel.focus()
  })
}
export function errorText(message = '') {
  const p = muted(message)
  p.setAttribute('role', 'alert')
  return p
}
export function form(title, content, submit) {
  const alert = errorText()
  const b = node('button', 'primary', title)
  const form = node('form', '', ...content, alert, div('actions', b))
  form.method = 'post'
  form.autocomplete = 'off'
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (form.hasAttribute('aria-busy')) return
    alert.textContent = ''
    form.setAttribute('aria-busy', 'true')
    b.disabled = true
    try {
      await submit(form, alert)
    } catch (error) {
      alert.textContent = failure(error)
    } finally {
      b.disabled = false
      form.removeAttribute('aria-busy')
      if (alert.textContent && alert.isConnected) alert.scrollIntoView({ block: 'nearest' })
    }
  }
  return form
}
export function dateHint() {
  return small(t('All dates use your local time.', 'Les dates sont affichées selon votre heure locale.'))
}
export function results(title, { successes, failures, unattempted }, display) {
  const secret = successes.filter((x) => x.result.code)
  const contents = [
    muted(t('Completed', 'Opérations réussies') + ' · ' + successes.length),
    ...failures.map(({ row, error }) => errorText(display(row) + ' — ' + failure(error))),
    unattempted ? muted(t('Skipped', 'Opérations ignorées') + ' · ' + unattempted) : null,
  ]
  if (secret.length) {
    const links = secret
      .map(
        ({ row, result }) =>
          display(row) +
          '\n' +
          new URL('/account/?lang=' + lang + '#invite=' + encodeURIComponent(result.code), location.origin)
            .href,
      )
      .join('\n\n')
    const box = field('links', links, {
      type: 'textarea',
      readOnly: true,
      title: t('Private invitation links', 'Liens d’invitation privés'),
    })
    const copy = action(t('Copy links', 'Copier les liens'), async () => {
      try {
        await navigator.clipboard.writeText(links)
        copy.textContent = t('Copied', 'Copié')
      } catch {
        box.querySelector('textarea').select()
      }
    })
    contents.push(
      muted(
        t(
          'Save the links now. They disappear when you close this window. Share each link privately with its intended recipient.',
          'Conservez les liens maintenant. Ils disparaîtront à la fermeture de cette fenêtre. Transmettez chaque lien en privé à son destinataire.',
        ),
      ),
      box,
      row(copy),
    )
  }
  popup(title, ...contents)
}
