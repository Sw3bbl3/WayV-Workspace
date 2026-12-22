import { api, auth, signOut } from '/account/client.js'
import { t, lang, label, local, number, date, failure } from './i18n.js'
import {
  $,
  node,
  row,
  div,
  stack,
  muted,
  small,
  heading,
  panel,
  iconButton,
  icon,
  link,
  action,
  option,
  select,
  field,
  editor,
  errorText,
  group,
  ask,
} from './components.js'
import { commonDecisions } from './logic.js'
import { openRow, itemSummary, reviewForm } from './review.js'
import { programForm, inviteForm, releaseForm, announcement, settings } from './manage.js'

const sections = [
  ['overview', 'panels-top-left'],
  ['users', 'key-round'],
  ['applications', 'clipboard-check'],
  ['memberships', 'check', 'applications'],
  ['invitations', 'ticket', 'invitations'],
  ['devices', 'cpu', 'hardware'],
  ['developers', 'code-xml'],
  ['feedback', 'life-buoy'],
  ['programs', 'layout-grid'],
  ['releases', 'download'],
  ['announce', 'bell'],
  ['audit', 'shield-check'],
  ['settings', 'circuit-board'],
]
const options = {
  users: ['active', 'suspended', 'deleting'],
  applications: [
    'submitted',
    'under_review',
    'waitlisted',
    'invited',
    'accepted',
    'declined',
    'suspended',
    'expired',
    'withdrawn',
  ],
  developers: ['registered', 'approved', 'revoked'],
  invitations: ['active', 'used', 'expired', 'revoked'],
  memberships: ['active', 'suspended', 'withdrawn'],
  releases: ['draft', 'published', 'withdrawn'],
  feedback: ['open', 'closed'],
}
const subtitle = {
  applications: t(
    'Filter by experience or equipment. Select multiple applications on this page to make a shared decision.',
    'Filtrez par expérience ou équipement. Sélectionnez des candidatures sur cette page pour prendre une décision commune.',
  ),
  programs: t(
    'Manage enrollment windows, questions, eligibility and terms.',
    'Gérez les périodes d’inscription, les questions, l’admissibilité et les conditions.',
  ),
  invitations: t(
    'Review expiration dates, use limits and redemption history.',
    'Consultez les dates d’expiration, les limites et l’historique d’utilisation.',
  ),
  developers: t(
    'Organization verification, developer approval and SDK access are separate decisions.',
    'La vérification de l’organisation, l’approbation et l’accès au SDK sont des décisions distinctes.',
  ),
  releases: t(
    'Control access to private files and schedule new versions.',
    'Gérez l’accès aux fichiers privés et planifiez les nouvelles versions.',
  ),
  audit: t(
    'Review administrative actions in chronological order, newest first.',
    'Consultez les actions administratives, de la plus récente à la plus ancienne.',
  ),
}
let identity,
  overview,
  programs = [],
  epoch = 0,
  current,
  visibleTabs = [],
  locked = true
