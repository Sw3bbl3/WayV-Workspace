export const publishable = 'sb_publishable_1uqbwreD30TJMhZR0Mg0EA__JX7qnQn'
const known=new Set(['github','bluesky','video','social','newsletter','bsky-coves','linkedin-app','fb-start','community','directory','newsletter-dev','linux','windows','bsky-dev','fb-search','yt-screen'])
const via=new URLSearchParams(location.search).get('via')
const optOut=navigator.globalPrivacyControl===true || navigator.doNotTrack==='1'
export const campaign=(!optOut && known.has(via))?via:'direct'
let counted=false
export function countLoad(){
  if(['check','home'].includes(new URLSearchParams(location.search).get('from')))return
  if(counted || optOut || !['wayvstore.com','www.wayvstore.com'].includes(location.hostname) || window.top!==window.self)return
  if(document.visibilityState!=='visible'){
    document.addEventListener('visibilitychange',countLoad,{once:true})
    return
  }
  counted=true
  // The only measurement field is an allowlisted campaign. Never send URLs, form values or an identifier.
  fetch('https://abdkqojsuehsbeykiuok.supabase.co/rest/v1/campaign_load',{
    method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
    headers:{apikey:publishable,'Content-Type':'application/json',Prefer:'return=minimal'},
    body:JSON.stringify({campaign})
  }).catch(()=>{})
}
