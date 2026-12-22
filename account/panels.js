import { api, security, avatar, avatarURL, deleteAccount, download } from './client.js'
import {
  lang,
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
  btn,
  task,
  field,
  check,
  form,
  sheet,
  toast,
  confirmAction,
} from './view.js'
import { badge, programTitle, notifications } from './programs.js'

export function picture(profile) {
  const portrait = h(
    'div',
    'portrait',
    (profile.display_name || profile.username || 'W').slice(0, 1).toUpperCase(),
  )
  portrait.setAttribute('aria-hidden', 'true')
  if (profile.avatar_path) {
    avatarURL(profile.avatar_path)
      .then((src) => {
        if (!src || !portrait.isConnected) return
        const img = h('img')
        img.alt = ''
        img.onload = () => portrait.replaceChildren(img)
        img.src = src
      })
      .catch(() => {})
  }
  return portrait
}
const founderLine = (f) => [
  h('span', 'founder', t('Founding Member', 'Membre fondateur') + ' № ' + f.number),
  note(date(f.created_at)),
]
const buildTitle = (r) => r.product + ' ' + r.version + ' · ' + r.build
const actionTitles = () => {
  const labels = {
    accept_terms: t('New terms accepted', 'Nouvelles conditions acceptées'),
    enroll: t('WayV ID created', 'WayV ID créé'),
    profile: t('Profile updated', 'Profil mis à jour'),
    device_save: t('Device saved', 'Appareil enregistré'),
    device_remove: t('Device removed', 'Appareil supprimé'),
    apply: t('Application updated', 'Demande mise à jour'),
    withdraw: t('Participation withdrawn', 'Participation annulée'),
    redeem: t('Invitation accepted', 'Invitation acceptée'),
    developer_save: t('Developer profile updated', 'Profil de développement mis à jour'),
    support: t('Message sent', 'Message envoyé'),
    consent: t('Preferences updated', 'Préférences mises à jour'),
    read: t('Notification read', 'Notification lue'),
    export: t('Data exported', 'Données exportées'),
    authorize_download: t('Download authorized', 'Téléchargement autorisé'),
    sign_in: t('Signed in', 'Connexion'),
  }
  return (key) => labels[key] || t('Account activity', 'Activité du compte')
}
function activity(me, limit = 20) {
  const title = actionTitles()
  return section(
    t('Recent activity', 'Activité récente'),
    card(
      me.activity.length
        ? me.activity
            .slice(0, limit)
            .map((a) => line(h('span', '', title(a.action)), note(date(a.created_at, true))))
        : note(t('No activity to show.', 'Aucune activité à afficher.')),
    ),
  )
}
export function overview({ me, catalog, update }) {
  const p = me.profile
  const unread = me.notifications.filter((n) => !n.read_at)
  const active = me.memberships.filter((m) => m.status === 'active')
  const pending = me.applications.filter((a) =>
    ['draft', 'submitted', 'under_review', 'waitlisted', 'invited'].includes(a.status),
  )
  const next = me.invitations.length
    ? ['programs', t('Review invitations', 'Consulter les invitations')]
    : me.releases.length
      ? ['downloads', t('View available builds', 'Voir les versions disponibles')]
      : pending.length
        ? ['programs', t('Track applications', 'Suivre les demandes')]
        : active.length
          ? ['feedback', t('Share feedback', 'Donner mon avis')]
          : ['programs', t('Explore programs', 'Découvrir les programmes')]
  const list = (title, rows, tab, msg) =>
    section(title, card(rows.length ? rows.map(([name, s]) => line(openTab(name, tab), s)) : note(msg)))
  const title = (k) => programTitle(catalog, k)
  return [
    h(
      'div',
      'welcome',
      picture(p),
      flow(
        meta('WayV ID'),
        h('h1', '', p.display_name || p.username || p.public_id),
        note(me.email),
        actions(
          p.display_name || p.username ? meta(p.public_id) : false,
          me.founder && founderLine(me.founder),
        ),
      ),
      openTab([next[1], glyph('arrow-right')], next[0], 'bright'),
    ),
    h(
      'div',
      'split',
      list(
        t('My programs', 'Mes programmes'),
        active.map((m) => [title(m.program_id), badge('active')]),
        'programs',
        t('No active memberships.', 'Aucune adhésion active.'),
      ),
      list(
        t('Applications', 'Demandes'),
        pending.map((a) => [title(a.program_id), badge(a.status)]),
        'programs',
        t('No pending applications.', 'Aucune demande en attente.'),
      ),
      list(
        t('Invitations', 'Invitations'),
        me.invitations.map((i) => [title(i.program_id), badge('invited')]),
        'programs',
        t('No outstanding invitations.', 'Aucune invitation en attente.'),
      ),
      list(
        t('Available builds', 'Versions disponibles'),
        me.releases.map((r) => [buildTitle(r), note(r.architecture)]),
        'downloads',
        t('Your account has no builds yet.', 'Aucune version disponible pour votre compte.'),
      ),
    ),
    unread.length > 0 &&
      section(
        t('Unread notifications', 'Notifications non lues'),
        notifications(unread.slice(0, 3), update),
        openTab(t('All notifications', 'Toutes les notifications'), 'notifications'),
      ),
    activity(me, 5),
  ]
}
export function profile({ me, update }) {
  const p = me.profile
  const upload = field('avatar', t('Choose an image', 'Choisir une image'), '', {
    kind: 'file',
    required: true,
    accept: 'image/jpeg,image/png,image/webp',
    help: t(
      'PNG, JPEG or WebP · 5 MB maximum · 24 megapixels maximum',
      'PNG, JPEG ou WebP · 5 Mo maximum · 24 mégapixels maximum',
    ),
  })
  const saveImage = async (file) => {
    const path = await avatar(file)
    await api('profile', { avatar_path: path })
    await update(t('Photo updated.', 'Photo mise à jour.'))
  }
  const imageForm = form(t('Save photo', 'Enregistrer la photo'), (v) => saveImage(v.avatar), upload)
  const dataForm = form(
    t('Save changes', 'Enregistrer'),
    async (data) => {
      await api('profile', data)
      const url = new URL(location.href)
      url.searchParams.set('lang', data.language)
      history.replaceState(null, '', url)
      await update(data.language === 'fr' ? 'Profil enregistré.' : 'Profile saved.')
    },
    h(
      'div',
      'grid',
      field('display_name', t('Display name', 'Nom affiché'), p.display_name, {
        maxLength: 80,
        autocomplete: 'nickname',
      }),
      field('username', t('Username', 'Nom d’utilisateur'), p.username, {
        minLength: 3,
        maxLength: 32,
        pattern: '[A-Za-z0-9_]{3,32}',
        help: t(
          '3–32 letters, digits or underscores.',
          'De 3 à 32 lettres, chiffres ou traits de soulignement.',
        ),
      }),
      field('country', t('Country or region', 'Pays ou région'), p.country, {
        maxLength: 80,
        autocomplete: 'country-name',
      }),
      field('language', t('Preferred language', 'Langue préférée'), p.language || lang, {
        choices: { en: 'English', fr: 'Français' },
      }),
    ),
    field('visibility', t('Profile visibility', 'Visibilité du profil'), p.visibility, {
      choices: { private: t('Private', 'Privé'), public: t('Public', 'Public') },
      help: t(
        'A public link shares your display name and username. Your email and devices stay private.',
        'Un lien public partage votre nom affiché et votre nom d’utilisateur. Votre courriel et vos appareils restent privés.',
      ),
    }),
    me.founder &&
      check(
        'show_badge',
        t(
          'Show my Founding Member badge on my public profile',
          'Afficher mon insigne de membre fondateur sur mon profil public',
        ),
        me.founder.show_badge,
      ),
  )
  return [
    card(
      line(
        actions(
          picture(p),
          flow(
            h('h2', '', p.public_id),
            text(me.email),
            note(t('Joined ', 'Inscription le ') + date(p.created_at)),
          ),
        ),
        actions(
          btn(t('Change photo', 'Changer la photo'), () =>
            sheet(t('Profile photo', 'Photo de profil'), imageForm),
          ),
          p.avatar_path &&
            btn(
              t('Remove', 'Supprimer'),
              () =>
                confirmAction(
                  t('Remove photo?', 'Supprimer la photo?'),
                  t('The current photo will be removed.', 'La photo actuelle sera supprimée.'),
                  t('Remove', 'Supprimer'),
                  () => saveImage(null),
                ),
              'plain',
            ),
        ),
      ),
      me.founder && actions(...founderLine(me.founder)),
      p.visibility === 'public' &&
        link(
          t('View public profile', 'Voir le profil public'),
          here('/account/') + '&profile=' + encodeURIComponent(p.public_id),
          '',
          true,
        ),
    ),
    card(dataForm),
  ]
}
export function protection({ me }) {
  const box = h('div', 'flow securityPanel')
  const panel = card(box)
  queueMicrotask(async () => {
    if (!box.isConnected) return
    try {
      await security(box, lang)
    } catch {
      box.replaceChildren(
        text(
          t(
            'Couldn’t load security settings. Refresh to try again.',
            'Impossible de charger les réglages de sécurité. Actualisez la page.',
          ),
        ),
      )
    }
  })
  return [panel, activity(me)]
}
const deviceFields = () => ({
  manufacturer: t('Manufacturer', 'Fabricant'),
  model: t('Model', 'Modèle'),
  cpu: t('Processor', 'Processeur'),
  gpu: t('Graphics', 'Carte graphique'),
  ram_gb: t('RAM (GB)', 'Mémoire (Go)'),
  storage: t('Storage', 'Stockage'),
  os: t('Current operating system', 'Système d’exploitation actuel'),
  compatibility: t('Compatibility notes', 'Notes de compatibilité'),
})
export function devices({ me, update }) {
  const labels = deviceFields()
  const editor = (row = {}) =>
    sheet(
      row.id ? t('Edit device', 'Modifier l’appareil') : t('Add a device', 'Ajouter un appareil'),
      form(
        t('Save device', 'Enregistrer l’appareil'),
        async (data) => {
          if (data.ram_gb) data.ram_gb = Number(data.ram_gb)
          else data.ram_gb = null
          await api('device_save', { ...data, id: row.id })
          await update(t('Device saved.', 'Appareil enregistré.'))
        },
        note(
          t(
            'Only the model is required. Leave out serial numbers and personal information.',
            'Seul le modèle est obligatoire. N’incluez ni numéro de série ni renseignements personnels.',
          ),
        ),
        h(
          'div',
          'grid',
          Object.entries(labels).map(([key, title]) =>
            field(
              key,
              title,
              row[key],
              key === 'ram_gb'
                ? { kind: 'number', min: 1, max: 65536 }
                : key === 'compatibility'
                  ? { kind: 'textarea', maxLength: 1200 }
                  : { maxLength: 160, required: key === 'model' },
            ),
          ),
        ),
      ),
    )
  return [
    line(
      text(
        t(
          'Add the physical hardware you want to test. WayV ID never scans your computer.',
          'Ajoutez le matériel physique à tester. WayV ID n’analyse jamais votre ordinateur.',
        ),
      ),
      btn([glyph('plus'), t('Add device', 'Ajouter un appareil')], () => editor(), 'primary'),
    ),
    me.devices.length
      ? me.devices.map((d) =>
          card(
            line(
              h('h2', '', d.model),
              actions(
                btn(t('Edit', 'Modifier'), () => editor(d)),
                btn(
                  t('Remove', 'Supprimer'),
                  () =>
                    confirmAction(
                      t('Remove this device?', 'Supprimer cet appareil?'),
                      d.model,
                      t('Remove', 'Supprimer'),
                      async () => {
                        await api('device_remove', { id: d.id })
                        await update(t('Device removed.', 'Appareil supprimé.'))
                      },
                    ),
                  'plain',
                ),
              ),
            ),
            facts(
              Object.fromEntries(
                Object.keys(labels)
                  .filter((k) => k !== 'model')
                  .map((k) => [labels[k], d[k]]),
              ),
            ),
          ),
        )
      : card(note(t('You haven’t registered any devices.', 'Aucun appareil enregistré.'))),
    link(t('Browse WaveOS compatibility', 'Consulter la compatibilité WaveOS'), here('/compatibility/')),
  ]
}
const channels = () => ({
  internal: t('Internal', 'Interne'),
  developer_preview: t('Developer preview', 'Aperçu de développement'),
  alpha: 'Alpha',
  beta: t('Beta', 'Bêta'),
  rc: t('Release candidate', 'Version candidate'),
  stable: 'Stable',
})
export function downloads({ me, update, catalog }) {
  const outdated = me.applications.some(
    (a) =>
      a.status === 'accepted' &&
      catalog.some((p) => p.id === a.program_id && a.terms_version !== p.terms_version),
  )
  const build = (id) => me.releases.find((x) => x.id === id)
  return [
    outdated &&
      card(
        text(
          t(
            'Review updated program terms to restore access to affected downloads.',
            'Consultez les nouvelles conditions pour rétablir l’accès aux téléchargements concernés.',
          ),
        ),
        openTab(t('Review programs', 'Consulter les programmes'), 'programs'),
      ),
    text(
      t(
        'Only releases authorized for your account appear here. Read the requirements and verify the checksum before installing.',
        'Seules les versions autorisées pour votre compte s’affichent ici. Lisez la configuration requise et vérifiez la somme de contrôle avant l’installation.',
      ),
    ),
    me.releases.length
      ? me.releases.map((r) =>
          card(
            line(
              flow(
                meta(channels()[r.channel] || r.channel),
                h('h2', '', buildTitle(r)),
                note(r.architecture + ' · ' + date(r.release_date)),
              ),
              task(
                [glyph('download'), t('Download', 'Télécharger')],
                async () => {
                  await download(r.id)
                  await update(t('Download authorized.', 'Téléchargement autorisé.'))
                },
                'primary',
              ),
            ),
            facts({
              [t('Release notes', 'Notes de version')]: r.notes,
              [t('Known issues', 'Problèmes connus')]: r.issues,
              [t('Hardware', 'Matériel')]: r.hardware,
              [t('Requirements', 'Configuration requise')]: r.requirements,
              [t('Size', 'Taille')]:
                Number(r.size_bytes).toLocaleString(t('en-CA', 'fr-CA')) + t(' bytes', ' octets'),
              'SHA-256': r.sha256,
            }),
          ),
        )
      : card(
          h('h2', '', t('No builds available', 'Aucune version disponible')),
          note(
            t(
              'When a release is approved for your programs, it will appear here.',
              'Les versions autorisées pour vos programmes s’afficheront ici.',
            ),
          ),
          openTab(t('My programs', 'Mes programmes'), 'programs'),
        ),
    section(
      t('Download authorizations', 'Autorisations de téléchargement'),
      card(
        me.downloads.length
          ? me.downloads.map((d) =>
              line(
                h(
                  'span',
                  '',
                  build(d.release_id)
                    ? buildTitle(build(d.release_id))
                    : t('Unavailable release', 'Version indisponible'),
                ),
                note(date(d.created_at, true)),
              ),
            )
          : note(t('No downloads yet.', 'Aucun téléchargement.')),
      ),
    ),
  ]
}
const labels = () => ({
  product: t('Product announcements', 'Annonces de produits'),
  marketing: t('Marketing emails', 'Courriels promotionnels'),
  research: t('Research invitations', 'Invitations à des études'),
  hardware: t('Hardware research', 'Études sur le matériel'),
  diagnostics: t('Optional diagnostics', 'Diagnostics facultatifs'),
  developer: t('Developer communications', 'Communications de développement'),
})
export function communication({ me, update }) {
  const names = labels()
  return section(
    t('Communication preferences', 'Préférences de communication'),
    card(
      note(
        t(
          'These choices are optional. Security notices remain enabled. Research and diagnostics never start data collection automatically.',
          'Ces choix sont facultatifs. Les alertes de sécurité restent actives. La recherche et les diagnostics ne déclenchent aucune collecte automatique.',
        ),
      ),
      Object.entries(names).map(([key, title]) => {
        const checkbox = check(key, title, me.preferences[key] === true)
        const input = checkbox.querySelector('input')
        input.onchange = async () => {
          input.disabled = true
          try {
            await api('consent', { key, granted: input.checked })
            await update(t('Preference saved.', 'Préférence enregistrée.'))
          } catch {
            input.checked = !input.checked
            toast(t('Couldn’t save your preference.', 'Impossible d’enregistrer votre préférence.'))
          } finally {
            input.disabled = false
          }
        }
        return checkbox
      }),
    ),
  )
}
export function inbox(ctx) {
  const { me, update } = ctx
  return [
    me.notifications.some((n) => !n.read_at) &&
      actions(
        task(t('Mark all as read', 'Tout marquer comme lu'), async () => {
          await api('read')
          await update()
        }),
      ),
    notifications(me.notifications, update),
    communication(ctx),
  ]
}
function exportData(publicId) {
  return task(t('Export my data', 'Exporter mes données'), async () => {
    const blob = new Blob([JSON.stringify(await api('export'), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = link('JSON', url)
    a.download = 'WayV-ID-' + publicId + '.json'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  })
}
export function privacy(ctx) {
  const { me } = ctx
  const labelsByKey = {
    ...Object.fromEntries(ctx.catalog.map((p) => ['program:' + p.id, tr(p, 'name')])),
    ...labels(),
    terms: t('Terms of use', 'Conditions d’utilisation'),
    privacy: t('Privacy notice', 'Avis de confidentialité'),
    developer_agreement: t('Developer agreement', 'Entente de développement'),
  }
  return [
    card(
      h('h2', '', t('Your information', 'Vos renseignements')),
      text(
        t(
          'Review what you’ve shared. Your account is separate from Wave Intelligence learning on your device.',
          'Vérifiez ce que vous avez partagé. Votre compte est distinct de l’apprentissage de Wave Intelligence sur votre appareil.',
        ),
      ),
      actions(
        openTab(t('My profile', 'Mon profil'), 'profile'),
        openTab(t('Devices', 'Appareils'), 'devices'),
        openTab(t('Leave a program', 'Quitter un programme'), 'programs'),
      ),
      note(
        t(
          'Download a JSON copy of your account, devices, applications and consent records. Store it somewhere private.',
          'Téléchargez une copie JSON de votre compte, de vos appareils, de vos demandes et de vos consentements. Conservez-la en lieu sûr.',
        ),
      ),
      actions(
        exportData(me.profile.public_id),
        link(t('Privacy notice', 'Avis de confidentialité'), here('/privacy/')),
      ),
    ),
    communication(ctx),
    section(
      t('Consent history', 'Historique des consentements'),
      card(
        me.consents.length
          ? me.consents.map((c) =>
              line(
                flow(
                  h('strong', '', labelsByKey[c.key] || c.key),
                  note(date(c.created_at, true) + (c.version ? ' · v' + c.version : '')),
                ),
                h('span', 'badge', c.granted ? t('Accepted', 'Accepté') : t('Withdrawn', 'Retiré')),
              ),
            )
          : note(t('No consent records.', 'Aucun consentement enregistré.')),
      ),
    ),
    card(
      h('h2', '', t('Delete WayV ID', 'Supprimer WayV ID')),
      text(
        t(
          'Deletion ends access to your programs, invitations and builds. Export your data first.',
          'La suppression met fin à l’accès aux programmes, invitations et versions. Exportez d’abord vos données.',
        ),
      ),
      actions(
        task(t('Delete account', 'Supprimer le compte'), () => deleteAccount(lang), 'secondary danger'),
      ),
    ),
  ]
}
export function support({ me, update }) {
  const names = {
    feedback: t('Feedback', 'Commentaires'),
    support: t('Account support', 'Aide au compte'),
    developer: t('Developer support', 'Aide au développement'),
  }
  return [
    card(
      form(
        t('Send message', 'Envoyer'),
        async (data) => {
          await api('support', data)
          await update(t('Message sent.', 'Message envoyé.'))
        },
        field('category', t('Topic', 'Sujet'), me.developer ? 'developer' : 'feedback', { choices: names }),
        field('subject', t('Subject', 'Objet'), '', { maxLength: 160, required: true }),
        field('body', t('Message', 'Message'), '', {
          kind: 'textarea',
          maxLength: 4000,
          required: true,
          help: t(
            'Do not include passwords, private documents or personal details.',
            'N’ajoutez aucun mot de passe, document privé ou renseignement personnel.',
          ),
        }),
      ),
    ),
    section(
      t('Previous messages', 'Messages précédents'),
      card(
        me.support.length
          ? me.support.map((s) =>
              flow(
                line(h('h3', '', s.subject), badge(s.status)),
                note(names[s.category] + ' · ' + date(s.created_at)),
                text(s.body),
                s.response && h('blockquote', '', h('strong', '', 'WayV'), text(s.response)),
              ),
            )
          : note(t('No previous messages.', 'Aucun message précédent.')),
      ),
    ),
  ]
}
