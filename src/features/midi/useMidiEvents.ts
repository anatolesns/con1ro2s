import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { MIDI_EVENT, type MidiEvent } from "@src/features/midi/midiEvent";
import { useMidiStore } from "@src/features/midi/useMidiStore";

/** Feeds the MIDI store with the events emitted by the Rust side. */
export function useMidiEvents() {
  const apply = useMidiStore((state) => state.apply);

  useEffect(() => {
    let stale = false;
    let unlisten: (() => void) | undefined;
    listen<MidiEvent>(MIDI_EVENT, ({ payload }) => apply(payload)).then((stop) => {
      if (stale) stop();
      else unlisten = stop;
    });
    return () => {
      stale = true;
      unlisten?.();
    };
  }, [apply]);
}
