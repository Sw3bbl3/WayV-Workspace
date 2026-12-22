import {publishable} from '/campaign.js'
import {createClient} from './sdk.js'
export const base='https://abdkqojsuehsbeykiuok.supabase.co'
if(!window.isSecureContext||window.top!==window.self||(!['wayvstore.com','www.wayvstore.com','employee.wayvstore.com'].includes(location.hostname)&&!base.startsWith('http://127.0.0.1:')))throw Error('Untrusted environment')
export const supa=createClient(base,publishable,{auth:{storageKey:'wayv-id-v1',storage:sessionStorage,persistSession:true,detectSessionInUrl:false,flowType:'pkce',autoRefreshToken:true}})
export function check(result){if(result.error)throw new Error(result.error.message);return result.data}
export const api=async(action,payload={})=>check(await supa.rpc('wayv_id',{action,payload}))
export const signOut=async()=>check(await supa.auth.signOut({scope:'local'}))
export async function assurance(){
 const {currentLevel,nextLevel}=check(await supa.auth.mfa.getAuthenticatorAssuranceLevel())
 return currentLevel!=='aal2'&&nextLevel==='aal2'
}
export async function auth(){
 if(!(await supa.auth.getSession()).data.session)return null
 const result=await supa.auth.getUser()
 if(result.error||!result.data.user)return null
 if(await assurance()){
 const next=location.pathname+location.search+(location.hash.startsWith('#invite=')?'':location.hash)
 location.replace('/account/sign-in/?mfa=1&next='+encodeURIComponent(next))
 return new Promise(()=>{})
 }
 return result.data.user
}
