import {supa,check,api,signOut} from './config.js'
export async function mount(root,lang,message=''){
 const t=(a,b)=>lang==='fr'?b:a
 const user=check(await supa.auth.getUser()).user
 const me=await api('me')
 const factors=check(await supa.auth.mfa.listFactors())
 const make=(tag,text='',className='')=>{const n=document.createElement(tag);n.textContent=text;n.className=className;return n}
 const notice=make('p',message,'note')
 notice.setAttribute('role','status')
 const error=()=>{notice.textContent=t('This action could not be completed. Check the details and sign in again if needed.','Action impossible. Vérifiez les renseignements et reconnectez-vous au besoin.');notice.scrollIntoView({block:'nearest'})}
 const again=txt=>mount(root,lang,txt)
 const btn=(label,fn)=>{
 const b=make('button',label,'secondary')
 b.type='button'
 b.onclick=async()=>{b.disabled=true;notice.textContent='';try{await fn()}catch{error()}finally{b.disabled=false}}
 return b
 }
 const field=(label,type,autocomplete)=>{
 const l=make('label',label,'field'),input=make('input')
 input.type=type;input.autocomplete=autocomplete;input.required=true
 if(autocomplete==='one-time-code'){input.pattern='[0-9]{6}';input.maxLength=6;input.inputMode='numeric'}
 if(type==='password'){input.minLength=14;input.maxLength=72}
 l.append(input);return l
 }
 function form(fields,submit,fn){
 const f=make('form','','flow'),b=make('button',submit,'primary')
 f.method='post';f.append(...fields,b)
 f.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;b.disabled=true;notice.textContent='';try{await fn(...Array.from(f.querySelectorAll('input'),i=>i.value))}catch{error()}finally{b.disabled=false}}
 return f
 }
 const main=make('div','','flow')
 const identity=make('p',user.email+' · '+t('Email verified','Courriel vérifié'))
 const mailbox=make('div','','flow')
 mailbox.append(btn(t('Change email','Changer de courriel'),()=>{
 const address=field(t('New email','Nouveau courriel'),'email','email')
 mailbox.replaceChildren(form([address],t('Send verification codes','Envoyer les codes'),async next=>{
 check(await supa.auth.updateUser({email:next.trim()}))
 const step=(address,current)=>{
 mailbox.replaceChildren(make('p',t('Enter the code sent to ','Saisissez le code envoyé à ')+address),
 form([field(t('Email code','Code par courriel'),'text','one-time-code')],t('Confirm','Confirmer'),async token=>{
 check(await supa.auth.verifyOtp({email:address,type:'email_change',token}))
 if(current)step(next.trim(),false)
 else await again(t('Email updated.','Courriel mis à jour.'))
 }))
 }
 step(user.email,true)
 }))
 }))
 const password=make('div','','flow')
 password.append(btn(t('Set or change password','Définir ou changer le mot de passe'),()=>{
 password.replaceChildren(form([field(t('New password · 14 characters minimum','Nouveau mot de passe · 14 caractères minimum'),'password','new-password'),field(t('Repeat password','Confirmer le mot de passe'),'password','new-password')],t('Save password','Enregistrer'),async (a,b)=>{
 if(a!==b){notice.textContent=t('Passwords must match.','Les mots de passe doivent être identiques.');return}
 check(await supa.auth.updateUser({password:a,data:{needs_password_change:false}}))
 check(await supa.auth.signOut({scope:'others'}))
 await again(t('Password updated. Other sessions are signed out.','Mot de passe modifié. Les autres sessions sont fermées.'))
 }))
 }))
 const mfa=make('div','','flow')
 const heading=make('h2',t('Two-step verification','Vérification en deux étapes'))
 const has=factors.totp.length>0
 const enroll=btn(t('Set up an authenticator','Configurer un authentificateur'),async()=>{
 for(const old of factors.all.filter(f=>f.status==='unverified'&&f.factor_type==='totp'))check(await supa.auth.mfa.unenroll({factorId:old.id}))
 const factor=check(await supa.auth.mfa.enroll({factorType:'totp',issuer:'WayV ID'}))
 const qr=make('img');qr.src=factor.totp.qr_code;qr.width=190;qr.height=190;qr.alt=t('Authenticator enrollment code','Code pour l’authentificateur')
 const manual=make('details');manual.append(make('summary',t('Enter key manually','Saisir la clé manuellement')),make('code',factor.totp.secret))
 manual.style.overflowWrap='anywhere'
 mfa.replaceChildren(make('p',t('Scan this private code with an authenticator app. Keep a secure backup of your app.','Balayez ce code privé avec une application d’authentification. Conservez une sauvegarde sécurisée.')),qr,manual,
 form([field(t('Six-digit code','Code à six chiffres'),'text','one-time-code')],t('Enable','Activer'),async code=>{
 check(await supa.auth.mfa.challengeAndVerify({factorId:factor.id,code})); await again(t('Two-step verification enabled.','Vérification en deux étapes activée.'))
 }),btn(t('Cancel','Annuler'),async()=>{check(await supa.auth.mfa.unenroll({factorId:factor.id}));await again('')}))
 })
 if(has){
 mfa.append(make('p',t('Your authenticator is active.','Votre authentificateur est actif.')))
 if(!me.roles.length)mfa.append(btn(t('Remove authenticator','Retirer l’authentificateur'),async()=>{
 if(!confirm(t('Remove the extra sign-in check?','Supprimer cette vérification à la connexion?')))return
 check(await supa.auth.mfa.unenroll({factorId:factors.totp[0].id}));await supa.auth.refreshSession();await again('')
 }))
 }else mfa.append(enroll)
 const sessions=make('div','','flow')
 sessions.append(make('h2',t('Sessions','Sessions')))
 for(const s of me.sessions)sessions.append(make('p',(s.current?t('This session','Cette session'):t('Other session','Autre session'))+' · '+new Date(s.created_at).toLocaleString(lang+'-CA')))
 sessions.append(btn(t('Sign out of other sessions','Fermer les autres sessions'),async()=>{
 check(await supa.auth.signOut({scope:'others'}));await again(t('Other sessions closed.','Autres sessions fermées.'))
 }))
 const recovery=make('p',t('If you forget your password, use an email code at sign-in. Losing an authenticator requires a support review.','Si vous oubliez votre mot de passe, connectez-vous par code courriel. En cas de perte de l’authentificateur, contactez le soutien.'))
 main.append(make('h2',t('Sign-in methods','Modes de connexion')),identity,mailbox,password,recovery,heading,mfa,sessions)
 root.replaceChildren(notice,main)
}
