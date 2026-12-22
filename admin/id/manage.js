import { t, label, number, date, local, failure } from './i18n.js'
import {
  node,
  row,
  div,
  stack,
  muted,
  small,
  heading,
  panel,
  action,
  option,
  field,
  val,
  checked,
  pair,
  fieldsOf,
  facts,
  section,
  popup,
  ask,
  form,
  results,
  dateHint,
  errorText,
} from './components.js'
import { batch, emailsOf, dateInput, iso } from './logic.js'

function programField(ctx, id) {
  return field('program_id', id || '', {
    required: true,
    choices: [option('', t('Choose a program', 'Choisir un programme')), ...ctx.programChoices()],
  })
}
function questionEditor(existing) {
  const list = stack()
  const name = t('Question', 'Question')
  const add = action(t('Add question', 'Ajouter une question'), () => insert({}))
  const update = () => {
    add.disabled = list.children.length >= 15
  }
  function insert(q) {
    const item = section(
      name,
      field('key', q.key, {
        required: true,
        readOnly: !!q.key,
        pattern: '(?!constructor$|prototype$)[A-Za-z][A-Za-z0-9_]*',
        maxLength: 40,
        title: t('Answer key', 'Clé de réponse'),
        hint: t(
          'Start with a letter. Use letters, digits and underscores. Keep this key stable across edits.',
          'Commencez par une lettre. Utilisez des lettres, des chiffres et des traits de soulignement. Conservez cette clé lors des modifications.',
        ),
      }),
      div(
        'grid',
        field('label', q.label, {
          required: true,
          maxLength: 160,
          title: t('Question in English', 'Question en anglais'),
        }),
        field('label_fr', q.label_fr, {
          required: true,
          maxLength: 160,
          title: t('Question in French', 'Question en français'),
        }),
      ),
      div(
        'split',
        field('required', q.required, { type: 'checkbox' }),
        action(
          t('Remove', 'Retirer'),
          () => {
            item.remove()
            update()
            add.focus()
          },
          'danger',
        ),
      ),
    )
    list.append(item)
    update()
    if (!q.key) item.querySelector('input').focus()
  }
  for (const q of existing) insert(q)
  return {
    controls: stack(heading(t('Application questions', 'Questions de candidature')), list, row(add)),
    read: () =>
      Array.from(list.children, (q) => ({
        key: val(q, 'key'),
        label: val(q, 'label'),
        label_fr: val(q, 'label_fr'),
        required: checked(q, 'required'),
      })),
  }
}
export function programForm(ctx, p = {}, hardwareGroup = false) {
  const questions = questionEditor(p.questions || [])
  const idTitle = t('Permanent program identifier', 'Identifiant permanent du programme')
  const text = { type: 'textarea', maxLength: 1200 }
  const title = hardwareGroup
    ? t('Hardware test group', 'Groupe de test matériel')
    : p.id
      ? ctx.program(p.id)
      : t('New program', 'Nouveau programme')
  const content = [
    hardwareGroup
      ? muted(
          t(
            'Create a hidden invitation-only program. Record the hardware requirements below, then invite eligible testers.',
            'Créez un programme masqué sur invitation. Indiquez le matériel requis, puis invitez les personnes admissibles.',
          ),
        )
      : null,
    field('id', p.id, {
      title: idTitle,
      readOnly: !!p.id,
      required: true,
      maxLength: 64,
      pattern: '[a-z][a-z0-9\\-]*',
      hint: t(
        'Start with a lowercase letter. Use lowercase letters, numbers and hyphens.',
        'Commencez par une lettre minuscule. Utilisez des lettres minuscules, des chiffres et des traits d’union.',
      ),
    }),
    pair('name', p, { maxLength: 160, required: true }),
    pair('description', p, { ...text, required: true }),
    pair('eligibility', p, { ...text, required: hardwareGroup }),
    div(
      'grid',
      field('mode', hardwareGroup ? 'invite' : p.mode || 'closed', {
        choices: hardwareGroup ? ['invite'] : ['closed', 'manual', 'auto', 'invite'],
      }),
      field('capacity', p.capacity, {
        type: 'number',
        min: 0,
        max: 2147483647,
        step: 1,
        hint: t('Leave blank for no limit.', 'Laissez vide pour ne pas fixer de limite.'),
      }),
    ),
    hardwareGroup
      ? null
      : field('visible', p.visible, {
          type: 'checkbox',
          title: t('Show in the public catalog', 'Afficher dans le catalogue public'),
        }),
    div(
      'grid',
      field('opens_at', dateInput(p.opens_at), { type: 'datetime-local' }),
      field('closes_at', dateInput(p.closes_at), { type: 'datetime-local' }),
    ),
    dateHint(),
    field('permissions', (p.permissions || []).join(', '), {
      maxLength: 500,
      hint: t(
        'Program permissions separated by commas. Staff roles are managed on the account.',
        'Autorisations du programme séparées par des virgules. Les rôles du personnel se gèrent dans le compte.',
      ),
    }),
    field('terms_version', p.terms_version || '1', { maxLength: 40, required: true }),
    pair('terms', p, { type: 'textarea', maxLength: 4000 }),
    questions.controls,
  ]
  const save = form(t('Save program', 'Enregistrer le programme'), content, async (f, alert) => {
    const data = Object.fromEntries(
      [
        'id',
        'name',
        'name_fr',
        'description',
        'description_fr',
        'eligibility',
        'eligibility_fr',
        'mode',
        'terms_version',
        'terms',
        'terms_fr',
      ].map((k) => [k, val(f, k)]),
    )
    data.capacity = val(f, 'capacity') ? Number(val(f, 'capacity')) : null
    data.visible = !hardwareGroup && checked(f, 'visible')
    data.opens_at = iso(val(f, 'opens_at'))
    data.closes_at = iso(val(f, 'closes_at'))
    data.permissions = [
      ...new Set(
        val(f, 'permissions')
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    ]
    data.questions = questions.read()
    if (!p.id && ctx.programChoices().some((o) => o.value === data.id)) {
      alert.textContent = t('This identifier is already used.', 'Cet identifiant est déjà utilisé.')
      return
    }
    if (data.closes_at && data.opens_at && data.closes_at <= data.opens_at) {
      alert.textContent = t(
        'The closing date must follow the opening date.',
        'La fermeture doit suivre l’ouverture.',
      )
      return
    }
    if (data.questions.length !== new Set(data.questions.map((q) => q.key)).size) {
      alert.textContent = t(
        'Each question needs a different answer key.',
        'Chaque question doit avoir une clé distincte.',
      )
      return
    }
    if (
      !(await ask(
        [local(data, 'name'), label(data.visible ? 'visible' : 'hidden'), label(data.mode)].join(' · '),
      ))
    )
      return
    await ctx.save('admin_program', data)
  })
  popup(title, save)
}
export function inviteForm(ctx) {
  const emails = field('emails', '', {
    type: 'textarea',
    title: t('Recipient email addresses', 'Courriels des destinataires'),
    maxLength: 6500,
    hint: t(
      'Enter one address per line, up to 25. Each receives a separate single-use invitation.',
      'Indiquez une adresse par ligne, jusqu’à 25. Chaque invitation sera distincte et à usage unique.',
    ),
  })
  const shared = field('shared', false, {
    type: 'checkbox',
    title: t('Create one shareable link instead', 'Créer plutôt un lien partageable'),
  })
  const uses = field('max_uses', 1, { type: 'number', min: 1, max: 10000, step: 1, required: true })
  const expires = field('expires_at', dateInput(Date.now() + 7 * 86400000), {
    type: 'datetime-local',
    required: true,
  })
  const preview = section(t('Recipient preview', 'Aperçu du destinataire'))
  const create = form(
    t('Create invitations', 'Créer les invitations'),
    [
      programField(ctx),
      shared,
      emails,
      uses,
      expires,
      dateHint(),
      preview,
      muted(
        t(
          'Creating links may queue program notifications. No external email is sent in local development.',
          'La création peut mettre des avis du programme en attente. Aucun courriel externe n’est envoyé en développement local.',
        ),
      ),
    ],
    async (f, alert) => {
      const shared = checked(f, 'shared')
      const rows = shared ? [null] : emailsOf(val(f, 'emails'))
      const check = node('input')
      check.type = 'email'
      check.required = true
      if (
        !rows.length ||
        rows.length > 25 ||
        (!shared &&
          rows.some((email) => {
            check.value = email
            return email.length > 254 || !check.checkValidity()
          }))
      ) {
        alert.textContent = t('Enter 1 to 25 valid addresses.', 'Entrez de 1 à 25 adresses valides.')
        return
      }
      const expires_at = iso(val(f, 'expires_at'))
      if (Date.parse(expires_at) <= Date.now()) {
        alert.textContent = t('Choose a future expiry date.', 'Choisissez une date d’expiration future.')
        return
      }
      const program_id = val(f, 'program_id')
      const max_uses = shared ? Number(val(f, 'max_uses')) : 1
      const summary = [
        ctx.program(program_id),
        shared ? t('Anyone with the link', 'Toute personne ayant le lien') : rows.join(', '),
        date(expires_at),
      ]
      if (!(await ask(summary.join(' · '), t('Create', 'Créer')))) return
      const result = await batch(
        rows,
        (email) =>
          ctx.request('admin_invite', { program_id, ...(email ? { email } : {}), max_uses, expires_at }),
        ctx.live,
      )
      if (!ctx.live()) return
      ctx.finish()
      results(label('invitations'), result, (email) => email || ctx.program(program_id))
    },
  )
  function update() {
    const isShared = checked(create, 'shared')
    emails.hidden = emails.querySelector('textarea').disabled = isShared
    uses.hidden = uses.querySelector('input').disabled = !isShared
    emails.querySelector('textarea').required = !isShared
    preview.replaceChildren(node('legend', '', t('Recipient preview', 'Aperçu du destinataire')))
    const id = val(create, 'program_id')
    if (id)
      preview.append(
        node('strong', '', t('You’re invited to join ', 'Invitation à rejoindre ') + ctx.program(id)),
        muted(
          isShared
            ? t(
                'Sign in with your WayV ID and review the program terms.',
                'Connectez-vous avec votre WayV ID et consultez les conditions.',
              )
            : t(
                'Use the WayV ID tied to this email to review the invitation.',
                'Utilisez le WayV ID lié à cette adresse pour consulter l’invitation.',
              ),
        ),
        small(label('expires_at') + ' · ' + date(val(create, 'expires_at'))),
      )
    else
      preview.append(
        muted(
          t(
            'Select a program to preview the invitation.',
            'Sélectionnez un programme pour prévisualiser l’invitation.',
          ),
        ),
      )
  }
  create.oninput = update
  create.onchange = update
  update()
  popup(label('invitations'), create)
}
export function releaseForm(ctx, x = {}) {
  if (x.status === 'published' || x.status === 'withdrawn') {
    const withdraw = form(t('Withdraw release', 'Retirer la version'), [], async () => {
      if (
        !(await ask(
          t(
            'Stop new downloads? Existing signed links can still work until they expire. Withdrawal is permanent.',
            'Arrêter les nouveaux téléchargements ? Les liens signés restent valides jusqu’à leur expiration. Ce retrait est définitif.',
          ),
          t('Withdraw', 'Retirer'),
        ))
      )
        return
      await ctx.save('admin_release', { id: x.id, status: 'withdrawn' })
    })
    popup(
      x.product + ' · ' + x.version,
      muted(
        t(
          'Published versions are immutable. Create a new build to make changes.',
          'Les versions publiées sont immuables. Créez une nouvelle compilation pour apporter des changements.',
        ),
      ),
      fieldsOf(x, [
        'status',
        'version',
        'build',
        'architecture',
        'channel',
        'release_date',
        'notes',
        'issues',
        'requirements',
        'size_bytes',
        'sha256',
        'path',
        'invitation_id',
      ]),
      facts([
        [t('Supported hardware', 'Matériel pris en charge'), x.hardware],
        [label('program_id'), ctx.program(x.program_id)],
      ]),
      x.status === 'published' ? withdraw : null,
    )
    return
  }
  const text = { type: 'textarea', maxLength: 2000 }
  const required = { required: true, maxLength: 64 }
  const status = field('status', x.status || 'draft', { choices: ['draft', 'published'] })
  const content = [
    div(
      'grid',
      field('product', x.product, { ...required, maxLength: 120 }),
      field('version', x.version, required),
      field('build', x.build, required),
      field('architecture', x.architecture, required),
    ),
    div(
      'grid',
      field('channel', x.channel || 'internal', {
        choices: ['internal', 'developer_preview', 'alpha', 'beta', 'rc', 'stable'],
      }),
      programField(ctx, x.program_id),
    ),
    field('invitation_id', x.invitation_id, {
      maxLength: 36,
      pattern: '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}',
      hint: t(
        'Optional. Require redemption of this specific invitation in addition to program membership.',
        'Facultatif. Exigez l’utilisation de cette invitation précise en plus de l’adhésion au programme.',
      ),
    }),
    field('notes', x.notes, { ...text, required: true }),
    field('issues', x.issues, text),
    div(
      'grid',
      field('hardware', x.hardware, { ...text, title: t('Supported hardware', 'Matériel pris en charge') }),
      field('requirements', x.requirements, text),
    ),
    section(
      t('Private artifact', 'Fichier privé'),
      muted(
        t(
          'Upload and verify the file in private storage before publishing. Enter an object path, never a public or signed URL.',
          'Déposez et vérifiez le fichier dans le stockage privé avant publication. Indiquez le chemin de l’objet et évitez toute URL publique ou signée.',
        ),
      ),
      field('path', x.path, { maxLength: 512, required: true }),
      field('sha256', x.sha256, {
        required: true,
        minLength: 64,
        maxLength: 64,
        pattern: '[A-Fa-f0-9]{64}',
        spellcheck: false,
      }),
      field('size_bytes', x.size_bytes, {
        required: true,
        type: 'number',
        step: 1,
        min: 1,
        max: Number.MAX_SAFE_INTEGER,
      }),
    ),
    div(
      'grid',
      status,
      field('release_date', dateInput(x.release_date || Date.now()), {
        type: 'datetime-local',
        required: true,
      }),
    ),
    dateHint(),
    muted(
      t(
        'Choose Published and a future date to schedule access. Withdrawal stops new download links.',
        'Choisissez Publié et une date future pour planifier l’accès. Le retrait bloque la création de nouveaux liens.',
      ),
    ),
  ]
  const save = form(t('Review changes', 'Vérifier les modifications'), content, async (f, alert) => {
    const data = Object.fromEntries(
      [
        'product',
        'version',
        'build',
        'architecture',
        'channel',
        'program_id',
        'notes',
        'issues',
        'hardware',
        'requirements',
        'path',
        'sha256',
        'status',
      ].map((k) => [k, val(f, k)]),
    )
    if (x.id) data.id = x.id
    data.sha256 = data.sha256.toLowerCase()
    data.size_bytes = Number(val(f, 'size_bytes'))
    data.invitation_id = val(f, 'invitation_id') || null
    data.release_date = iso(val(f, 'release_date'))
    if (
      !/^[A-Za-z0-9_-][A-Za-z0-9._/-]*$/.test(data.path) ||
      data.path.includes('..') ||
      data.path.startsWith('/') ||
      data.path.split('/').some((p) => ['.', '..', ''].includes(p)) ||
      /[:?#\\]/.test(data.path)
    ) {
      alert.textContent = t(
        'Use a relative object path without URL parameters.',
        'Indiquez un chemin relatif sans paramètres d’URL.',
      )
      return
    }
    const state =
      data.status === 'published' && Date.parse(data.release_date) > Date.now() ? 'scheduled' : data.status
    const scope = data.invitation_id
      ? t('Specific invitation required', 'Invitation précise requise')
      : t('All members of this program', 'Tous les membres du programme')
    if (
      !(await ask(
        [
          data.product,
          data.version,
          data.build,
          label(state),
          date(data.release_date),
          ctx.program(data.program_id),
          scope,
        ].join(' · '),
      ))
    )
      return
    await ctx.save('admin_release', data)
  })
  popup(x.id ? x.product + ' · ' + x.version : t('New release', 'Nouvelle version'), save)
}
export function announcement(ctx) {
  const targets = [
    option('', t('Choose a group', 'Choisir un groupe')),
    option(':founders', t('Founding Members', 'Membres fondateurs')),
    ...ctx.programChoices(),
  ]
  return panel(
    t('Member announcement', 'Annonce aux membres'),
    form(
      t('Review announcement', 'Vérifier l’annonce'),
      [
        field('target', '', { choices: targets, required: true, title: t('Audience', 'Destinataires') }),
        pair('title', {}, { maxLength: 160, required: true }),
        pair('body', {}, { type: 'textarea', maxLength: 2000, required: true }),
      ],
      async (f) => {
        const subject = val(f, 'target')
        const target = f.elements.namedItem('target').selectedOptions[0].textContent
        if (
          !(await ask(
            t('Publish to ', 'Publier pour ') + target + ' ? ' + val(f, 'title') + ' · ' + val(f, 'title_fr'),
            t('Publish', 'Publier'),
          ))
        )
          return
        const data = Object.fromEntries(['title', 'title_fr', 'body', 'body_fr'].map((k) => [k, val(f, k)]))
        await ctx.save('admin_announce', {
          ...data,
          ...(subject === ':founders' ? { founders: true } : { program_id: subject }),
        })
      },
    ),
  )
}
export async function settings(ctx, container) {
  const loading = muted(t('Loading…', 'Chargement…'))
  container.append(loading)
  try {
    const x = await ctx.request('admin_settings', {})
    if (!ctx.live()) return
    const controls = form(
      t('Save settings', 'Enregistrer les réglages'),
      [
        muted(t('Already allocated', 'Numéros attribués') + ' · ' + number(x.founder_count)),
        field('founder_enabled', x.founder_enabled, {
          type: 'checkbox',
          title: t(
            'Allow eligible new members to opt in',
            'Permettre aux nouveaux membres admissibles de s’inscrire',
          ),
        }),
        field('founder_limit', x.founder_limit, {
          type: 'number',
          min: x.founder_count,
          max: 1000000,
          step: 1,
          required: true,
          title: t('Membership limit', 'Nombre maximal de membres'),
        }),
        small(
          t(
            'Existing numbers remain assigned. Staff and development accounts are excluded.',
            'Les numéros existants restent attribués. Les comptes du personnel et de test sont exclus.',
          ),
        ),
      ],
      async (f) => {
        const founder_enabled = checked(f, 'founder_enabled')
        const founder_limit = Number(val(f, 'founder_limit'))
        if (
          !(await ask(
            [
              founder_enabled
                ? t('Open enrollment', 'Ouvrir les inscriptions')
                : t('Close enrollment', 'Fermer les inscriptions'),
              number(founder_limit),
            ].join(' · '),
          ))
        )
          return
        await ctx.save('admin_settings', { founder_enabled, founder_limit })
      },
    )
    loading.replaceWith(panel(t('Founding Members', 'Membres fondateurs'), controls))
  } catch (error) {
    if (ctx.live()) loading.replaceWith(errorText(failure(error)))
  }
}
