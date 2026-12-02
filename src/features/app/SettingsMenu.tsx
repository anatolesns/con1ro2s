import { Settings2Icon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@src/components/ui/dialog";
import { Switch } from "@src/components/ui/switch";
import { ResetControlsButton } from "@src/features/app/ResetControlsButton";
import { SettingsRow } from "@src/features/app/SettingsRow";
import { SettingsSection } from "@src/features/app/SettingsSection";
import { useKeyboardStore } from "@src/features/keyboard/useKeyboardStore";
import { SamplesFolderSetting } from "@src/features/samples/SamplesFolderSetting";

export function SettingsMenu() {
  const keyboardVisible = useKeyboardStore((state) => state.visible);
  const setKeyboardVisible = useKeyboardStore((state) => state.setVisible);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Settings" title="Settings">
          <Settings2Icon />
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-6 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Saved automatically.</DialogDescription>
        </DialogHeader>
        <SettingsSection title="Display">
          <SettingsRow title="On-screen keyboard" description="The keys below the Launchkey.">
            <Switch
              checked={keyboardVisible}
              onCheckedChange={setKeyboardVisible}
              aria-label="Show the keyboard"
            />
          </SettingsRow>
        </SettingsSection>
        <SettingsSection title="Sounds">
          <SamplesFolderSetting />
        </SettingsSection>
        <SettingsSection title="Controls">
          <SettingsRow
            title="Default actions"
            description="Every knob, pad and button gets its default action back."
          >
            <ResetControlsButton />
          </SettingsRow>
        </SettingsSection>
      </DialogContent>
    </Dialog>
  );
}
