import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@src/components/ui/select";
import { Switch } from "@src/components/ui/switch";
import { highNote, KEYBOARD_SIZES } from "@src/features/keyboard/keyboardRange";
import { noteName } from "@src/features/keyboard/keyLayout";
import { useKeyboardStore } from "@src/features/keyboard/useKeyboardStore";

export function KeyboardSettingsBar() {
  const keyCount = useKeyboardStore((state) => state.keyCount);
  const lowNote = useKeyboardStore((state) => state.lowNote);
  const followOctave = useKeyboardStore((state) => state.followOctave);
  const setKeyCount = useKeyboardStore((state) => state.setKeyCount);
  const shiftOctave = useKeyboardStore((state) => state.shiftOctave);
  const setFollowOctave = useKeyboardStore((state) => state.setFollowOctave);
  const fullPiano = keyCount === 88;

  return (
    <div className="flex flex-wrap items-center gap-4 text-sm">
      <Select value={String(keyCount)} onValueChange={(value) => setKeyCount(Number(value))}>
        <SelectTrigger className="w-32" aria-label="Taille du clavier">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {KEYBOARD_SIZES.map((size) => (
            <SelectItem key={size} value={String(size)}>
              {size} touches
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          onClick={() => shiftOctave(-1)}
          disabled={fullPiano}
          aria-label="Octave inférieure"
        >
          <ChevronLeftIcon />
        </Button>
        <span className="w-24 text-center tabular-nums">
          {noteName(lowNote)} – {noteName(highNote({ keyCount, lowNote }))}
        </span>
        <Button
          variant="outline"
          size="icon"
          onClick={() => shiftOctave(1)}
          disabled={fullPiano}
          aria-label="Octave supérieure"
        >
          <ChevronRightIcon />
        </Button>
      </div>
      <label className="flex items-center gap-2 text-muted-foreground">
        <Switch checked={followOctave} onCheckedChange={setFollowOctave} disabled={fullPiano} />
        Suivre l'octave jouée
      </label>
    </div>
  );
}
