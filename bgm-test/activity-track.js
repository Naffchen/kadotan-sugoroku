// Activity BGM: 気ままな秒針 (BGMer). Replace the filename here when changing tracks.
const activityTrack="./assets/activity-bgm.mp3?v=kimama-20261217-1";
export function makeActivityTrack(){
  return new URL(activityTrack,import.meta.url).href;
}
