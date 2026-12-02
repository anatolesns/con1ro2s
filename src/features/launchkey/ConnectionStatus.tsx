import { cn } from "@src/lib/utils";
import { useLaunchkeyConnection } from "@src/features/launchkey/useLaunchkeyConnection";

export function ConnectionStatus({ initialInput }: { initialInput: string | null }) {
  const connection = useLaunchkeyConnection(initialInput);

  return (
    <span
      className={cn(
        "flex items-center gap-2 rounded-full border px-3 py-1 text-xs",
        connection.status === "error" && "border-destructive/50 text-destructive",
      )}
      title={connection.status === "connected" ? connection.name : undefined}
    >
      <span
        className={cn(
          "size-2 rounded-full",
          connection.status === "connected" && "bg-emerald-400",
          connection.status === "searching" && "animate-pulse bg-amber-400",
          connection.status === "error" && "bg-destructive",
        )}
      />
      {connection.status === "connected" && "Launchkey Mini connecté"}
      {connection.status === "searching" && "Branche ton Launchkey Mini…"}
      {connection.status === "error" && `Connexion impossible : ${connection.error}`}
    </span>
  );
}
