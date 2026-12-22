import { api } from './client.js'
import {
  t,
  tr,
  date,
  h,
  text,
  note,
  meta,
  flow,
  actions,
  line,
  card,
  section,
  facts,
  glyph,
  link,
  here,
  openTab,
  signin,
  btn,
  task,
  field,
  check,
  form,
  sheet,
  confirmAction,
} from './view.js'

const titles = {
  draft: ['Draft', 'Brouillon'],
  submitted: ['Submitted', 'Envoyée'],
  under_review: ['In review', 'En évaluation'],
  waitlisted: ['Waitlisted', 'Liste d’attente'],
  invited: ['Invited', 'Invitation reçue'],
  accepted: ['Accepted', 'Acceptée'],
  declined: ['Declined', 'Refusée'],
  suspended: ['Suspended', 'Suspendu'],
  withdrawn: ['Withdrawn', 'Retirée'],
  expired: ['Expired', 'Expirée'],
  active: ['Member', 'Membre'],
  manual: ['By application', 'Sur demande'],
  auto: ['Open enrollment', 'Inscription ouverte'],
  invite: ['Invitation only', 'Sur invitation'],
  closed: ['Closed', 'Fermé'],
  scheduled: ['Coming soon', 'À venir'],
  registered: ['Registered', 'Inscription reçue'],
  approved: ['Approved', 'Approuvée'],
  revoked: ['Access revoked', 'Accès retiré'],
  open: ['Open', 'En cours'],
}
export const status = (k) => (titles[k] ? t(...titles[k]) : t('Unavailable', 'Indisponible'))
export const badge = (k) =>
  h('span', 'badge ' + (k === 'active' || k === 'approved' ? 'verified' : ''), status(k))
export const state = (p) =>
  p.mode === 'closed' || Date.parse(p.closes_at) <= Date.now()
    ? 'closed'
    : Date.parse(p.opens_at) > Date.now()
      ? 'scheduled'
      : p.mode
export const applies = (p) => ['manual', 'auto'].includes(state(p))
export const programTitle = (catalog, key) => tr(catalog.find((p) => p.id === key) || {}, 'name') || key
const stdTerms = () =>
  t(
    'Use pre-release software only on hardware you are authorized to test. Back up your data first. Builds may be unstable. Keep restricted files and invitations private. You can leave at any time.',
    'Utilisez les versions préliminaires uniquement sur du matériel que vous avez le droit de tester. Sauvegardez vos données. Ces versions peuvent être instables. Gardez les fichiers à accès limité et les invitations confidentiels. Vous pouvez quitter le programme à tout moment.',
  )
const research = () =>
  t(
    'Joining does not authorize collection of your activity or local learning data. Each future study needs separate consent.',
    'L’adhésion n’autorise aucune collecte de vos activités ou données d’apprentissage locales. Chaque étude exige un consentement distinct.',
  )
const developerTerms = () =>
  t(
    'Register only for yourself or an organization you represent. Respect private materials and share only work you have the right to submit. Registration does not grant SDK access or permission to publish software.',
    'Inscrivez-vous pour vous-même ou une organisation que vous représentez. Protégez les documents confidentiels et transmettez uniquement des travaux que vous avez le droit de soumettre. L’inscription ne donne ni accès au SDK ni le droit de publier des logiciels.',
  )
function conditions(p) {
  return flow(
    tr(p, 'terms') ? text(tr(p, 'terms')) : text(stdTerms()),
    p.id === 'research' && text(research()),
    check(
      'agree',
      t('I accept the terms for this program', 'J’accepte les conditions du programme') +
        ' · v' +
        p.terms_version,
      false,
      true,
    ),
  )
}
function schedule(p) {
  const start = p.opens_at && Date.parse(p.opens_at) > Date.now()
  return start
    ? note(t('Opens ', 'Début le ') + date(p.opens_at, true))
    : p.closes_at
      ? note(t('Closes ', 'Fin le ') + date(p.closes_at, true))
      : null
}
function requirements(p) {
  return [tr(p, 'eligibility') && note(tr(p, 'eligibility')), schedule(p)]
}
const publicSignIn = (tab) =>
  actions(
    link(t('Create WayV ID', 'Créer un WayV ID'), signin(tab, true), 'primary'),
    link(t('Sign in', 'Se connecter'), signin(tab), 'secondary'),
  )
