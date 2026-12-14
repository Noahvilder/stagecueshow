import { createFileRoute } from "@tanstack/react-router";
import { useTrApp } from "@/lib/show/appI18n";
import { ShowControl } from "@/components/show/ShowControl";
import { PultDeviceGate } from "@/components/account/PultDeviceGate";

export const Route = createFileRoute("/_authenticated/pc/$showId")({
  head: () => ({
    meta: [
      { title: "Pult – StageCueShow Control" },
      { name: "description", content: "Fuld show control: GO, lyd, MIDI og MIDI-controllere." },
      { property: "og:title", content: "Pult – StageCueShow Control" },
      { property: "og:description", content: "Fuld show control til live koncerter." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PcPage,
});

function PcPage() {
  const tr = useTrApp();
  const { showId } = Route.useParams();
  return (
    <>
      <h1 className="sr-only">{tr("StageCueShow pult – show control")}</h1>
      <PultDeviceGate><ShowControl key={showId} showId={showId} /></PultDeviceGate>
    </>
  );
}
