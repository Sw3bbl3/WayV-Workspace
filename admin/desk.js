import { publishable } from '/campaign.js'

const $ = (id) => document.getElementById(id)
const el = (tag, txt, cls) => {
  const node = document.createElement(tag)
  if (txt != null) node.textContent = txt
  if (cls) node.className = cls
  return node
}
const button = (txt, fn, cls) => {
  const b = el('button', txt, cls)
  b.onclick = fn
  return b
}
const format = (n) => n.toLocaleString('en-CA')
const label = (s) =>
  ({
    partly: 'Partly tested',
    gaps: 'Untested · major gaps likely',
    likely: 'Untested · USB boot likely',
    fallback: 'Firmware only',
    desktop: 'Desktop',
    wifi: 'Wi-Fi',
    ram_gb: 'Memory (GB)',
    chip: 'Processor & graphics',
    cpu: 'CPU',
    gpu: 'GPU',
    arrived_at: 'Received',
    created_at: 'Received',
    state: 'Assessment',
    works: 'What works',
    channel: 'Campaign',
    kind: 'Type',
  })[s] || String(s).replace(/^./, (c) => c.toUpperCase())
const date = (s) =>
  new Date(s).toLocaleString('en-CA', {
    timeZone: 'America/Toronto',
    dateStyle: 'medium',
    timeStyle: 'short',
  }) + ' ET'
const sources = {
  reports: {
    table: 'hardware_reports',
    filters: ['pending', 'approved', 'rejected'],
    intro: 'Review device specs and reported issues. Only approved reports appear in the public directory.',
  },
  requests: {
    table: 'hardware_test_requests',
    filters: ['requested', 'planned', 'testing', 'completed', 'closed'],
    intro: 'Track computer and part tests privately. Completing a test keeps its details private.',
  },
  directory: {
    filters: ['tested', 'partly', 'likely', 'gaps', 'unknown', 'fallback', 'unsupported'],
    intro: 'WaveOS Aurora computers and parts from the public compatibility directory.',
  },
  votes: { table: 'app_votes', intro: 'Apps people have asked WayV to test on WaveOS Aurora.' },
}
const api = 'https://abdkqojsuehsbeykiuok.supabase.co'
let session = null,
  expires = 0,
  lastInput = 0,
  first = false,
  view = 'overview',
  period = 24,
  version = 0
let db = {},
  stats
