export function destination(next,lang) {
 const safe='/account/?lang='+lang
 if(next==='admin')return '/admin/id/?lang='+lang
 if(next==='legacy')return '/admin/?lang='+lang
 if(!next||!/^\/(account|admin(?:\/id)?|developers|early-access)\/?(?:\?lang=(?:fr|en))?(?:#[a-z-]+)?$/.test(next))return safe
 const u=new URL(next,'https://wayvstore.com')
 return u.pathname.replace(/\/?$/,'/')+'?lang='+lang+u.hash
}
