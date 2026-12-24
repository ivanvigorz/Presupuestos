// Datos: primero en el móvil y luego en Supabase, para que funcione también sin conexión.
{
const C=window.CONFIG||{},on=!!(C.url&&C.key),sb=on?supabase.createClient(C.url,C.key):null;
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('p.'+k))??d}catch{return d}},put=(k,v)=>{try{localStorage.setItem('p.'+k,JSON.stringify(v));return true}catch{return false}};
const KINDS=['quotes','catalog','company'],mem={},subs={},watch=[];KINDS.forEach(k=>{mem[k]=get(k,{});subs[k]=[]});
let out=get('out',{}),user=get('user',null),running=null;            // out: cambios por subir, uno por documento
const emit=k=>{const docs=Object.values(mem[k]).map(v=>({data:()=>structuredClone(v)}));subs[k].forEach(f=>f({docs}))};
const state=()=>watch.forEach(f=>f({dentro:!on||!!user,cuenta:on&&!!user,pendientes:Object.keys(out).length}));
function write(path,v){const[k,id]=path.split('/');if(v)mem[k][id]=v;else delete mem[k][id];const a=put(k,mem[k]);if(on)out[path]={v,t:Date.now()+Math.random()};const b=put('out',out);emit(k);state();sync();if(!a||!b)throw new Error('sin espacio')}
async function run(){const{data:{session},error}=await sb.auth.getSession();if(!session){if(navigator.onLine&&!error&&user){user=null;put('user',null);state()}return}
 for(const[path,o]of Object.entries(out)){const[kind,id]=path.split('/');const r=o.v?await sb.from('items').upsert({kind,id,data:o.v,updated_at:new Date().toISOString()}):await sb.from('items').delete().match({kind,id});if(r.error)throw r.error;if(out[path]?.t===o.t){delete out[path];put('out',out);state()}}
 const rows=[];for(let i=0;;i+=1000){const r=await sb.from('items').select('kind,id,data').order('kind').order('id').range(i,i+999);if(r.error)throw r.error;rows.push(...r.data);if(r.data.length<1000)break}
 const fresh={quotes:{},catalog:{},company:{}};rows.forEach(x=>{if(fresh[x.kind])fresh[x.kind][x.id]=x.data});
 for(const p in out){const[k,id]=p.split('/');if(out[p].v)fresh[k][id]=out[p].v;else delete fresh[k][id]}
 KINDS.forEach(k=>{if(JSON.stringify(fresh[k])!==JSON.stringify(mem[k])){mem[k]=fresh[k];put(k,mem[k]);emit(k)}})}
let more=false;function sync(){if(!on||!user)return Promise.resolve();if(running){more=true;return running}return running=run().catch(e=>console.warn('sync',e?.message)).finally(()=>{running=null;if(more){more=false;sync()}})}
const b64=b=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(b)});
window.datos={
 db:{doc:p=>({set:async v=>write(p,v),delete:async()=>write(p,null)}),collection:k=>({onSnapshot:f=>{subs[k].push(f);f({docs:Object.values(mem[k]).map(v=>({data:()=>structuredClone(v)}))})}})},
 estado:f=>{watch.push(f);state()},
 entrar:async(email,password)=>{const{data,error}=await sb.auth.signInWithPassword({email,password}).catch(e=>({error:e}));if(error)return error.status===400?'El correo o la contraseña no son correctos.':'No he podido entrar. Comprueba la conexión.';user=data.user.id;put('user',user);state();await sync()},
 salir:async()=>{await sync();if(Object.keys(out).length)return'Hay cambios sin subir. Conéctate a internet antes de salir.';await sb.auth.signOut().catch(()=>{});['quotes','catalog','company','out','user'].forEach(k=>localStorage.removeItem('p.'+k));localStorage.removeItem('draft')},
 fotos:on&&!!C.fotos,
 puedeLeer:()=>on&&!!user&&navigator.onLine,
 leer:async(imgs,text,signal)=>{const{data:{session}}=await sb.auth.getSession();if(!session)throw{code:navigator.onLine?'not_granted':'sin_red'};const images=await Promise.all(imgs.map(b64));let r;
  try{r=await fetch(C.url+'/functions/v1/leer-presupuesto',{method:'POST',signal,headers:{apikey:C.key,authorization:'Bearer '+session.access_token,'content-type':'application/json'},body:JSON.stringify({images,text})})}catch(e){throw{code:signal.aborted?'cancelled':'sin_red'}}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw{code:j.code||'error'};return j}};
addEventListener('online',sync);document.addEventListener('visibilitychange',()=>document.hidden||sync());setInterval(()=>Object.keys(out).length&&sync(),30000);sync();
}
