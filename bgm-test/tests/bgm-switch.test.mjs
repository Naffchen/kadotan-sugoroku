import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createSceneMusic} from "../scene-music.js";
import {createDiceWaiting} from "../dice-wait.js";
import {makeActivityTrack} from "../activity-track.js";
class FakeDocument extends EventTarget {
  hidden=false; defaultView=new EventTarget(); activeElement=null;
  querySelector(){return null}
}
class FakeAudio extends EventTarget {
  paused=true; ended=false; error=null; currentTime=0; volume=1; autoplay=false; loop=false; muted=false; playRequests=0; _src="";
  constructor(document){super();this.ownerDocument=document}
  get src(){return this._src}
  set src(v){this._src=v;this.currentTime=0;this.paused=true;this.error=null}
  play(){this.playRequests++;this.paused=false;return Promise.resolve().then(()=>{if(!this.paused)this.dispatchEvent(new Event("playing"))})}
  pause(){if(!this.paused){this.paused=true;queueMicrotask(()=>this.dispatchEvent(new Event("pause")))}}
  load(){this.error=null}
}
class FakeElement extends EventTarget {
  open=false; dataset={}; textContent=""; value=""; innerHTML=""; attrs={};
  constructor(doc){super();this.ownerDocument=doc;this.children={}}
  setAttribute(k,v){this.attrs[k]=v}
  querySelector(sel){return this.children[sel]??=(new FakeElement(this.ownerDocument))}
  showModal(){this.open=true}
  close(){this.open=false;queueMicrotask(()=>this.dispatchEvent(new Event("close")))}
}
const doc=new FakeDocument(),audio=new FakeAudio(doc),waitAudio=new FakeAudio(doc);audio.src="board";waitAudio.src="wait";
let errors=[], selected=[], changes=[];
const music=createSceneMusic({audio,boardUrl:"board",activityUrl:"activity",volume:0.15,onError:x=>errors.push(x),onStateChange:s=>changes.push(s)});
let dialog=new FakeElement(doc);
const waiting=createDiceWaiting({dialog,audio:waitAudio,backgroundMusic:music,canOpen:()=>true,onSelect:v=>selected.push(v),getDiceMax:()=>3});
const settle=()=>new Promise(r=>setImmediate(r));
const verify=(name,condition)=>{assert.ok(condition,name);console.log("PASS",name)};
function click(el,attr,value){const e=new Event("click");const target={closest:()=>({hasAttribute:k=>k===attr,dataset:{diceValue:String(value)}})};Object.defineProperty(e,"target",{value:target});el.dispatchEvent(e);}
verify("initial manual start required",audio.paused&&waitAudio.paused&&!music.getState().enabled);
await music.toggle();verify("board starts and loops",!audio.paused&&audio.loop&&audio.src==="board");
waiting.open();await settle();verify("waiting exclusive",audio.paused&&!waitAudio.paused&&music.getState().enabled);
click(dialog,"data-wait-music-toggle");await settle();verify("waiting music off, board remains suppressed",audio.paused&&waitAudio.paused);
click(dialog,"data-dice-value",2);await settle();verify("wait selection returns board",!audio.paused&&waitAudio.paused&&selected[0]===2);
await music.setScene("activity");verify("activity switches source, loops",audio.src==="activity"&&!audio.paused&&audio.loop&&waitAudio.paused);
verify("activity uses 70% of board volume",Math.abs(audio.volume-0.105)<1e-9);
music.setVolume(0.4);verify("activity slider respects ratio",Math.abs(audio.volume-0.28)<1e-9);
const requests=audio.playRequests;await music.setScene("activity");verify("rerender doesn't restart track",audio.playRequests===requests);
await music.setScene("board");verify("board automatically resumes",audio.src==="board"&&!audio.paused);
verify("board volume automatically restored",Math.abs(audio.volume-0.4)<1e-9);
await music.setScene("freeze");verify("freeze cue stays silent",audio.paused&&waitAudio.paused&&music.getState().enabled);
await music.setScene("board");verify("freeze exit restores board",!audio.paused);
await music.setScene("activity");music.setVolume(0);verify("zero stays silent",audio.volume===0);music.setVolume(0.15);await music.toggle();await music.setScene("board");verify("manual stop in activity persists",audio.paused&&!music.getState().enabled);
waiting.open();await settle();verify("waiting audio independently controlled",!waitAudio.paused&&audio.paused);
waiting.close();await settle();verify("no ordinary BGM after manual stop",audio.paused&&waitAudio.paused&&!music.getState().enabled);
await music.toggle();waiting.open();await settle();doc.hidden=true;doc.dispatchEvent(new Event("visibilitychange"));doc.hidden=false;waiting.close();await settle();verify("tab switch resets manual permission",audio.paused&&waitAudio.paused&&!music.getState().enabled);
await music.toggle();await music.setScene("ending");await music.setScene("board");verify("ending clears auto playback",audio.paused&&!music.getState().enabled);
await music.toggle();music.pause({reset:true});await music.setScene("activity");verify("reset stops through next activity",audio.paused&&!music.getState().enabled);
await music.setScene("board");
audio.play=()=>{audio.paused=true;return Promise.reject(Object.assign(new Error("autoplay blocked"),{name:"NotAllowedError"}))};
await music.toggle();verify("autoplay rejection is recoverable and not falsely playing",!music.getState().enabled&&!music.getState().playing&&errors.length===1);
const url=makeActivityTrack();const mp3=await readFile(new URL(url));
verify("activity track points to bundled MP3",new URL(url).pathname.endsWith("/assets/activity-bgm.mp3")&&mp3.subarray(0,3).toString()==="ID3"&&mp3.length>100000);
let created=0,level=0;
class FakeContext extends EventTarget{
  state="running";currentTime=0;destination={};
  createGain(){return {gain:{value:1,setValueAtTime(n){level=n;}},connect(){}};}
  createMediaElementSource(){created++;return {connect(){}};}
}
const gainDoc=new FakeDocument();gainDoc.defaultView.webkitAudioContext=FakeContext;
const gainAudio=new FakeAudio(gainDoc);gainAudio.src="board";
const gainMusic=createSceneMusic({audio:gainAudio,boardUrl:"board",activityUrl:url,volume:0.15});
await gainMusic.toggle();verify("WebKit gain path uses board volume",Math.abs(level-0.15)<1e-9&&gainAudio.volume===1);
await gainMusic.setScene("activity");verify("WebKit gain reduces activity volume",Math.abs(level-0.105)<1e-9&&gainAudio.src===url&&created===1);
gainMusic.setVolume(0.5);verify("WebKit gain applies slider proportion",Math.abs(level-0.35)<1e-9);
await gainMusic.setScene("board");verify("WebKit gain restores board volume",Math.abs(level-0.5)<1e-9&&created===1);
