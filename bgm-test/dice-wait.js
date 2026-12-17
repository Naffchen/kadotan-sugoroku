import { createBackgroundMusic } from "./background-music.js?v=bgm-20261217-1";

/** A teacher-controlled pause before entering the result of the physical die. */
export function createDiceWaiting({ dialog, audio, backgroundMusic, volume = 0.18, getDiceMax = () => 3, canOpen, onSelect, onVolumeChange, onError }) {
  const musicButton = dialog.querySelector("[data-wait-music-toggle]");
  const volumeInput = dialog.querySelector("#dice-wait-volume");
  const volumeOutput = dialog.querySelector("#dice-wait-volume-output");
  const status = dialog.querySelector("#dice-wait-status");
  const options = dialog.querySelector(".dice-wait-options");
  let returnFocus = null;

  function diceMax() { return getDiceMax() === 6 ? 6 : 3; }

  function renderDiceOptions() {
    const max = diceMax();
    options.dataset.diceMax = String(max);
    options.innerHTML = Array.from({ length: max }, (_, index) => {
      const value = index + 1;
      return '<button class="die-button" data-dice-value="' + value + '" aria-label="' + value + 'がでた、' + value + 'マス進む"><span class="die-pips" data-pips="' + value + '" aria-hidden="true">' + Array(value).fill('<i></i>').join('') + '</span><span>' + value + '</span></button>';
    }).join('');
  }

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
    if (dialog.open) { dialog.close(); void backgroundMusic.setScene("board"); }
  }

  function select(value) {
    if (!dialog.open || !Number.isInteger(value) || value < 1 || value > diceMax() || !canOpen()) return;
    close();
    onSelect(value);
  }

  function open() {
    if (dialog.open || !canOpen()) return;
    returnFocus = dialog.ownerDocument.activeElement;
    void backgroundMusic.setScene("waiting");
    waitingMusic.pause({ reset: true });
    status.textContent = "";
    renderDiceOptions();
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
      void backgroundMusic.setScene("waiting");
      void waitingMusic.toggle();
    }
  });
  volumeInput.addEventListener("input", () => onVolumeChange?.(setVolume(Number(volumeInput.value) / 100)));
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches("input,textarea,select")) return;
    if (/^[1-6]$/.test(event.key) && Number(event.key) <= diceMax()) {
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
    if (backgroundMusic.getState().scene === "waiting") void backgroundMusic.setScene("board");
    if (returnFocus?.isConnected && !dialog.ownerDocument.querySelector("dialog[open]")) returnFocus.focus({ preventScroll: true });
  });
  renderMusic(waitingMusic.getState());
  setVolume(volume);
  return { open, close, isOpen: () => dialog.open, setVolume };
}

