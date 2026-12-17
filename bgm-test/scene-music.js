import { createBackgroundMusic } from "./background-music.js?v=bgm-20261217-1";

export function createSceneMusic({audio, boardUrl, activityUrl, volume=0.15, onStateChange, onError, makePlayer=createBackgroundMusic, doc=audio.ownerDocument, view=doc?.defaultView}){
  // Reuse one media element and its existing iPad AudioContext/GainNode.
  // Manual enablement survives temporary exclusive screens, but never a manual stop.
  let scene="board", enabled=false, track="board", changing=false;
  const activityVolumeFactor=0.7;
  const clamp=value=>{const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(1,n)):0.15;};
  let boardVolume=clamp(volume);
  const player=makePlayer({audio,volume:boardVolume,onStateChange:state=>{
    if(!changing && enabled && (scene==="board"||scene==="activity")&&!state.playing&&!state.pending) enabled=false;
    publish();
  },onError:message=>{enabled=false;publish();onError?.(message);}});
  function getState(){return {...player.getState(),enabled,scene};}
  function publish(){onStateChange?.(getState());}
  function audible(){return scene==="board"||scene==="activity";}
  function sync(){
    changing=true;
    try {
      if(!enabled||!audible()||doc?.hidden){player.pause();return Promise.resolve(false);}
      if(track!==scene){
        player.pause({reset:true});
        track=scene;
        audio.src=track==="board"?boardUrl:activityUrl;
        applyTrackVolume();
      }
      const state=player.getState();
      if(state.playing||state.pending)return Promise.resolve(state.playing);
      return player.start();
    }finally{changing=false;publish();}
  }
  function applyTrackVolume(){player.setVolume(boardVolume*(track==="activity"?activityVolumeFactor:1));}
  function setVolume(value){boardVolume=clamp(value);applyTrackVolume();return boardVolume;}
  function setScene(next){
    if(!["board","activity","waiting","freeze","ending"].includes(next))throw new Error("Unknown music scene");
    if(scene===next)return Promise.resolve(player.getState().playing);
    scene=next;
    if(next==="ending")enabled=false;
    return sync();
  }
  function pause(options={}){
    enabled=false;changing=true;
    try{player.pause(options);}finally{changing=false;publish();}
  }
  function toggle(){if(enabled){pause();return Promise.resolve(false);}if(doc?.hidden||!audible())return Promise.resolve(false);enabled=true;return sync();}
  view?.addEventListener?.("pagehide",()=>pause());
  doc?.addEventListener?.("visibilitychange",()=>{if(doc.hidden)pause();});
  return {getState,setScene,pause,toggle,setVolume};
}
