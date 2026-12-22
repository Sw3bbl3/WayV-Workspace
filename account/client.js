import {supa,check,auth,signOut,base} from './config.js'
export {auth,signOut,api} from './config.js'
export async function security(container,lang){return (await import('./security.js')).mount(container,lang)}
async function action(action,payload={}){
 const{data,error}=await supa.functions.invoke('wayv-account',{body:{action,...payload}})
 if(error||!data?.ok)throw Error('account_action_failed')
 return data
}
export async function deleteAccount(lang){
 const fr=lang==='fr'
 const choice=prompt(fr?'Cette action est définitive. Écrivez SUPPRIMER pour effacer votre compte et vos appareils.':'This permanently deletes your account and devices. Type DELETE to continue.')
 if(choice!==(fr?'SUPPRIMER':'DELETE'))return
 const r=await action('delete',{confirm:'DELETE'})
 if(r.pending)alert(fr?'Accès fermé. La suppression doit être finalisée par le soutien.':'Access closed. Support needs to finish removing the account.')
 await signOut().catch(()=>sessionStorage.removeItem('wayv-id-v1'))
 location.replace('/')
}
export async function avatar(file){
 if(!file){await action('avatar_remove');return null}
 if(!['image/webp','image/jpeg','image/png'].includes(file.type)||file.size>5*1024*1024)throw Error('invalid_image')
 const pic=await createImageBitmap(file)
 if(pic.width*pic.height>24000000){pic.close();throw Error('invalid_image')}
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=384
 const ctx=canvas.getContext('2d'),s=Math.min(pic.width,pic.height)
 ctx.drawImage(pic,(pic.width-s)/2,(pic.height-s)/2,s,s,0,0,384,384)
 pic.close()
 const data=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!data||data.size>700000)throw Error('invalid_image')
 const png=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(data)})
 return (await action('avatar',{png})).path
}
export async function avatarURL(path){
 if(!path)return null
 return check(await supa.storage.from('wayv-avatars').createSignedUrl(path,300)).signedUrl
}
export async function download(id){
 const {url}=await action('download',{id})
 const target=new URL(url)
 if(target.origin!==base||!target.pathname.startsWith('/storage/v1/object/sign/wayv-builds/'))throw Error('download_unavailable')
 const a=document.createElement('a');a.href=url;a.rel='noopener noreferrer';a.download='';a.click()
}
