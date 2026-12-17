export function makeActivityTrack(){
  // Set to "./assets/activity-bgm.mp3" after the final track is chosen.
  const replacement="";
  if(replacement)return new URL(replacement,import.meta.url).href;
  // Original, soft eight-beat demo melody. PCM WAV, no external sound source.
  const rate=22050, beat=0.6, notes=[60,64,67,64,62,65,69,67], n=Math.round(rate*beat*notes.length);
  const buffer=new ArrayBuffer(44+n*2), v=new DataView(buffer);
  const ascii=(p,s)=>{for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i));};
  ascii(0,"RIFF");v.setUint32(4,36+n*2,true);ascii(8,"WAVE");ascii(12,"fmt ");v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
  ascii(36,"data");v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){
    const t=i/rate,b=Math.min(notes.length-1,Math.floor(t/beat)),p=t-b*beat,f=440*Math.pow(2,(notes[b]-69)/12);
    const env=Math.min(1,p/.025)*Math.max(0,Math.min(1,(beat-p)/.11))*Math.exp(-2.2*p);
    const s=.27*env*(Math.sin(2*Math.PI*f*p)+.22*Math.sin(4*Math.PI*f*p));
    v.setInt16(44+2*i,Math.round(s*32767),true);
  }
  return URL.createObjectURL(new Blob([buffer],{type:"audio/wav"}));
}