export function landing(area, user, catalog) {
  const dev = area === 'developers'
  const tab = dev ? 'developer' : 'programs'
  const title = dev
    ? t('WayV Developer Program', 'Programme de développement WayV')
    : t('Early Access', 'Accès anticipé')
  const lead = dev
    ? t(
        'Tell us what you want to build for WaveOS. Register for free as an individual or an organization.',
        'Que souhaitez-vous créer pour WaveOS? Inscrivez-vous gratuitement à titre individuel ou au nom d’une organisation.',
      )
    : t(
        'Help test Aurora on your hardware, preview new builds or share your ideas. Choose the programs that fit you.',
        'Testez Aurora sur votre matériel, découvrez de nouvelles versions ou partagez vos idées. Choisissez les programmes qui vous conviennent.',
      )
  const hero = h(
    'div',
    'hero ' + (dev ? 'code' : 'testing'),
    h(
      'div',
      'hero-copy',
      meta('WaveOS Aurora'),
      h('h1', '', title),
      text(lead),
      user
        ? actions(
            openTab(
              dev ? t('Developer portal', 'Portail de développement') : t('My programs', 'Mes programmes'),
              tab,
              'primary',
            ),
          )
        : publicSignIn(tab),
    ),
  )
  const items = catalog.filter((p) => !dev || p.id === 'developer')
  return h(
    'div',
    'landing',
    hero,
    dev &&
      section(
        t('From idea to application', 'De l’idée à la demande'),
        h(
          'div',
          'columns',
          flow(
            meta('01'),
            h('h3', '', t('Tell us about your app', 'Décrivez votre appli')),
            note(
              t(
                'Choose your languages and categories, and tell us which tools you’ll need.',
                'Indiquez vos langages, les catégories et les outils dont vous aurez besoin.',
              ),
            ),
          ),
          flow(
            meta('02'),
            h('h3', '', t('Apply for access', 'Demandez l’accès')),
            note(
              t(
                'Follow your application in WayV ID. Organization verification is separate.',
                'Suivez votre demande dans WayV ID. La vérification des organisations est distincte.',
              ),
            ),
          ),
          flow(
            meta('03'),
            h('h3', '', t('Get developer resources', 'Accédez aux ressources')),
            note(
              t(
                'See approved SDK downloads, release notes, announcements and support in one place.',
                'Retrouvez les SDK autorisés, les notes de version, les annonces et l’assistance.',
              ),
            ),
          ),
        ),
      ),
    section(
      dev ? t('Enrollment', 'Inscription') : t('Explore programs', 'Découvrir les programmes'),
      card(
        items.length
          ? items.map((p) =>
              line(
                flow(
                  h('h3', '', tr(p, 'name')),
                  text(tr(p, 'description')),
                  requirements(p),
                  p.id === 'research' && note(research()),
                ),
                flow(
                  badge(state(p)),
                  applies(p) &&
                    (p.id === 'developer' && !dev
                      ? link(t('Learn more', 'En savoir plus'), here('/developers/'))
                      : link(
                          t('Apply', 'Postuler'),
                          user ? accountTarget(p) : signin(p.id === 'developer' ? 'developer' : 'programs'),
                          'secondary',
                        )),
                ),
              ),
            )
          : note(t('No programs are listed right now.', 'Aucun programme n’est affiché pour le moment.')),
      ),
    ),
    dev
      ? flow(
          text(developerTerms()),
          link(t('All early access programs', 'Tous les programmes'), here('/early-access/')),
        )
      : flow(
          text(
            t(
              'You can use WaveOS offline without a WayV ID. Joining a program does not subscribe you to marketing.',
              'Vous pouvez utiliser WaveOS hors ligne sans WayV ID. Aucune inscription à des offres promotionnelles n’est nécessaire.',
            ),
          ),
          link(t('WayV Developer Program', 'Programme de développement WayV'), here('/developers/')),
        ),
  )
}
function accountTarget(p) {
  return here('/account/', p.id === 'developer' ? 'developer' : 'programs')
}
function applyEditor(p, app, update) {
  const questions = p.questions || []
  const f = form(
    t('Submit application', 'Envoyer la demande'),
    async (data, submitter) => {
      const draft = submitter?.name === 'draft'
      const answers = Object.fromEntries(questions.map((q, i) => [q.key, data['q' + i]]))
      const result = await api('apply', { program_id: p.id, answers, draft, terms_version: p.terms_version })
      await update(status(result.status))
    },
    text(tr(p, 'description')),
    ...requirements(p),
    questions.map((q, i) =>
      field(
        'q' + i,
        tr(q, 'label') + (q.required ? '' : t(' (optional)', ' (facultatif)')),
        app?.answers?.[q.key],
        { kind: 'textarea', required: !!q.required, maxLength: 1500 },
      ),
    ),
    h('h3', '', t('Program terms', 'Conditions du programme')),
    conditions(p),
  )
  const draft = h('button', 'secondary', t('Save draft', 'Enregistrer le brouillon'))
  draft.type = 'submit'
  draft.formNoValidate = true
  draft.name = 'draft'
  f.querySelector(':scope > .actions').append(draft)
  sheet(tr(p, 'name'), f)
}
async function preview(payload, update, me) {
  const p = await api('preview_invite', payload)
  if (p.id === 'developer' && !me.developer)
    return sheet(
      tr(p, 'name'),
      text(
        t(
          'Register your developer profile first, then reopen this invitation.',
          'Créez d’abord votre profil de développement, puis rouvrez cette invitation.',
        ),
      ),
      openTab(t('Developer portal', 'Portail de développement'), 'developer', 'primary'),
    )
  sheet(
    tr(p, 'name'),
    form(
      t('Accept invitation', 'Accepter l’invitation'),
      async () => {
        await api('redeem', { ...payload, terms_version: p.terms_version })
        await update(t('Invitation accepted.', 'Invitation acceptée.'))
      },
      text(tr(p, 'description')),
      ...requirements(p),
      conditions(p),
    ),
  )
}
export function programs({ me, catalog, update }, token) {
  const codeForm = form(
    t('Review invitation', 'Vérifier l’invitation'),
    ({ code }) => preview({ code }, update, me),
    field('code', t('Invitation code', 'Code d’invitation'), token || '', {
      required: true,
      maxLength: 256,
      autocomplete: 'off',
      spellcheck: false,
    }),
  )
  const invites = section(
    t('Invitations', 'Invitations'),
    card(
      me.invitations.map((i) =>
        line(
          flow(
            h('h3', '', programTitle(catalog, i.program_id)),
            i.expires_at && note(t('Expires ', 'Expire le ') + date(i.expires_at, true)),
          ),
          task(t('Review', 'Consulter'), () => preview({ id: i.id }, update, me)),
        ),
      ),
      codeForm,
    ),
  )
  const absent = me.applications.filter((a) => !catalog.some((p) => p.id === a.program_id))
  return [
    invites,
    section(
      t('Programs and applications', 'Programmes et demandes'),
      card(
        catalog.length
          ? catalog.map((p) => programLine(p, me, update))
          : note(t('No programs are available.', 'Aucun programme disponible.')),
        absent.map((a) => line(a.program_id, badge(a.status))),
      ),
    ),
  ]
}
function programLine(p, me, update, inDev = false) {
  const app = me.applications.find((a) => a.program_id === p.id)
  const member = me.memberships.find((m) => m.program_id === p.id)
  const joined = member?.status === 'active'
  const withdrawable =
    joined || ['submitted', 'draft', 'under_review', 'waitlisted', 'invited'].includes(app?.status)
  const editable =
    !(p.id === 'developer' && me.developer?.status === 'revoked') &&
    !joined &&
    member?.status !== 'suspended' &&
    (!app || ['draft', 'declined', 'withdrawn', 'expired'].includes(app.status))
  const action =
    inDev || p.id !== 'developer' || me.developer
      ? applies(p) &&
        editable &&
        btn(
          app?.status === 'draft' ? t('Continue', 'Continuer') : t('Apply', 'Postuler'),
          () => applyEditor(p, app, update),
          'primary',
        )
      : openTab(t('Developer portal', 'Portail de développement'), 'developer', 'secondary')
  const refreshTerms =
    app &&
    ['accepted', 'under_review', 'submitted', 'waitlisted'].includes(app.status) &&
    app.terms_version !== p.terms_version &&
    btn(
      t('Review updated terms', 'Nouvelles conditions'),
      () =>
        sheet(
          tr(p, 'name'),
          form(
            t('Accept terms', 'Accepter les conditions'),
            async () => {
              await api('accept_terms', { program_id: p.id, terms_version: p.terms_version })
              await update(t('Terms accepted.', 'Conditions acceptées.'))
            },
            conditions(p),
          ),
        ),
      'primary',
    )
  const leave = joined ? t('Leave program', 'Quitter le programme') : t('Withdraw', 'Retirer')
  const review = () =>
    sheet(
      tr(p, 'name'),
      flow(
        app.answers &&
          facts(
            (p.questions || []).reduce((out, q) => {
              out[tr(q, 'label')] = app.answers[q.key]
              return out
            }, Object.create(null)),
          ),
        note(t('Last updated ', 'Mise à jour le ') + date(app.updated_at, true)),
        badge(app.status),
      ),
    )
  return line(
    flow(
      h('h3', '', tr(p, 'name')),
      text(tr(p, 'description')),
      requirements(p),
      actions(
        badge(joined ? 'active' : member?.status === 'suspended' ? 'suspended' : app?.status || state(p)),
        app && btn(t('Details', 'Détails'), review, 'plain'),
      ),
    ),
    actions(
      action,
      refreshTerms,
      withdrawable &&
        btn(
          leave,
          () =>
            confirmAction(
              leave,
              tr(p, 'name') +
                ' · ' +
                t(
                  'This ends your current participation and associated download access.',
                  'Votre participation actuelle et votre accès aux téléchargements associés prendront fin.',
                ),
              leave,
              async () => {
                await api('withdraw', { program_id: p.id })
                await update(t('Participation ended.', 'Participation terminée.'))
              },
            ),
          'secondary',
        ),
    ),
  )
}
export function developer({ me, catalog, update }) {
  const p = catalog.find((p) => p.id === 'developer')
  const d = me.developer || {}
  const profile = form(
    me.developer
      ? t('Update profile', 'Mettre à jour le profil')
      : t('Register for free', 'S’inscrire gratuitement'),
    async (data) => {
      await api('developer_save', data)
      await update(
        t(
          'Profile saved. Submit your program application separately.',
          'Profil enregistré. Envoyez votre demande d’adhésion séparément.',
        ),
      )
    },
    me.developer &&
      note(
        t(
          'Changing the organization name or profile type resets organization verification and SDK access.',
          'La modification du nom de l’organisation ou du type de profil annule la vérification de l’organisation et l’accès au SDK.',
        ),
      ),
    h(
      'div',
      'grid',
      field('kind', t('Register as', 'Type de profil'), d.kind || 'individual', {
        choices: {
          individual: t('Individual', 'Particulier'),
          organization: t('Organization', 'Organisation'),
        },
      }),
      field('organization', t('Organization name', 'Nom de l’organisation'), d.organization, {
        maxLength: 160,
      }),
    ),
    h(
      'div',
      'grid',
      ...[
        ['website', t('Website', 'Site Web')],
        ['portfolio', 'Portfolio'],
        ['github', 'GitHub'],
      ].map(([name, title]) =>
        field(name, title, d[name], {
          kind: 'url',
          maxLength: 512,
          placeholder: 'https://',
          pattern: 'https://.+',
        }),
      ),
    ),
    h(
      'div',
      'grid',
      field('languages', t('Programming languages', 'Langages de programmation'), d.languages, {
        maxLength: 400,
      }),
      field('categories', t('Application categories', 'Catégories d’applis'), d.categories, {
        maxLength: 400,
      }),
    ),
    field('planned_apps', t('Planned applications', 'Applis envisagées'), d.planned_apps, {
      kind: 'textarea',
      maxLength: 1500,
    }),
    field('interests', t('Development interests', 'Intérêts de développement'), d.interests, {
      kind: 'textarea',
      maxLength: 1500,
    }),
    h('h3', '', t('Developer agreement', 'Entente de développement')),
    text(developerTerms()),
    check(
      'agreement',
      t('I accept the developer agreement', 'J’accepte l’entente de développement'),
      false,
      true,
    ),
  )
  const toggleOrg = () => {
    const visible = profile.elements.kind.value === 'organization'
    const input = profile.elements.organization
    input.required = visible
    input.disabled = !visible
    input.closest('label').hidden = !visible
  }
  profile.elements.kind.onchange = toggleOrg
  toggleOrg()
  return [
    me.developer &&
      card(
        line(
          flow(
            h('h2', '', d.organization || t('Individual developer', 'Profil individuel')),
            d.kind === 'organization' &&
              note(
                d.org_verified
                  ? t('Organization verified', 'Organisation vérifiée')
                  : t('Organization not verified', 'Organisation non vérifiée'),
              ),
          ),
          badge(d.status),
        ),
        p && programLine(p, me, update, true),
      ),
    section(
      t('Developer profile', 'Profil de développement'),
      card(
        !me.developer &&
          text(
            t(
              'First register a profile. Then apply to the developer program. All profile details are optional except the organization name for an organization.',
              'Créez un profil, puis présentez une demande. Seul le nom de l’organisation est obligatoire si vous en représentez une.',
            ),
          ),
        profile,
      ),
    ),
    section(
      t('SDK and documentation', 'SDK et documentation'),
      card(
        text(
          d.sdk_access
            ? t(
                'SDK access granted. Authorized packages and release notes appear in Downloads.',
                'Accès au SDK accordé. Les fichiers autorisés et les notes de version figurent dans Téléchargements.',
              )
            : t(
                'SDK access requires separate approval. No SDK is available to this profile.',
                'L’accès au SDK exige une autorisation distincte. Aucun SDK disponible pour ce profil.',
              ),
        ),
        actions(
          openTab(t('Downloads', 'Téléchargements'), 'downloads', 'secondary'),
          openTab(t('Developer support', 'Aide au développement'), 'feedback', 'secondary'),
        ),
      ),
    ),
    section(
      t('Developer announcements', 'Annonces de développement'),
      notifications(
        me.notifications.filter((n) => n.kind === 'developer'),
        update,
      ),
    ),
  ]
}
export function notifications(items, update) {
  return card(
    items.length
      ? items.map((n) =>
          line(
            flow(h('h3', '', tr(n, 'title')), text(tr(n, 'body')), note(date(n.created_at, true))),
            !n.read_at &&
              task(t('Mark as read', 'Marquer comme lu'), async () => {
                await api('read', { id: n.id })
                await update()
              }),
          ),
        )
      : note(t('No messages yet.', 'Aucun message pour le moment.')),
  )
}
