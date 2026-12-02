import { AudioErrorBanner } from "@src/features/audio/AudioErrorBanner";
import { SettingsMenu } from "@src/features/app/SettingsMenu";
import { ConnectionStatus } from "@src/features/launchkey/ConnectionStatus";
import { LaunchkeyDevice } from "@src/features/launchkey/LaunchkeyDevice";
import { SustainIndicator } from "@src/features/midi/SustainIndicator";
import { useMidiEvents } from "@src/features/midi/useMidiEvents";
import { SequencerPanel } from "@src/features/sequencer/SequencerPanel";

type WorkspaceProps = {
  connectedInput: string | null;
  audioError: string | null;
};

export function Workspace({ connectedInput, audioError }: WorkspaceProps) {
  useMidiEvents();

  return (
    <main className="flex min-h-screen flex-col gap-5 bg-background p-6 text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="m-0 text-xl font-semibold tracking-tight">Con1ro2s</h1>
          <SettingsMenu />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SustainIndicator />
          <ConnectionStatus initialInput={connectedInput} />
        </div>
      </header>
      <AudioErrorBanner error={audioError} />
      <LaunchkeyDevice />
      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-base font-semibold tracking-tight">Séquenceur</h2>
        <SequencerPanel />
      </section>
    </main>
  );
}
