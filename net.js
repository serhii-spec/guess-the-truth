// Підключення. Кімната: pravda_rooms/{CODE}, гравець пише лише pravda_rooms/{CODE}/players/{uid}.
// З ?mock в адресі замість Firebase працює MockDB на localStorage: кожна вкладка — окремий гравець.
const Net=(()=>{
  const COL='pravda_rooms',SDK='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  const lib=src=>new Promise((r,j)=>{const s=document.createElement('script');s.src=src;s.onload=r;s.onerror=()=>{s.remove();j(Error('lib'))};document.head.append(s)});
  const limit=(p,ms)=>Promise.race([p,new Promise((_,j)=>setTimeout(()=>j(Error('net')),ms))]);
  const fire=async()=>{
    if(!window.firebase?.firestore){await lib(SDK+'app-compat.js');await Promise.all([lib(SDK+'auth-compat.js'),lib(SDK+'firestore-compat.js')])}
    if(!firebase.apps.length){firebase.initializeApp(window.FIREBASE_CONFIG);firebase.firestore().settings({ignoreUndefinedProperties:true,experimentalAutoDetectLongPolling:true,merge:true})}
    const auth=firebase.auth(),db=firebase.firestore(),ref=c=>db.collection(COL).doc(c);
    // Спершу чекаємо збережений вхід, щоб після перезавантаження uid був той самий
    const user=await limit(new Promise((r,j)=>{const off=auth.onAuthStateChanged(u=>{off();r(u)},j)}),12000)||(await limit(auth.signInAnonymously(),12000)).user,uid=user.uid;
    return{uid,
      get:async c=>{const s=await limit(ref(c).get(),12000);return s.exists?s.data():null},
      create:(c,data)=>limit(db.runTransaction(async t=>{if((await t.get(ref(c))).exists)throw Error('taken');t.set(ref(c),data)}),12000),
      change:(c,fn)=>limit(db.runTransaction(async t=>{const s=await t.get(ref(c)),p=s.exists&&fn(s.data());if(p)t.update(ref(c),p)}),12000),
      me:async c=>{const s=await limit(ref(c).collection('players').doc(uid).get(),12000);return s.exists?s.data():null},
      put:(c,patch)=>ref(c).collection('players').doc(uid).set(patch,{mergeFields:Object.keys(patch)}),
      watch(c,cb,bad){let room,ps,ok=false;const go=()=>room&&ps&&cb(room,ps,ok);
        const a=ref(c).onSnapshot(s=>{if(s.exists){room=s.data();go()}},bad);
        const b=ref(c).collection('players').onSnapshot({includeMetadataChanges:true},s=>{ok=!s.metadata.fromCache;ps=s.docs.map(d=>({...d.data(),id:d.id}));go()},bad);
        return()=>{a();b()}}}};
  const mock=()=>{
    let uid=sessionStorage.getItem('mock.uid');if(!uid)sessionStorage.setItem('mock.uid',uid='u'+Math.random().toString(36).slice(2,10));
    const K=c=>`mock.${COL}/${c}`,rd=k=>JSON.parse(localStorage.getItem(k)||'null'),subs=new Set(),ping=()=>setTimeout(()=>subs.forEach(f=>f()));
    const wr=(k,v)=>{localStorage.setItem(k,JSON.stringify(v));ping()};addEventListener('storage',ping);
    return{uid,get:async c=>rd(K(c)),create:async(c,d)=>{if(rd(K(c)))throw Error('taken');wr(K(c),d)},
      change:async(c,fn)=>{const d=rd(K(c)),p=d&&fn(d);if(p)wr(K(c),{...d,...p})},
      me:async c=>rd(K(c)+'/players/'+uid),put:async(c,p)=>{const k=K(c)+'/players/'+uid;wr(k,{...rd(k),...p})},
      watch(c,cb){const f=()=>{const room=rd(K(c)),pre=K(c)+'/players/';if(room)cb(room,Object.keys(localStorage).filter(k=>k.startsWith(pre)).map(k=>({...rd(k),id:k.slice(pre.length)})),true)};subs.add(f);ping();return()=>subs.delete(f)}}};
  let ready;const MOCK=/[?&]mock\b/.test(location.search);
  return{MOCK,lib,connect(){return ready??=(MOCK?Promise.resolve(mock()):fire()).catch(e=>{ready=null;throw e})}};
})();
