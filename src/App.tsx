import { Button } from "@src/components/ui/button";
import { useAppState } from "@src/features/app/useAppState";
import { Workspace } from "@src/features/app/Workspace";

export function App() {
  const { app, retry } = useAppState();

  if (app.status === "loading") return null;
  if (app.status === "error")
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background text-foreground">
        <p className="text-sm text-destructive">Impossible de charger les réglages : {app.error}</p>
        <Button variant="outline" onClick={retry}>
          Réessayer
        </Button>
      </main>
    );
  return <Workspace connectedInput={app.connectedInput} audioError={app.audioError} />;
}
