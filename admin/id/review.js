import { t, label, date, number, failure } from './i18n.js'
import {
  node,
  row,
  div,
  stack,
  muted,
  small,
  icon,
  action,
  option,
  field,
  val,
  checked,
  badge,
  facts,
  fieldsOf,
  group,
  popup,
  ask,
  form,
  results,
  editor,
  errorText,
} from './components.js'
import { commonDecisions, invitationState, batch } from './logic.js'
import { programForm, releaseForm } from './manage.js'
const roles = [
  'owner',
  'administrator',
  'engineering',
  'program_manager',
  'support',
  'developer_relations',
  'analyst',
]
const deviceKeys = [
  'manufacturer',
  'model',
  'cpu',
  'gpu',
  'ram_gb',
  'storage',
  'os',
  'compatibility',
  'created_at',
]
const developerKeys = [
  'kind',
  'organization',
  'org_verified',
  'website',
  'portfolio',
  'github',
  'languages',
  'categories',
  'planned_apps',
  'interests',
  'status',
  'sdk_access',
  'created_at',
]
const person = (x) => x.display_name || x.public_id || x.email
const recipient = (x) => x.email || t('Shareable link', 'Lien partageable')
const product = (x) => [x.product, x.version, x.build].join(' · ')
const titleOf = (ctx, x) => ctx.program(x.program_id)
const versionState = (x) =>
  x.status === 'published' && Date.parse(x.release_date) > Date.now() ? 'scheduled' : x.status
