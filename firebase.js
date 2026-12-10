import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,signInAnonymously} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,collection,addDoc,query,orderBy,limit,onSnapshot,serverTimestamp,runTransaction,getDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {getDatabase,ref,onValue,onDisconnect,set,push,get} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
import {firebaseConfig,eventId as requestedEvent} from './config.js?v=10';
export async function connect(ui){

 const app=initializeApp(firebaseConfig),auth=getAuth(app);await auth.authStateReady();const user=auth.currentUser||(await signInAnonymously(auth)).user;
 const db=getDatabase(app),fs=getFirestore(app); const pointer=await getDoc(doc(fs,'settings','activeEvent')); const eventId=requestedEvent||pointer.data()?.eventId; if(!eventId){ui.noEvent();onSnapshot(doc(fs,'settings','activeEvent'),s=>{if(s.data()?.eventId)location.reload();},ui.error);return;} if(!/^[a-zA-Z0-9_-]{1,100}$/.test(eventId))throw Error('Tədbir linki yanlışdır.'); ui.gateTitle(pointer.data()?.eventId===eventId?pointer.data().title:'Onlayn film-seminar'); const event=doc(fs,'events',eventId),col=collection(event,'comments'); if(!requestedEvent)onSnapshot(doc(fs,'settings','activeEvent'),s=>{if(s.data()?.eventId!==eventId)location.reload();},ui.error);
 onValue(ref(db,'.info/serverTimeOffset'),s=>ui.clock(s.val()||0),ui.error);
 const admission=doc(event,'admissions',user.uid);
 async function redeem(code){code=code.toUpperCase();if(!/^[A-Z0-9_-]{8,100}$/.test(code))throw Error('Bilet formatı yanlışdır.');const ticket=doc(event,'tickets',code);await runTransaction(fs,async tx=>{const a=await tx.get(admission);if(a.exists())return;const t=await tx.get(ticket);if(!t.exists()||t.data().usedBy!==''||t.data().blocked)throw Error('Bilet tapılmadı, bloklanıb və ya istifadə olunub.');tx.update(ticket,{usedBy:user.uid});tx.set(admission,{ticket:code});});start();}
 let started=false;
 function start(){if(started)return;started=true;ui.admitted();onSnapshot(admission,s=>{if(!s.exists())location.reload();},ui.error);
 let watching=false;onSnapshot(event,s=>{ui.event(s.exists()?s.data():null);if(!s.exists()||watching)return;watching=true;
 const presence=ref(db,`presence/${eventId}`),visitors=ref(db,`visitors/${eventId}`),visitor=ref(db,`visitors/${eventId}/${user.uid}`);
 onValue(ref(db,'.info/connected'),async s=>{ui.connection(s.val()===true);if(!s.val())return;try{const session=push(ref(db,`presence/${eventId}/${user.uid}`));await onDisconnect(session).remove();await set(session,true);if(!(await get(visitor)).exists()){try{await set(visitor,true);}catch(e){if(!(await get(visitor)).exists())throw e;}}}catch(e){ui.error(e);}},ui.error);
 onValue(presence,s=>ui.online(Object.keys(s.val() || {}).length),ui.error);onValue(visitors,s=>ui.total(Object.keys(s.val() || {}).length),ui.error);
 let subscriptions=[],items=[];onSnapshot(query(col,orderBy('createdAt','desc'),limit(100)),snap=>{subscriptions.forEach(f=>f());subscriptions=[];items=snap.docs.map(d=>({id:d.id,...d.data(),replies:[]}));ui.render(items);for(const item of items){subscriptions.push(onSnapshot(collection(col,item.id,'replies'),r=>{item.replies=r.docs.map(d=>d.data());ui.render(items);},ui.error));}},ui.error);
 ui.ready((name,text)=>addDoc(col,{name,text,uid:user.uid,createdAt:serverTimestamp()}));
 },ui.error);
 }
 if((await getDoc(admission)).exists())start();else ui.gate(redeem);
}
