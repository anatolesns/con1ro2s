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
        <Button variant="outline" size="icon" aria-label="Réglages" title="Réglages">
          <Settings2Icon />
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-6 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Réglages</DialogTitle>
          <DialogDescription>Enregistrés automatiquement.</DialogDescription>
        </DialogHeader>
        <SettingsSection title="Affichage">
          <SettingsRow title="Clavier à l'écran" description="Les touches sous le Launchkey.">
            <Switch
              checked={keyboardVisible}
              onCheckedChange={setKeyboardVisible}
              aria-label="Afficher le clavier"
            />
          </SettingsRow>
        </SettingsSection>
        <SettingsSection title="Sons">
          <SamplesFolderSetting />
        </SettingsSection>
        <SettingsSection title="Contrôles">
          <SettingsRow
            title="Actions d'origine"
            description="Chaque potard, pad et bouton reprend son action par défaut."
          >
            <ResetControlsButton />
          </SettingsRow>
        </SettingsSection>
      </DialogContent>
    </Dialog>
  );
}
