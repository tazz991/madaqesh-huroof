(()=>{
const store={};const listeners=[];const connL=[];
const clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));
const TS={__ts:1};
function resolve(v){if(v&&typeof v==='object'){if(v.__ts)return Date.now();const o={};for(const k in v)o[k]=resolve(v[k]);return o}return v}
function notify(){const snap=clone(store.peers||{});listeners.forEach(l=>setTimeout(()=>l(snap),5))}
window.__fbInit=d=>{store.peers=d;notify()};
window.__fbRecv=m=>{if(m.op==='set')(store.peers=store.peers||{})[m.id]=m.v;else if(m.op==='rm'&&store.peers)delete store.peers[m.id];notify()};
function ref(path){
 const parts=path.split('/');
 return {
  set(v){v=resolve(v);if(parts[0]==='mdq1'&&parts.length===3){(store.peers=store.peers||{})[parts[2]]=v;window.__fbSend({op:'set',id:parts[2],v});notify()}return Promise.resolve()},
  remove(){if(parts[0]==='mdq1'&&parts.length===3){if(store.peers)delete store.peers[parts[2]];window.__fbSend({op:'rm',id:parts[2]});notify()}return Promise.resolve()},
  child(k){return ref(path+'/'+k)},
  onDisconnect(){return {remove(){return Promise.resolve()}}},
  on(ev,cb){
   if(path==='.info/connected'){connL.push(cb);setTimeout(()=>cb({val:()=>true}),5)}
   else if(path==='.info/serverTimeOffset')setTimeout(()=>cb({val:()=>0}),0);
   else{const l=snap=>cb({val:()=>snap});listeners.push(l);setTimeout(()=>l(clone(store.peers||{})),5)}
  }
 }
}
window.firebase={apps:[],initializeApp(){this.apps=[1];return {}},app(){return {}},database:Object.assign(()=>({ref}),{ServerValue:{TIMESTAMP:TS}})};
})();