async function call(path, token, method = 'GET', body) {
  const response = await fetch(api + path, {
    method,
    cache: 'no-store',
    credentials: 'omit',
    keepalive: path.startsWith('/auth/v1/logout'),
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
    headers: {
      apikey: publishable,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(method === 'PATCH' ? { Prefer: 'return=representation' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw Object.assign(new Error('Request failed'), { status: response.status })
  return response.status === 204 ? null : response.json()
}
const traffic = (token) => call('/rest/v1/rpc/owner_traffic', token, 'POST', {})
const revoke = (token) => call('/auth/v1/logout?scope=local', token, 'POST').catch(() => {})
function logout(note = 'Signed out.') {
  const old = session
  session = null
  version++
  db = {}
  stats = null
  first = false
  for (const d of document.querySelectorAll('dialog')) d.close()
  for (const f of document.forms) f.reset()
  for (const id of [
    'metrics',
    'chart',
    'pages',
    'campaigns',
    'list',
    'body',
    'item',
    'actions',
    'feedback',
    'notice',
    'results',
    'pending',
    'open',
    'sync',
    'filter',
    'search',
    'error',
  ])
    $(id).replaceChildren()
  $('search').value = ''
  $('desk').hidden = true
  $('gate').hidden = false
  $('failure').textContent = note
  $('login').querySelector('button').disabled = false
  if (old) revoke(old)
}
function valid() {
  if (session && (Date.now() >= expires || Date.now() - lastInput >= 1800000))
    logout('Session expired. Sign in again.')
  return !!session
}
for (const name of ['pointerdown', 'keydown', 'scroll'])
  window.addEventListener(
    name,
    () => {
      if (valid()) lastInput = Date.now()
    },
    { passive: true },
  )
window.addEventListener('pagehide', () => logout(''))
setInterval(valid, 5000)
$('logout').onclick = () => logout()
$('login').onsubmit = async (e) => {
  e.preventDefault()
  const attempt = version
  const submit = e.target.querySelector('button')
  submit.disabled = true
  $('failure').textContent = 'Signing in…'
  let token
  try {
    const auth = await call('/auth/v1/token?grant_type=password', null, 'POST', {
      email: $('email').value.trim(),
      password: $('password').value,
    })
    token = auth.access_token
    const totals = await traffic(token)
    if (attempt !== version) return revoke(token)
    if (!totals) throw { status: 403 }
    session = token
    lastInput = Date.now()
    expires = lastInput + auth.expires_in * 1000 - 15000
    first = !!auth.user.user_metadata?.needs_password_change
    $('failure').textContent = ''
    if (first) changePassword()
    else enter(totals)
  } catch (err) {
    if (token) revoke(token)
    $('failure').textContent =
      err.status === 429
        ? 'Too many attempts. Try again later.'
        : [400, 401, 403].includes(err.status)
          ? 'Sign-in failed. Check your email and password.'
          : 'Unable to connect. Please try again.'
  } finally {
    $('password').value = ''
    submit.disabled = false
  }
}
function changePassword() {
  $('reset').reset()
  $('hint').textContent =
    (first ? 'Replace your temporary password. ' : '') +
    'Use at least 14 characters. Sign in again after saving.'
  $('cancel').textContent = first ? 'Sign out' : 'Cancel'
  $('error').textContent = ''
  $('settings').showModal()
}
$('settings').oncancel = (e) => {
  if (first) {
    e.preventDefault()
    logout()
  }
}
$('cancel').onclick = () => (first ? logout() : $('settings').close())
$('change').onclick = changePassword
$('reset').onsubmit = async (e) => {
  e.preventDefault()
  if (!valid()) return
  const password = $('new').value
  if (password !== $('repeat').value) {
    $('error').textContent = 'The passwords don’t match.'
    return
  }
  const save = e.target.querySelector('.primary')
  save.disabled = true
  const token = session
  try {
    await call('/auth/v1/user', token, 'PUT', { password, data: { needs_password_change: false } })
    if (session === token) logout('Password saved. Sign in with your new password.')
  } catch (err) {
    if (err.status === 401) logout('Sign in again to change your password.')
    else
      $('error').textContent =
        err.status === 422
          ? 'Use a different, stronger password.'
          : 'Could not save. Check your connection and try again.'
  } finally {
    save.disabled = false
  }
}
$('theme').onclick = () => {
  const dark = document.body.classList.toggle('dark')
  $('theme').lastChild.textContent = dark ? 'Light mode' : 'Dark mode'
  $('theme').querySelector('i').dataset.icon = dark ? 'sun' : 'moon'
  icons()
}
function icons() {
  document
    .querySelectorAll('[data-icon]')
    .forEach((i) => (i.style.maskImage = 'url(/assets/icons/' + i.dataset.icon + '.svg)'))
}
icons()
if (window.self === window.top && window.isSecureContext) $('login').querySelector('button').disabled = false
else document.body.replaceChildren('Open the secure dashboard in its own tab.')

async function rows(key, token) {
  if (key === 'directory') {
    const response = await fetch('https://wayvstore.com/compatibility/hardware.json', { cache: 'no-cache' })
    if (!response.ok) throw Error()
    const data = await response.json()
    return [...data.devices, ...data.components]
  }
  const order = key === 'votes' ? 'arrived_at.desc,submission' : 'created_at.desc,id'
  const all = []
  while (session === token) {
    const batch = await call(
      '/rest/v1/' + sources[key].table + '?select=*&order=' + order + '&limit=500&offset=' + all.length,
      token,
    )
    all.push(...batch)
    if (batch.length < 500) return all
  }
  throw Error()
}
function enter(totals) {
  $('gate').hidden = true
  $('desk').hidden = false
  go('overview')
  refresh(totals)
}
async function refresh(initial) {
  if (!valid() || first) return
  const current = ++version,
    token = session
  $('sync').textContent = 'Updating'
  try {
    const result = initial || (await traffic(token))
    if (current !== version) return
    if (!result) {
      logout('Owner access is required.')
      return
    }
    const keys = Object.keys(sources).filter(
      (k) => !db[k] || k === view || k === 'reports' || k === 'requests',
    )
    const entries = await Promise.all(keys.map(async (k) => [k, await rows(k, token)]))
    if (current !== version || !valid()) return
    const previous = db[view]
    db = { ...db, ...Object.fromEntries(entries) }
    stats = result
    $('notice').textContent = ''
    $('sync').textContent =
      'Live · ' +
      new Date(result.now).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    drawMetrics()
    if (view === 'overview') plot()
    else if (JSON.stringify(previous) !== JSON.stringify(db[view])) render()
  } catch (err) {
    if (current !== version) return
    if ([401, 403].includes(err.status)) logout('Sign in again.')
    else {
      $('sync').textContent = 'Offline'
      $('notice').textContent = 'Update failed. Displayed values may be out of date. Retrying automatically.'
    }
  }
}
$('refresh').onclick = () => refresh()
setInterval(() => {
  if (!document.hidden) refresh()
}, 15000)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh()
})
function go(next, filter = '') {
  view = next
  document.querySelectorAll('nav button').forEach((b) => {
    b.setAttribute('aria-current', b.dataset.view === view ? 'page' : 'false')
    if (b.dataset.view === view) $('title').textContent = b.querySelector('i').nextSibling.textContent.trim()
  })
  $('analytics').hidden = view !== 'overview'
  $('records').hidden = view === 'overview'
  if (view !== 'overview') {
    $('search').value = ''
    $('search').placeholder = view === 'votes' ? 'Search apps or platforms' : 'Search models, specs or issues'
    $('filter').hidden = !sources[view].filters
    $('filter').replaceChildren(
      new Option('All statuses', ''),
      ...(sources[view].filters || []).map((s) => new Option(label(s), s)),
    )
    $('filter').value = filter
    $('intro').textContent = sources[view].intro
    $('public').hidden = view === 'votes'
    render()
    if (view === 'votes') refresh()
  } else if (stats) plot()
  window.scrollTo(0, 0)
}
document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => go(b.dataset.view)))
function drawMetrics() {
  const pending = db.reports.filter((x) => x.status === 'pending').length
  const open = db.requests.filter((x) => !['completed', 'closed'].includes(x.status)).length
  $('pending').textContent = pending || ''
  $('open').textContent = open || ''
  const total = stats.days.reduce((n, r) => n + (r.day === stats.today ? r.loads : 0), 0)
  const card = (title, value, note, fn) => {
    const c = fn ? button('', fn) : el('div')
    c.append(el('span', title), el('strong', format(value)), el('small', note))
    return c
  }
  $('metrics').replaceChildren(
    card('Last 5 min', stats.recent, 'Page loads'),
    card('Today', total, 'Page loads · ET'),
    card('For review', pending, 'Reports →', () => go('reports', 'pending')),
    card('Open tests', open, 'All requests →', () => go('requests')),
  )
}
const names = {
  home: 'Home',
  aurora: 'WaveOS Aurora',
  'switch-check': 'Switch Check',
  direct: 'Direct / untagged',
}
function rank(id, rows, key) {
  const counts = new Map()
  for (const r of rows) counts.set(r[key], (counts.get(r[key]) || 0) + r.loads)
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1])
  $(id).replaceChildren(
    ...sorted.map(([name, n]) => {
      const line = el('div', null, 'rank')
      const bar = el('div')
      bar.style.width = (n / sorted[0][1]) * 100 + '%'
      line.append(el('span', names[name] || label(name)), el('b', format(n)), bar)
      return line
    }),
  )
  if (!sorted.length) $(id).append(el('p', 'No loads recorded in this period.'))
}
function plot() {
  if (!stats) return
  const hours = period === 24
  const end = hours ? Math.floor(Date.parse(stats.now) / 3600000) * 3600000 : Date.parse(stats.today)
  const step = hours ? 3600000 : 86400000
  const start = end - step * (period - 1)
  const rows = (hours ? stats.hours : stats.days).filter((r) => Date.parse(r.hour || r.day) >= start)
  const totals = Array(period).fill(0)
  rows.forEach((r) => {
    totals[Math.round((Date.parse(r.hour || r.day) - start) / step)] += r.loads
  })
  const max = Math.max(1, ...totals)
  const fig = el('div', null, 'bars')
  const summary = el(
    'p',
    format(totals.reduce((a, b) => a + b, 0)) +
      ' loads · ' +
      (hours ? '24 hourly totals' : 'Last ' + period + ' days'),
  )
  totals.forEach((n, i) => {
    const when = new Date(start + step * i)
    const time = when.toLocaleString(
      'en-US',
      hours
        ? { timeZone: 'America/Toronto', month: 'short', day: 'numeric', hour: 'numeric' }
        : { timeZone: 'UTC', month: 'short', day: 'numeric' },
    )
    const col = el('div')
    const bar = el('div')
    const text = time + ' · ' + format(n) + ' loads'
    col.tabIndex = 0
    col.setAttribute('aria-label', text)
    col.title = text
    col.onfocus = col.onmouseenter = () => (summary.textContent = text)
    const tick = el(
      'span',
      hours
        ? when.toLocaleString('en-GB', { hour: '2-digit', timeZone: 'America/Toronto' })
        : when.getUTCDate(),
    )
    if (i % Math.ceil(period / 7) !== 0) tick.style.visibility = 'hidden'
    bar.style.height = (n / max) * 100 + '%'
    col.append(bar, tick)
    fig.append(col)
  })
  const resetText = summary.textContent
  fig.onmouseleave = fig.onfocusout = () => (summary.textContent = resetText)
  $('chart').replaceChildren(summary, fig)
  document
    .querySelectorAll('[data-period]')
    .forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.period) === period))
  rank('pages', rows, 'page')
  rank('campaigns', stats.campaigns, 'campaign')
}
document.querySelectorAll('[data-period]').forEach(
  (b) =>
    (b.onclick = () => {
      period = Number(b.dataset.period)
      plot()
    }),
)
$('search').oninput = $('filter').onchange = render
function render() {
  if (!db[view]) {
    $('list').replaceChildren()
    $('results').textContent = 'Loading…'
    return
  }
  const query = $('search').value.toLowerCase().trim().split(/\s+/)
  const filter = $('filter').value
  const items = db[view].filter((x) => {
    const text = Object.values(x).join(' ').toLowerCase()
    return (!filter || filter === (x.status || x.state)) && query.every((word) => text.includes(word))
  })
  $('results').textContent = format(items.length) + ' of ' + format(db[view].length)
  $('list').replaceChildren(
    ...items.map((x) => {
      const row = button('', () => show(x), 'record')
      const text = el('div')
      const state = x.status || x.state
      const subtitle = [
        x.kind || x.target || x.platform,
        x.chip || x.cpu || x.channel,
        x.created_at || x.arrived_at ? date(x.created_at || x.arrived_at) : '',
      ].filter(Boolean)
      text.append(el('strong', x.model || x.app_name), el('small', subtitle.join(' · ')))
      row.append(text, el('span', state ? label(state) : x.locale, 'badge ' + (state || '')), el('span', '›'))
      return row
    }),
  )
  if (!items.length)
    $('list').append(
      el(
        'p',
        db[view].length ? 'No matches. Try a different search or filter.' : 'No submissions yet.',
        'empty',
      ),
    )
}
$('detail').querySelector('.dismiss').onclick = () => $('detail').close()
function show(x) {
  const key = view
  $('category').textContent = $('title').textContent
  $('item').textContent = x.model || x.app_name
  const dl = el('dl')
  for (const [field, v] of Object.entries(x)) {
    if (['id', 'submission', 'app_name', 'model'].includes(field) || v == null || v === '') continue
    const value = field.endsWith('_at')
      ? date(v)
      : field === 'outcome' && v === 'desktop'
        ? 'Reached desktop'
        : ['status', 'outcome', 'state'].includes(field)
          ? label(v)
          : v
    dl.append(el('dt', label(field)), el('dd', value))
  }
  $('body').replaceChildren(dl)
  $('feedback').textContent = ''
  const actions = $('actions')
  actions.replaceChildren()
  if (key === 'reports' || key === 'requests') {
    const report = key === 'reports'
    const note = report
      ? 'Check for identifying details and inaccurate claims before publishing.'
      : 'Test status is private. Results are published separately.'
    const status = el('select')
    status.setAttribute('aria-label', 'New status')
    status.append(...sources[key].filters.map((s) => new Option(label(s), s)))
    status.value = x.status
    const save = button(
      'Save status',
      async () => {
        const next = status.value
        if (!valid() || next === x.status) return
        const message =
          next === 'approved'
            ? 'Publish this report and its details on the public website?'
            : x.status === 'approved'
              ? 'Remove this report from public view?'
              : 'Change status to ' + label(next) + '?'
        if (!confirm(message) || !valid()) return
        const token = session
        save.disabled = status.disabled = true
        version++
        try {
          const updated = await call(
            '/rest/v1/' +
              sources[key].table +
              '?id=eq.' +
              encodeURIComponent(x.id) +
              '&status=eq.' +
              x.status,
            token,
            'PATCH',
            { status: next },
          )
          if (session !== token) return
          if (!updated.length) {
            $('feedback').textContent = 'This item changed. Close it and check the latest version.'
            refresh()
            return
          }
          $('detail').close()
          db[key] = db[key].map((r) => (r.id === x.id ? updated[0] : r))
          drawMetrics()
          if (view === key) render()
          $('notice').textContent = 'Status saved · ' + label(next)
        } catch (err) {
          if (session !== token) return
          if (err.status === 401) logout('Sign in again.')
          else {
            $('feedback').textContent = 'Could not save. Refresh and try again.'
            save.disabled = status.disabled = false
          }
        }
      },
      'primary',
    )
    save.disabled = true
    status.onchange = () => {
      save.disabled = status.value === x.status
      save.textContent = status.value === 'approved' ? 'Approve & publish' : 'Save status'
    }
    const line = el('div', null, 'row')
    line.append(status, save)
    actions.append(el('p', note), line)
  }
  $('detail').showModal()
}
