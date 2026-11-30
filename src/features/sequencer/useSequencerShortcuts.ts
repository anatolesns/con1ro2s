import { useEffect } from "react";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

/** Text fields and open menus keep their keys; on a button, Space still means play. */
function isTextEntry(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    target.closest(
      "input, textarea, select, [contenteditable=true], [role=combobox], [role=listbox], [role=option]",
    ) !== null
  );
}

/** Space: play/stop, R: record, M: metronome. */
export function useSequencerShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTextEntry(event.target)) return;
      const { togglePlay, toggleRecording, send, metronome } = useSequencerStore.getState();
      if (event.code === "Space") togglePlay();
      else if (event.key === "r" || event.key === "R") toggleRecording();
      else if (event.key === "m" || event.key === "M")
        send({ type: "setMetronome", enabled: !metronome });
      else return;
      // Also stops a focused button from being clicked by Space.
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
