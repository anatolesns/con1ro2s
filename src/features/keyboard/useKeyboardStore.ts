import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import type { KeyboardSettings } from "@src/features/app/appState";
import { followNote, normalizeRange, shiftOctave } from "@src/features/keyboard/keyboardRange";

type KeyboardStore = KeyboardSettings & {
  setKeyCount: (keyCount: number) => void;
  shiftOctave: (octaves: number) => void;
  setFollowOctave: (followOctave: boolean) => void;
  showNote: (note: number) => void;
};

export const useKeyboardStore = create<KeyboardStore>()((set, get) => {
  const update = (patch: Partial<KeyboardSettings>) => {
    const { keyCount, lowNote, followOctave } = { ...get(), ...patch };
    const keyboard = { ...normalizeRange({ keyCount, lowNote }), followOctave };
    if (
      keyboard.keyCount === get().keyCount &&
      keyboard.lowNote === get().lowNote &&
      keyboard.followOctave === get().followOctave
    )
      return;
    set(keyboard);
    invoke("set_keyboard", { keyboard }).catch((error: unknown) =>
      console.error("Could not save keyboard settings", error),
    );
  };

  return {
    keyCount: 25,
    lowNote: 48,
    followOctave: true,
    setKeyCount: (keyCount) => update({ keyCount }),
    shiftOctave: (octaves) => update(shiftOctave(get(), octaves)),
    setFollowOctave: (followOctave) => update({ followOctave }),
    showNote: (note) => {
      if (get().followOctave) update(followNote(get(), note));
    },
  };
});