const decisionText = {
  under_review: t('Begin review', 'Commencer l’examen'),
  accepted: t('Approve', 'Approuver'),
  waitlisted: t('Waitlist', 'Mettre en attente'),
  invited: t('Invite', 'Inviter'),
  declined: t('Decline', 'Refuser'),
  suspended: t('Suspend', 'Suspendre'),
  expired: t('Expire', 'Faire expirer'),
}
export function itemSummary(ctx, key, x) {
  const descriptions = {
    users: () => [person(x), x.email, x.public_id, date(x.created_at), x.status],
    applications: () => [person(x), x.email, titleOf(ctx, x), date(x.updated_at), x.status],
    memberships: () => [person(x), x.email, titleOf(ctx, x), date(x.created_at), x.status],
    invitations: () => [
      recipient(x),
      titleOf(ctx, x),
      t('Uses', 'Utilisations') + ' · ' + x.uses + ' / ' + x.max_uses,
      date(x.expires_at),
      invitationState(x),
    ],
    programs: () => [
      ctx.program(x.id),
      x.id,
      label(x.visible ? 'visible' : 'hidden'),
      x.capacity != null ? label('capacity') + ' · ' + number(x.capacity) : null,
      x.mode,
    ],
    devices: () => [
      x.model,
      x.manufacturer,
      x.public_id,
      [x.cpu, x.ram_gb && x.ram_gb + ' ' + t('GB', 'Go')].filter(Boolean).join(' · '),
    ],
    developers: () => [
      x.organization || person(x),
      x.email,
      x.languages,
      x.interests?.slice(0, 120),
      x.status,
    ],
    feedback: () => [x.subject, x.public_id, label(x.category), date(x.created_at), x.status],
    releases: () => [product(x), x.architecture, label(x.channel), date(x.release_date), versionState(x)],
    audit: () => [label(x.action), date(x.created_at), x.target, x.actor_id],
  }
  const [name, sub, text, note, status] = descriptions[key]()
  return [
    node('span', '', node('strong', '', name), sub ? small(sub) : null),
    node('span', '', text, note ? small(note) : null),
    node('span', 'tail', status ? badge(status) : null, icon('arrow-right')),
  ]
}
function device(device) {
  return group([device.manufacturer, device.model].filter(Boolean).join(' '), fieldsOf(device, deviceKeys))
}
const area = (title, parts) => group(title + ' · ' + parts.length, stack(...parts))
function application(ctx, x) {
  const review = (x.reviews || []).map((review) => fieldsOf(review, ['decision', 'note', 'created_at']))
  const devices = (x.devices || []).map(device)
  const answers = Object.entries(x.answers || {}).map(([key, v]) => [ctx.question(x.program_id, key), v])
  return stack(
    fieldsOf(x, ['public_id', 'email']),
    facts([[label('program_id'), titleOf(ctx, x)]]),
    fieldsOf(x, ['status', 'terms_version', 'created_at', 'updated_at']),
    answers.length ? facts(answers) : null,
    devices.length ? area(label('devices'), devices) : null,
    review.length ? area(t('Decision history', 'Historique des décisions'), review) : null,
  )
}
export function reviewForm(ctx, rows) {
  const single = rows.length === 1
  const choices = commonDecisions(rows)
    .filter((k) => k !== 'invited' || ctx.access('invitations'))
    .map((k) => option(k, decisionText[k]))
  const title = single
    ? titleOf(ctx, rows[0])
    : t('Review selection', 'Examiner la sélection') + ' · ' + rows.length
  const display = (row) => [person(row), titleOf(ctx, row)].join(' · ')
  const summary = single ? application(ctx, rows[0]) : div('box', ...rows.map((x) => muted(display(x))))
  if (!choices.length || rows.some((r) => r.user_id === ctx.me)) {
    popup(title, summary)
    return
  }
  const next = field('decision', '', {
    choices: [option('', t('Choose a decision', 'Sélectionner une décision')), ...choices],
    required: true,
  })
  const note = field('note', '', {
    title: t('Internal note · staff only', 'Note interne · personnel seulement'),
    type: 'textarea',
    maxLength: 2000,
  })
  const review = form(t('Review decision', 'Vérifier la décision'), [next, note], async (f) => {
    const decision = val(f, 'decision')
    const message =
      decisionText[decision] +
      ' · ' +
      (single ? display(rows[0]) : rows.length + ' ' + label('applications').toLowerCase())
    if (
      !(await ask(
        message +
          ' ? ' +
          t(
            'The decision is recorded for each selected account.',
            'La décision est enregistrée pour chaque compte sélectionné.',
          ),
        decisionText[decision],
      ))
    )
      return
    const details = val(f, 'note')
    const result = await batch(
      rows,
      (r) => ctx.request('admin_review', { id: r.id, decision, note: details }),
      ctx.live,
    )
    if (!ctx.live()) return
    ctx.finish()
    results(t('Review results', 'Résultats de l’examen'), result, display)
  })
  popup(title, summary, review)
}
function membership(ctx, x) {
  const status = field('status', x.status, { choices: ['active', 'suspended', 'withdrawn'], required: true })
  const save = form(t('Update access', 'Mettre à jour l’accès'), [status], async (f, alert) => {
    const target = val(f, 'status')
    if (x.status === target) {
      alert.textContent = t('Choose a different status.', 'Choisissez un autre état.')
      return
    }
    if (!(await ask([x.public_id, titleOf(ctx, x), label(x.status) + ' → ' + label(target)].join(' · '))))
      return
    await ctx.save('admin_membership', { user_id: x.user_id, program_id: x.program_id, status: target })
  })
  return stack(
    facts([[label('program_id'), titleOf(ctx, x)]]),
    fieldsOf(x, ['public_id', 'status', 'created_at']),
    x.user_id !== ctx.me && x.status !== 'withdrawn' ? save : null,
  )
}
function accountLink(ctx, row) {
  if (!ctx.access('users') || !row.user_id) return null
  return action(t('Open account', 'Ouvrir le compte'), () => user(ctx, row))
}
function exportProfile(profile) {
  const file = URL.createObjectURL(new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' }))
  const a = node('a')
  a.href = file
  a.download = 'wayv-id-' + profile.profile.public_id + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(file), 1000)
}
async function user(ctx, x) {
  const title = person(x)
  const loading = muted(t('Loading…', 'Chargement…'))
  popup(title, loading)
  try {
    const user_id = x.user_id
    const data = await ctx.request('admin_user', { user_id })
    if (!loading.isConnected || !editor.open) return
    const { profile, devices = [], memberships = [], applications = [], consents = [], developer } = data
    const controls = []
    const isOther = user_id !== ctx.me
    const identity = profile.public_id
    if (
      isOther &&
      ctx.access('accounts') &&
      !data.roles.includes('owner') &&
      (!data.roles.length || ctx.access('roles')) &&
      ['active', 'suspended'].includes(profile.status)
    ) {
      const suspend = profile.status === 'active'
      const name = suspend
        ? t('Suspend account', 'Suspendre le compte')
        : t('Restore access', 'Rétablir l’accès')
      controls.push(
        form(name, [], async () => {
          if (!(await ask(name + ' · ' + identity + ' ?', name))) return
          await ctx.save('admin_status', { user_id, status: suspend ? 'suspended' : 'active' })
        }),
      )
    }
    if (isOther && ctx.access('roles') && profile.status === 'active') {
      const text = (role) =>
        data.roles.includes(role)
          ? t('Revoke ', 'Retirer ') + label(role)
          : t('Grant ', 'Attribuer ') + label(role)
      const picker = field('role', '', {
        title: label('roles'),
        required: true,
        choices: [
          option('', t('Select an action', 'Choisir une action')),
          ...roles.map((r) => option(r, text(r))),
        ],
      })
      controls.push(
        form(t('Change role', 'Modifier le rôle'), [picker], async (f) => {
          const role = val(f, 'role')
          if (
            !(await ask(
              text(role) +
                ' · ' +
                identity +
                ' ? ' +
                t('This changes staff privileges.', 'Cette action modifie les accès du personnel.'),
            ))
          )
            return
          await ctx.save('admin_role', { user_id, role, grant: !data.roles.includes(role) })
        }),
      )
    }
    const history = consents.map((c) =>
      div(
        '',
        node(
          'strong',
          '',
          label(c.key) + ' · ' + (c.granted ? t('Granted', 'Accordé') : t('Withdrawn', 'Retiré')),
        ),
        muted(date(c.created_at) + ' · ' + label('version') + ' ' + c.version),
      ),
    )
    const details = [
      facts([
        [label('email'), data.email],
        [label('roles'), data.roles.map(label).join(' · ')],
      ]),
      fieldsOf(profile, [
        'public_id',
        'status',
        'display_name',
        'username',
        'language',
        'country',
        'visibility',
        'created_at',
      ]),
      area(
        label('memberships'),
        memberships.map((m) =>
          ctx.access('applications')
            ? membership(ctx, { ...m, user_id, public_id: identity })
            : facts([[titleOf(ctx, m), label(m.status)]]),
        ),
      ),
      area(
        label('applications'),
        applications.map((r) => group(titleOf(ctx, r) + ' · ' + label(r.status), application(ctx, r))),
      ),
      area(label('devices'), devices.map(device)),
      area(label('consents'), history),
      developer ? group(label('developer'), fieldsOf(developer, developerKeys)) : null,
    ]
    if (ctx.access('accounts'))
      details.push(
        row(
          action(t('Export account file', 'Exporter la fiche'), async () => {
            if (
              await ask(
                t(
                  'This file contains personal information. Store it securely and delete it when the review ends.',
                  'Ce fichier contient des renseignements personnels. Conservez-le en lieu sûr et supprimez-le après l’examen.',
                ),
                t('Export', 'Exporter'),
              )
            ) {
              try {
                const snapshot = await ctx.request('admin_user', { user_id, export: true })
                exportProfile(snapshot)
              } catch (error) {
                if (ctx.live()) popup(title, errorText(failure(error)))
              }
            }
          }),
        ),
      )
    popup(title, ...details, ...controls)
  } catch (error) {
    if (loading.isConnected) loading.replaceWith(errorText(failure(error)))
  }
}
function invitation(ctx, x) {
  const status = invitationState(x)
  const items = (x.redemptions || []).map((r) => fieldsOf(r, ['user_id', 'created_at']))
  const revoke = form(t('Revoke invitation', 'Révoquer l’invitation'), [], async () => {
    if (
      !(await ask(
        t(
          'Revoke this invitation? It will also stop new downloads that require it.',
          'Révoquer cette invitation et empêcher les téléchargements qui en dépendent ?',
        ),
        t('Revoke', 'Révoquer'),
      ))
    )
      return
    await ctx.save('admin_revoke', { id: x.id })
  })
  popup(
    titleOf(ctx, x),
    facts([
      [label('status'), badge(status)],
      [label('email'), recipient(x)],
      [t('Invitation ID', 'Identifiant d’invitation'), x.id],
    ]),
    fieldsOf(x, ['max_uses', 'uses', 'created_at', 'expires_at', 'revoked_at']),
    area(t('Redemptions', 'Utilisations'), items),
    !x.revoked_at ? revoke : null,
  )
}
function developer(ctx, x) {
  const status = field('status', x.status, { choices: ['registered', 'approved', 'revoked'] })
  const org = field('org_verified', x.org_verified, {
    type: 'checkbox',
    title: t(
      'I verified the organization independently',
      'J’ai vérifié l’organisation de manière indépendante',
    ),
  })
  const sdk = field('sdk_access', x.sdk_access, { type: 'checkbox' })
  const changes = form(
    t('Save access', 'Enregistrer les accès'),
    [
      muted(
        t(
          'SDK access also requires active Developer Program membership.',
          'L’accès au SDK exige aussi une adhésion active au programme de développement.',
        ),
      ),
      status,
      x.kind === 'organization' ? org : null,
      sdk,
    ],
    async (f, alert) => {
      const data = { user_id: x.user_id, status: val(f, 'status'), sdk_access: checked(f, 'sdk_access') }
      if (x.kind === 'organization') data.org_verified = checked(f, 'org_verified')
      if (data.sdk_access && data.status !== 'approved') {
        alert.textContent = t(
          'SDK access requires developer approval.',
          'L’accès au SDK exige une approbation.',
        )
        return
      }
      if (
        !(await ask(
          [
            person(x),
            label(data.status),
            label('sdk_access') + ' · ' + (data.sdk_access ? t('Yes', 'Oui') : t('No', 'Non')),
          ].join(' · '),
        ))
      )
        return
      await ctx.save('admin_developer', data)
    },
  )
  popup(
    x.organization || person(x),
    fieldsOf(x, ['public_id', 'email', ...developerKeys]),
    accountLink(ctx, x),
    x.user_id !== ctx.me ? changes : null,
  )
}
function feedback(ctx, x) {
  const changes = form(
    t('Save response', 'Enregistrer la réponse'),
    [
      field('response', x.response, { type: 'textarea', maxLength: 4000, required: true }),
      field('status', x.status, { choices: ['open', 'closed'] }),
    ],
    async (f) => {
      if (
        !(await ask(
          t(
            'Share this reply with the account holder?',
            'Partager cette réponse avec le titulaire du compte ?',
          ),
        ))
      )
        return
      await ctx.save('admin_feedback', { id: x.id, response: val(f, 'response'), status: val(f, 'status') })
    },
  )
  popup(
    x.subject,
    fieldsOf(x, ['public_id', 'category', 'body', 'created_at', 'status']),
    accountLink(ctx, x),
    changes,
  )
}
export function openRow(ctx, resource, item) {
  switch (resource) {
    case 'users':
      return user(ctx, item)
    case 'applications':
      return reviewForm(ctx, [item])
    case 'memberships':
      return popup(titleOf(ctx, item), membership(ctx, item), accountLink(ctx, item))
    case 'invitations':
      return invitation(ctx, item)
    case 'developers':
      return developer(ctx, item)
    case 'programs':
      return programForm(ctx, item)
    case 'releases':
      return releaseForm(ctx, item)
    case 'feedback':
      return feedback(ctx, item)
    case 'audit':
      return popup(label(item.action), fieldsOf(item, ['actor_id', 'target', 'created_at']))
    case 'devices':
      return popup(item.model, fieldsOf(item, ['public_id', ...deviceKeys]), accountLink(ctx, item))
  }
}
