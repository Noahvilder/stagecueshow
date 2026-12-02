import { createFileRoute } from "@tanstack/react-router";
import { RemoteControl } from "@/components/show/RemoteControl";

export const Route = createFileRoute("/_authenticated/remote")({
  validateSearch: (s: Record<string, unknown>): { code?: string } => (s["code"] != null && s["code"] !== "" ? { code: String(s["code"]) } : {}),
  head: () => ({
    meta: [
      { title: "StageCueShow Fjernbetjening" },
      { name: "description", content: "Styr StageCueShow-showet fra din telefon i salen: GO, panic og test af enkelte cues." },
      { property: "og:title", content: "StageCueShow Fjernbetjening" },
      { property: "og:description", content: "Telefon-fjernbetjening til StageCueShow Control." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RemotePage,
});

function RemotePage() {
  const { code } = Route.useSearch();
  return (
    <>
      <h1 className="sr-only">StageCueShow fjernbetjening</h1>
      <RemoteControl initialCode={code} />
    </>
  );
}
