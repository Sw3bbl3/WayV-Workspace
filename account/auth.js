import {supa,check,api,assurance,signOut} from './config.js'
import {destination} from './redirect.js'
import {readPreferences} from '/preferences.js'
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search)
const lang=(params.get('lang')||readPreferences().language||navigator.language).startsWith('fr')?'fr':'en'
document.documentElement.lang=lang
const t=(en,fr)=>lang==='fr'?fr:en
const create=location.pathname.startsWith('/account/create')
const dest=destination(params.get('next'),lang)
const form=$('login'),options=$('options')
let stage='email',email='',founder=false,factor=null,mode='otp'
const link=(label,url)=>{const a=document.createElement('a');a.textContent=label;a.href=url;return a}
const toggle=new URL(location.href);toggle.searchParams.set('lang',t('fr','en'))
$('lang').href=toggle.href;$('lang').textContent=t('Français','English')
$('privacy').textContent=t('Privacy','Confidentialité');$('legal').textContent=t('Terms','Conditions');$('support').textContent=t('Help','Aide')
function action(label,fn){
 const b=document.createElement('button')
 b.className='link';b.type='button';b.textContent=label;b.onclick=fn;options.append(b)
}
function field(id,text,type,autocomplete){
 const l=document.createElement('label'),input=document.createElement('input')
 input.id=id;input.type=type;input.autocomplete=autocomplete;input.required=true
 l.append(text,input);form.append(l)
 return input
}
function box(id,required,...words){
 const label=document.createElement('label'),input=document.createElement('input'),copy=document.createElement('span')
 input.type='checkbox';input.id=id;input.required=required;copy.append(...words)
 label.append(input,copy);form.append(label)
}
function draw(s){
 stage=s;form.replaceChildren();options.replaceChildren();$('notice').textContent=''
 const code=s==='code',mfa=s==='mfa',pw=mode==='password',recover=mode==='recover'
 const title=mfa?t('Two-step verification','Vérification en deux étapes'):code?t('Check your inbox','Consultez vos courriels'):create?t('Create your WayV ID','Créez votre WayV ID'):recover?t('Recover your account','Récupérez votre compte'):t('Sign in to WayV ID','Connexion à WayV ID')
 document.title=title;$('title').textContent=title
 $('help').textContent=mfa?t('Enter the code from your authenticator app.','Saisissez le code de votre application d’authentification.'):code?t('If eligible, a code will arrive at ','Si la demande est admissible, un code sera envoyé à ')+email+t('. It expires in 10 minutes.','. Il expire dans 10 minutes.'):create?t('One account for previews, devices and developer tools. WaveOS also works offline without an account.','Un compte pour les essais, les appareils et les outils de développement. WaveOS fonctionne aussi hors ligne sans compte.'):pw?t('Use your account password.','Utilisez le mot de passe du compte.'):t('We’ll email you a one-time code.','Nous vous enverrons un code à usage unique.')
 if(code||mfa){
 const c=field('code',t('Verification code','Code de vérification'),'text','one-time-code')
 c.inputMode='numeric';c.maxLength=6;c.pattern='[0-9]{6}'
 action(mfa?t('Sign out','Se déconnecter'):t('Start over','Recommencer'),async()=>{if(mfa)await signOut();draw('email')})
 }else{
 field('email',t('Email address','Courriel'),'email','username').value=email
 if(pw)field('password',t('Password','Mot de passe'),'password','current-password')
 if(create){
 box('terms',true,t('I agree to the ','J’accepte les '),link(t('terms','conditions'),'/terms/'),t(' and acknowledge the ',' et j’ai lu l’'),link(t('privacy notice','avis de confidentialité'),'/privacy/'),'.')
 box('founder',false,t('Count me in for Founding Member recognition if eligible. No marketing emails.','Je souhaite devenir membre fondateur si je suis admissible. Aucun courriel publicitaire.'))
 }else{
 action(pw||recover?t('Use an email code','Utiliser un code par courriel'):t('Use a password','Utiliser un mot de passe'),()=>{mode=pw||recover?'otp':'password';draw('email')})
 if(pw)action(t('Forgot password?','Mot de passe oublié?'),()=>{mode='recover';draw('email')})
 }
 options.append(link(create?t('Already a member? Sign in','Déjà membre? Se connecter'):t('Create a WayV ID','Créer un WayV ID'),'/account/'+(create?'sign-in':'create')+'/?lang='+lang+'&next='+encodeURIComponent(dest)))
 }
 const b=document.createElement('button');b.id='submit';b.textContent=code||mfa?t('Verify','Vérifier'):pw?t('Sign in','Se connecter'):t('Send code','Envoyer un code');form.append(b)
 $('title').focus({preventScroll:true})
}
async function finish(){
 if(await assurance()){
 factor=check(await supa.auth.mfa.listFactors()).totp[0]?.id
 if(!factor)throw Error()
 draw('mfa');return
 }
 if(create&&!check(await supa.auth.getSession()).session)throw Error()
 if(create&&!(await api('me')).profile)await api('enroll',{terms:true,privacy:true,language:lang,founder})
 if(mode==='recover')location.replace('/account/?lang='+lang+'#security')
 else location.replace(dest)
}
form.onsubmit=async e=>{
 e.preventDefault()
 const submit=$('submit');if(submit.disabled)return
 submit.disabled=true;$('notice').textContent=''
 try{
 if(stage==='mfa'){
 check(await supa.auth.mfa.challengeAndVerify({factorId:factor,code:$('code').value}))
 await finish()
 }else if(stage==='code'){
 check(await supa.auth.verifyOtp({email,token:$('code').value,type:mode==='recover'?'recovery':'email'}))
 await finish()
 }else{
 email=$('email').value.trim().toLowerCase()
 founder=$('founder')?.checked===true
 if(mode==='password'){
 const password=$('password').value;$('password').value=''
 check(await supa.auth.signInWithPassword({email,password}));await finish();return
 }
 const {error}=mode==='recover'?await supa.auth.resetPasswordForEmail(email):await supa.auth.signInWithOtp({email,options:{shouldCreateUser:create}})
 if(error&&[429,500,502,503].includes(error.status))throw error
 draw('code')
 }
 }catch(err){
 $('notice').textContent=err.status===429?t('Too many requests. Try again later.','Trop de demandes. Réessayez plus tard.'):stage==='email'?t('Unable to sign in. Check your details and try again.','Connexion impossible. Vérifiez les informations et réessayez.'):t('Verification failed. Check your code or request another one.','Échec de la vérification. Vérifiez le code ou demandez-en un autre.')
 }finally{submit.disabled=false}
}
draw('email')
if(params.get('mfa')==='1'&&!create&&check(await supa.auth.getSession()).session)await finish()