const access = (key) => overview?.permissions?.includes(key)
const program = (id) => local(programs.find((x) => x.id === id) || {}, 'name') || id
const programChoices = () => programs.map((p) => option(p.id, program(p.id)))
const home = '/account/?lang=' + lang
const signin = '/account/sign-in/?next=admin&lang=' + lang
const workspace = $('workspace')
document.documentElement.lang = lang
$('skip').textContent = t('Skip to content', 'Aller au contenu')
$('skip').onclick = (e) => {
  e.preventDefault()
  $('page').focus()
}
document.querySelector('.wordmark').href = home
$('navigation').setAttribute('aria-label', 'Administration')
if (matchMedia('(prefers-color-scheme:dark)').matches) document.documentElement.classList.add('dark')
function tools() {
  const dark = document.documentElement.classList.contains('dark')
  const other = link(t('FR', 'EN'), '?lang=' + t('fr', 'en') + (current ? '#' + current : ''), 'button')
  other.lang = t('fr', 'en')
  other.setAttribute('aria-label', t('FR · Français', 'EN · English'))
  $('tools').replaceChildren(
    other,
    iconButton(
      dark ? 'sun' : 'moon',
      dark ? t('Light mode', 'Mode clair') : t('Dark mode', 'Mode sombre'),
      () => {
        document.documentElement.classList.toggle('dark')
        tools()
      },
    ),
  )
  if (identity)
    $('tools').append(
      iconButton('log-out', t('Sign out', 'Déconnexion'), async () => {
        if (!(await ask(t('End this session?', 'Fermer cette session ?'), t('Sign out', 'Déconnexion'))))
          return
        gate(t('Signing out…', 'Déconnexion…'))
        try {
          await signOut()
          location.replace(signin)
        } catch {
          gate(
            t('Sign-out failed. Retry before leaving.', 'Déconnexion impossible. Réessayez avant de partir.'),
            true,
          )
        }
      }),
    )
}
function gate(message, retry = false) {
  epoch++
  locked = true
  overview = null
  programs = []
  visibleTabs = []
  $('confirm').close('no')
  editor.close()
  editor.replaceChildren()
  $('shell').hidden = true
  for (const id of ['navigation', 'notice', 'heading', 'workspace']) $(id).replaceChildren()
  $('gate').hidden = false
  const mark = $('gate').querySelector('img')
  $('gate').replaceChildren(mark, node('h1', '', 'WayV ID'), muted(message))
  if (retry) $('gate').append(action(t('Try again', 'Réessayer'), start))
  tools()
}
function deny(error) {
  if (error?.message === 'enrollment_required') {
    gate(
      t(
        'Finish setting up your WayV ID and authenticator before opening administration.',
        'Terminez la configuration de votre WayV ID et de votre application d’authentification avant d’accéder à l’administration.',
      ),
      true,
    )
    $('gate').append(
      link(t('Finish setup', 'Terminer la configuration'), home + '#security', 'button primary'),
    )
    return
  }
  const mfa = error?.message === 'mfa_required'
  const denied = [
    'forbidden',
    'unauthorized',
    'not_admin',
    'profile_required',
    'suspended',
    'not_enrolled',
    'inactive',
    'access_denied',
    'deleting',
  ].includes(error?.message)
  const message = mfa
    ? t(
        'Set up your authenticator in Account security before opening administration.',
        'Configurez votre application d’authentification dans Sécurité du compte avant d’accéder à l’administration.',
      )
    : denied
      ? t('An active WayV staff role is required.', 'Un rôle actif dans l’équipe WayV est requis.')
      : failure(error)
  gate(message, true)
  $('gate').append(
    link(
      mfa ? t('Account security', 'Sécurité du compte') : t('My account', 'Mon compte'),
      home + (mfa ? '#security' : ''),
    ),
  )
}
async function ensureUser() {
  const signedIn = await auth()
  if (!identity || identity.id !== signedIn?.id) {
    gate(t('Session changed. Sign in again.', 'La session a changé. Reconnectez-vous.'), true)
    throw new Error('unauthorized')
  }
}
async function start() {
  identity = null
  gate(t('Checking access…', 'Vérification de l’accès…'))
  if (window.top !== window.self || !window.isSecureContext) {
    gate(t('Open this page in its own secure tab.', 'Ouvrez cette page dans un onglet sécurisé distinct.'))
    return
  }
  const id = epoch
  try {
    const user = await auth()
    if (id !== epoch) return
    if (!user) {
      gate(t('Sign in with your WayV staff account.', 'Connectez-vous avec votre compte du personnel WayV.'))
      $('gate').append(link(t('Sign in', 'Se connecter'), signin, 'button primary'))
      return
    }
    identity = user
    const snapshot = await api('admin_overview', {})
    if (id !== epoch) return
    if (!snapshot?.permissions?.includes('overview')) throw new Error('forbidden')
    const list = []
    let total
    do {
      const page = await api('admin_list', { resource: 'programs', offset: list.length, limit: 100 })
      if (id !== epoch) return
      total = page.total
      list.push(...page.items)
      if (!page.items.length) break
    } while (list.length < total)
    overview = snapshot
    programs = list
    visibleTabs = sections.filter(([key, , permission]) => access(permission || key))
    locked = false
    $('gate').hidden = true
    $('shell').hidden = false
    route()
  } catch (error) {
    if (id !== epoch) return
    if (error?.message === 'mfa_required') {
      try {
        const me = await api('me')
        if (id !== epoch) return
        if (!me.permissions?.includes('overview')) return deny(new Error('access_denied'))
      } catch {
        // Keep the gate closed if Supabase still requires a challenge.
      }
    }
    if (id === epoch) deny(error)
  }
}
function navigation() {
  tools()
  const entries = visibleTabs.map(([key, name]) => {
    const linkNode = link(label(key), '#' + key, '')
    const symbol = icon(name)
    if (['ticket', 'download', 'shield-check', 'bell', 'code-xml', 'life-buoy'].includes(name))
      symbol.style.setProperty('--icon', 'url("/account/icons/' + name + '.svg")')
    linkNode.prepend(symbol)
    if (current === key) linkNode.setAttribute('aria-current', 'page')
    return linkNode
  })
  const menu = select(
    t('Section', 'Rubrique'),
    visibleTabs.map(([key]) => key),
    current,
  )
  menu.onchange = () => {
    location.hash = menu.value
  }
  $('navigation').replaceChildren(node('p', '', overview.roles.map(label).join(' · ')), menu, ...entries)
}
function trend(records) {
  if (!records.length) return muted(t('No registration history yet.', 'Aucun historique d’inscription.'))
  const byDay = new Map(records.map((r) => [r.day, r.count]))
  const end = Date.parse(overview.today || new Date().toISOString().slice(0, 10))
  const points = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(end - (29 - i) * 86400000).toISOString().slice(0, 10)
    return { day, count: byDay.get(day) || 0 }
  })
  const max = Math.max(1, ...points.map((p) => p.count))
  const graph = div('graph'),
    first = points[0].day,
    last = points.at(-1).day
  const details = group(t('Daily totals (UTC)', 'Totaux quotidiens (UTC)'), node('div', 'box'))
  const info = small(
    t('Use the arrow keys to explore days.', 'Utilisez les flèches pour parcourir les jours.'),
  )
  graph.setAttribute('role', 'group')
  graph.setAttribute('aria-label', t('Daily registrations, UTC', 'Inscriptions par jour, UTC'))
  graph.onkeydown = (event) => {
    const target = {
      ArrowLeft: event.target.previousElementSibling,
      ArrowRight: event.target.nextElementSibling,
      Home: graph.firstElementChild,
      End: graph.lastElementChild,
    }[event.key]
    if (target instanceof HTMLElement) {
      event.preventDefault()
      target.focus()
    }
  }
  const hint = info.textContent
  for (const { day, count } of points) {
    const text = day + ' · ' + number(count)
    const bar = node('span', '', node('b'))
    bar.tabIndex = day === last ? 0 : -1
    bar.firstChild.style.height = (count / max) * 100 + '%'
    bar.title = text
    bar.setAttribute('role', 'img')
    bar.setAttribute('aria-label', text)
    bar.onmouseenter = bar.onclick = () => (info.textContent = text)
    bar.onfocus = () => {
      const prior = graph.querySelector('[tabindex="0"]')
      if (prior) prior.tabIndex = -1
      bar.tabIndex = 0
      info.textContent = text
    }
    bar.onblur = bar.onmouseleave = () => (info.textContent = hint)
    graph.append(bar)
    details.lastChild.append(muted(text))
  }
  return stack(graph, div('split', small(first), small(last)), info, details)
}
function overviewPage() {
  const data = overview
  const acceptance = data.invitations
    ? Math.round((100 * data.invitations_accepted) / data.invitations) + '%'
    : '—'
  const metrics = [
    [data.verified, t('Verified accounts', 'Comptes vérifiés')],
    [data.new_7d, t('New in 7 days', 'Nouveaux en 7 jours')],
    [data.memberships, t('Active memberships', 'Adhésions actives')],
    [data.pending, t('Applications pending', 'Candidatures en attente')],
    [data.developers, t('Developer registrations', 'Inscriptions développeur')],
    [data.feedback, t('Feedback & support', 'Commentaires et assistance')],
    [data.downloads, t('Download requests', 'Demandes de téléchargement')],
    [acceptance, t('Invitations used', 'Invitations utilisées')],
  ]
  workspace.append(
    panel(
      t('WayV ID activity', 'Activité WayV ID'),
      div(
        'metrics',
        ...metrics.map(([value, text]) =>
          div(
            '',
            node('strong', '', typeof value === 'number' ? number(value) : value),
            node('span', '', text),
          ),
        ),
      ),
      small(
        t('Invitations used at least once', 'Invitations utilisées au moins une fois') +
          ' · ' +
          number(data.invitations_accepted) +
          ' / ' +
          number(data.invitations) +
          ' · ' +
          t('Total redemptions', 'Utilisations au total') +
          ' ' +
          number(data.redemptions),
      ),
    ),
    panel(t('Registrations · 30 days', 'Inscriptions · 30 jours'), trend(data.trends)),
    ...distributions(),
  )
  if (overview.roles.includes('owner'))
    workspace.append(
      link(t('Site analytics and public reports', 'Statistiques du site et rapports publics'), '/admin/'),
    )
}
function distributions() {
  const groups = ['manufacturer', 'cpu', 'gpu', 'ram'].map((kind) => {
    const ranked = overview.hardware.filter((z) => z.kind === kind).sort((a, b) => b.count - a.count)
    const largest = Math.max(1, ...ranked.map((r) => r.count))
    return panel(
      label(kind === 'ram' ? 'ram_gb' : kind),
      ...(!ranked.length
        ? [muted(t('No hardware data.', 'Aucune donnée matérielle.'))]
        : ranked.slice(0, 8).map((r) => {
            const bar = node('progress')
            bar.max = largest
            bar.value = r.count
            bar.setAttribute('aria-label', String(r.value))
            return div('', div('split', small(r.value), node('b', '', number(r.count))), bar)
          })),
    )
  })
  return [heading(t('Registered hardware', 'Matériel enregistré')), div('columns', ...groups)]
}
function context() {
  const id = epoch
  const live = () => !locked && epoch === id
  return {
    question: (pid, k) =>
      local(programs.find((p) => p.id === pid)?.questions?.find((q) => q.key === k) || {}, 'label') ||
      label(k),
    program,
    programChoices,
    access,
    me: identity.id,
    live,
    async request(name, payload) {
      if (!live()) throw new Error('unauthorized')
      if (!['admin_list', 'admin_user'].includes(name)) await ensureUser()
      if (!live()) throw new Error('unauthorized')
      try {
        const result = await api(name, payload)
        if (!live()) throw new Error('unauthorized')
        return result
      } catch (error) {
        if (
          live() &&
          ['mfa_required', 'unauthorized', 'session_required', 'not_admin'].includes(error.message)
        )
          deny(error)
        throw error
      }
    },
    async save(name, payload) {
      const result = await this.request(name, payload)
      if (!live()) return
      editor.close()
      if (name === 'admin_program') await start()
      else route()
      if (!locked) $('notice').textContent = t('Changes saved.', 'Modifications enregistrées.')
      return result
    },
    finish() {
      if (live()) route()
    },
  }
}
let filters = {},
  offset = 0
