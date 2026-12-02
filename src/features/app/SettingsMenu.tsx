import { RotateCcwIcon, Settings2Icon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@src/components/ui/popover";
import { Switch } from "@src/components/ui/switch";
import { useControlStore } from "@src/features/controls/useControlStore";
import { useKeyboardStore } from "@src/features/keyboard/useKeyboardStore";

export function SettingsMenu() {
  const keyboardVisible = useKeyboardStore((state) => state.visible);
  const setKeyboardVisible = useKeyboardStore((state) => state.setVisible);
  const resetToPreset = useControlStore((state) => state.resetToPreset);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Réglages" title="Réglages">
          <Settings2Icon />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-72 flex-col gap-3 p-3">
        <label className="flex items-center justify-between gap-3 text-sm">
          Afficher le clavier
          <Switch checked={keyboardVisible} onCheckedChange={setKeyboardVisible} />
        </label>
        <Button variant="outline" size="sm" onClick={resetToPreset}>
          <RotateCcwIcon />
          Remettre les contrôles d'origine
        </Button>
      </PopoverContent>
    </Popover>
  );
}
