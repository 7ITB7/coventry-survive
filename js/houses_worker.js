import {handle,textures} from './houses_core.js'
onmessage=async e=>{const m=e.data;let r=[{},[]];try{if(m.op=='tex'){const t=await textures(m.base,m.size);r=[t,[t.A.buffer,t.B.buffer]]}else r=handle(m)}catch(x){r=[{err:String(x&&x.stack||x)},[]]}postMessage({id:m.id,r:r[0]},r[1])}
postMessage({ready:1})
