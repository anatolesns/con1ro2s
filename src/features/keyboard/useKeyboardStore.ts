import { create } from "zustand";
import { sendCommand } from "@src/lib/sendCommand";
import type { KeyboardSettings } from "@src/features/app/appState";
import { followNote, normalizeRange } from "@src/features/keyboard/keyboardRange";
import { DEVICE_KEY_COUNT } from "@src/features/launchkey/launchkeyLayout";

type KeyboardStore = {
  keyCount: number;
  lowNote: number;
  visible: boolean;
  /** Shows the octave where `note` was played, like the Launchkey's octave buttons. */
  showNote: (note: number) => void;
  setVisible: (visible: boolean) => void;
  /** Starts from the saved settings, sized to the Launchkey's 25 keys. */
  restore: (keyboard: KeyboardSettings) => void;
};

export const useKeyboardStore = create<KeyboardStore>()((set, get) => {
  const save = () => {
    const { keyCount, lowNote, visible } = get();
    const keyboard: KeyboardSettings = { keyCount, lowNote, visible, followOctave: true };
    sendCommand("set_keyboard", { keyboard });
  };

  return {
    keyCount: DEVICE_KEY_COUNT,
    lowNote: 48,
    visible: true,
    showNote: (note) => {
      const range = followNote(get(), note);
      if (range.lowNote === get().lowNote) return;
      set(range);
      save();
    },
    setVisible: (visible) => {
      set({ visible });
      save();
    },
    restore: ({ lowNote, visible }) =>
      set({ ...normalizeRange({ keyCount: DEVICE_KEY_COUNT, lowNote }), visible }),
  };
});
