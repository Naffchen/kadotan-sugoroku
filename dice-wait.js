import { createBackgroundMusic } from "./background-music.js";

/** A teacher-controlled pause before entering the result of the physical die. */
export function createDiceWaiting({ dialog, audio, backgroundMusic, volume = 0.18, canOpen, onSelect, onVolumeChange, onError }) {
  const musicButton = dialog.querySelector("[data-wait-music-toggle]");
  const volumeInput = dialog.querySelector("#dice-wait-volume");
  const volumeOutput = dialog.querySelector("#dice-wait-volume-output");
  const status = dialog.querySelector("#dice-wait-status");
  let returnFocus = null;

  function renderMusic(state) {
    const active = state.playing || state.pending;
    musicButton.textContent = state.pending ? "♪ 音楽 読込中" : state.playing ? "♪ 音楽 停止" : "♪ 音楽 再生";
    musicButton.setAttribute("aria-pressed", String(active));
    musicButton.setAttribute("aria-label", active ? "まちじかんの音楽を停止" : "まちじかんの音楽を再生");
  }

  const waitingMusic = createBackgroundMusic({
    audio, volume,
    onStateChange: renderMusic,
    onError: () => {
      const message = "音楽を再生できませんでした。「音楽 再生」を押してください。音なしでも進められます。";
      status.textContent = message;
      onError?.(message);
    }
  });

  function setVolume(value) {
    const next = waitingMusic.setVolume(value);
    volumeInput.value = String(Math.round(next * 100));
    volumeOutput.value = Math.round(next * 100) + "%";
    return next;
  }

  function close() {
    waitingMusic.pause({ reset: true });
    if (dialog.open) dialog.close();
  }

  function select(value) {
    if (!dialog.open || !Number.isInteger(value) || value < 1 || value > 3 || !canOpen()) return;
    close();
    onSelect(value);
  }

  function open() {
    if (dialog.open || !canOpen()) return;
    returnFocus = dialog.ownerDocument.activeElement;
    backgroundMusic.pause();
    waitingMusic.pause({ reset: true });
    status.textContent = "";
    dialog.showModal();
    dialog.scrollTop = 0;
    // Keep play() in the initiating click, including on iPad.
    void waitingMusic.toggle();
  }

  dialog.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-dice-value")) select(Number(button.dataset.diceValue));
    else if (button.hasAttribute("data-dice-wait-close")) close();
    else if (button.hasAttribute("data-wait-music-toggle")) {
      status.textContent = "";
      backgroundMusic.pause();
      void waitingMusic.toggle();
    }
  });
  volumeInput.addEventListener("input", () => onVolumeChange?.(setVolume(Number(volumeInput.value) / 100)));
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches("input,textarea,select")) return;
    if (/^[123]$/.test(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      select(Number(event.key));
    }
  });
  dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
  dialog.addEventListener("close", () => {
    // A queued close event must not stop a newly reopened waiting screen.
    if (dialog.open) return;
    waitingMusic.pause({ reset: true });
    if (returnFocus?.isConnected && !dialog.ownerDocument.querySelector("dialog[open]")) returnFocus.focus({ preventScroll: true });
  });
  renderMusic(waitingMusic.getState());
  setVolume(volume);
  return { open, close, isOpen: () => dialog.open, setVolume };
}
