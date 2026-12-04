/** Mount the approved music activity inside a board activity dialog. */
export function createFreezePose({ container, backgroundMusic }) {
  if (!container || typeof container.replaceChildren !== "function") {
    throw new TypeError("A music activity container is required.");
  }

  // A silent pause is the cue for a pose; the board music must not overlap it.
  if (backgroundMusic) backgroundMusic.pause();

  const frame = document.createElement("iframe");
  frame.className = "freeze-pose-frame";
  frame.title = "音楽がとまったらポーズ：スタート・速さ・もういちど";
  frame.src = "./pose-trial.html?embedded=1&v=activities-20261204";
  frame.style.display = "block";
  frame.style.width = "100%";
  frame.style.height = "540px";
  frame.style.maxHeight = "76vh";
  frame.style.minHeight = "420px";
  frame.style.border = "0";
  container.replaceChildren(frame);

  let destroyed = false;
  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      // Pause synchronously before unloading so even closing during playback is quiet.
      try {
        const audio = frame.contentDocument?.getElementById("activity-audio");
        if (audio) {
          audio.pause();
          audio.currentTime = 0;
        }
      } catch (_) { /* Removing the frame also ends a pending or unavailable document. */ }
      frame.src = "about:blank";
      frame.remove();
    },
  };
}