function route() {
  if (locked) return
  const page = location.hash.slice(1)
  if (current !== page) {
    filters = {}
    offset = 0
  }
  current = visibleTabs.some(([key]) => key === page) ? page : 'overview'
  epoch++
  editor.close()
  $('confirm').close('no')
  $('notice').textContent = ''
  navigation()
  workspace.replaceChildren()
  const ctx = context()
  const actions = row()
  const plus = (text, fn) => {
    const btn = action(text, fn, 'primary')
    btn.prepend(icon('plus'))
    actions.append(btn)
  }
  if (current === 'programs') plus(t('New program', 'Nouveau programme'), () => programForm(ctx))
  if (current === 'invitations') plus(t('Create invitations', 'Créer des invitations'), () => inviteForm(ctx))
  if (current === 'releases') plus(t('New release', 'Nouvelle version'), () => releaseForm(ctx))
  if (current === 'devices' && access('programs'))
    plus(t('Create test group', 'Créer un groupe de test'), () => programForm(ctx, {}, true))
  actions.append(iconButton('refresh-cw', t('Refresh', 'Actualiser'), start))
  $('heading').replaceChildren(node('h1', '', label(current)), actions)
  document.title = label(current) + ' · WayV ID'
  if (subtitle[current]) workspace.append(muted(subtitle[current]))
  if (current === 'overview') overviewPage()
  else if (current === 'settings') settings(ctx, workspace)
  else if (current === 'announce') workspace.append(announcement(ctx))
  else records(ctx)
}
function records(ctx) {
  const resource = current
  const size = 20
  const controls = node('form', 'filters')
  controls.method = 'post'
  const searchName = t('Search', 'Rechercher')
  function input(key, name) {
    const input = node('input')
    input.type = 'search'
    input.name = key
    input.maxLength = 120
    input.placeholder = name
    input.setAttribute('aria-label', name)
    input.value = filters[key] || ''
    return input
  }
  controls.append(input('search', searchName))
  const filter = (key, title, items) => {
    const picker = select(title, [option('', title), ...items], filters[key])
    picker.name = key
    controls.append(picker)
  }
  if (options[resource]) filter('status', t('All statuses', 'Tous les états'), options[resource])
  if (['applications', 'memberships', 'invitations', 'releases'].includes(resource)) {
    filter('program_id', t('All programs', 'Tous les programmes'), programChoices())
  }
  if (resource === 'applications')
    controls.append(
      input('hardware', t('Device or processor', 'Appareil ou processeur')),
      input('experience', t('Experience', 'Expérience')),
    )
  const submit = node('button', '', icon('search'), searchName)
  controls.append(
    submit,
    action(t('Clear', 'Effacer'), () => {
      filters = {}
      offset = 0
      route()
    }),
  )
  const table = div('')
  table.id = 'table'
  workspace.append(controls, table)
  if (resource === 'devices') {
    const links = row(
      link(t('Public hardware directory', 'Répertoire public du matériel'), '/compatibility/'),
    )
    if (overview.roles.includes('owner'))
      links.append(
        link(t('Top requests, tests and reports', 'Demandes fréquentes, tests et rapports'), '/admin/'),
      )
    workspace.append(links, ...distributions())
    fetch('/compatibility/hardware.json')
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then((data) => {
        if (!ctx.live()) return
        const rows = [...data.devices, ...data.components].filter((item) => item.state === 'unsupported')
        workspace.append(
          panel(
            t('Unsupported hardware', 'Matériel non pris en charge'),
            ...rows.map((item) => group(item.model, muted(item.issues))),
          ),
        )
      })
      .catch(() => {
        if (ctx.live()) workspace.append(errorText(t('Directory unavailable.', 'Répertoire indisponible.')))
      })
  }
  controls.onsubmit = (e) => {
    e.preventDefault()
    filters = Object.fromEntries(
      [...new FormData(controls)].map(([k, v]) => [k, v.trim()]).filter(([, v]) => v),
    )
    offset = 0
    load()
  }
  let sequence = 0
  async function load() {
    const turn = ++sequence
    const active = () => ctx.live() && sequence === turn
    table.replaceChildren(muted(t('Loading…', 'Chargement…')))
    table.setAttribute('aria-busy', 'true')
    try {
      const { items, total } = await ctx.request('admin_list', { resource, limit: size, offset, ...filters })
      if (!active()) return
      if (!items.length && offset > 0) {
        offset = 0
        return load()
      }
      const summary = small(
        t('Results', 'Résultats') +
          ' · ' +
          (total ? offset + 1 + '–' + (offset + items.length) + ' / ' : '') +
          number(total),
      )
      summary.setAttribute('role', 'status')
      const groupBar = div('split', summary)
      table.replaceChildren(groupBar)
      if (!items.length) {
        table.append(
          node(
            'article',
            '',
            node(
              'p',
              'empty',
              Object.keys(filters).length
                ? t('No matches. Try different filters.', 'Aucun résultat. Essayez d’autres filtres.')
                : t('Nothing here yet.', 'Aucune entrée pour le moment.'),
            ),
          ),
        )
        return
      }
      const selected = new Set()
      const entries = node('article', 'entries')
      const review = action('', () => reviewForm(ctx, [...selected]))
      function selection() {
        review.textContent = t('Review selection', 'Examiner la sélection') + ' (' + selected.size + ')'
        review.disabled = !commonDecisions([...selected]).length
      }
      if (resource === 'applications') {
        selection()
        groupBar.append(review)
      }
      for (const item of items) {
        const entry = action('', () => openRow(ctx, resource, item), 'entry')
        entry.append(...itemSummary(ctx, resource, item))
        const line = div('item')
        if (resource === 'applications') {
          const control = field('bulk', false, {
            type: 'checkbox',
            title: '',
            disabled: item.user_id === identity.id || !commonDecisions([item]).length,
          })
          const input = control.querySelector('input')
          input.setAttribute(
            'aria-label',
            t('Select ', 'Sélectionner ') + item.public_id + ' · ' + program(item.program_id),
          )
          input.onchange = () => {
            input.checked ? selected.add(item) : selected.delete(item)
            selection()
          }
          line.append(control)
        }
        line.append(entry)
        entries.append(line)
      }
      table.append(entries)
      if (total > size) {
        const move = (amount) => {
          offset += amount
          load()
          $('page').focus()
          window.scrollTo(0, 0)
        }
        const prev = action(t('Previous', 'Précédent'), () => move(-size))
        prev.disabled = !offset
        const next = action(t('Next', 'Suivant'), () => move(size))
        next.disabled = offset + items.length >= total
        table.append(
          div('paginate', prev, small(Math.floor(offset / size) + 1 + ' / ' + Math.ceil(total / size)), next),
        )
      }
    } catch (error) {
      if (active())
        table.replaceChildren(errorText(failure(error)), row(action(t('Try again', 'Réessayer'), load)))
    } finally {
      if (active()) table.removeAttribute('aria-busy')
    }
  }
  load()
}
window.addEventListener('hashchange', () => {
  route()
  if (!locked) $('page').focus()
})
window.addEventListener('pagehide', () => gate(''))
window.addEventListener('pageshow', (event) => {
  if (event.persisted) start()
})
async function recheck() {
  if (locked || document.hidden) return
  const id = epoch
  try {
    await ensureUser()
    const latest = await api('admin_overview', {})
    if (id !== epoch) return
    if (JSON.stringify(latest.permissions) !== JSON.stringify(overview.permissions)) {
      start()
      return
    }
    overview = latest
    if (current === 'overview' && !workspace.contains(document.activeElement)) {
      workspace.replaceChildren()
      overviewPage()
    }
  } catch (error) {
    if (id === epoch) deny(error)
  }
}
document.addEventListener('visibilitychange', recheck)
setInterval(recheck, 60000)
start()
