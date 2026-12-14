import { createFileRoute } from "@tanstack/react-router";
import { useTrSite } from "@/lib/show/appI18n";
import { SiteShell, meta } from "@/components/site/SiteShell";

const H = ({ children }: { children: React.ReactNode }) => <h2 className="pt-4 text-xl font-bold">{children}</h2>;

export const Route = createFileRoute("/privatliv")({
  head: () => meta("Privatlivspolitik – StageCueShow", "Hvilke data StageCueShow gemmer, hvorfor, hvem der modtager dem, og hvordan du får dem slettet (GDPR).", "/privatliv"),
  component: Page,
});

function Page() {
  const tr = useTrSite();
  return (
    <SiteShell>
      <article className="mx-auto max-w-3xl space-y-4 px-4 py-12 leading-relaxed">
        <h1 className="text-3xl font-black">{tr("Privatlivspolitik")}</h1>
        <p className="text-sm text-muted-foreground">{tr("Senest opdateret: 3. december 2026")}</p>

        <H>{tr("1. Konto og login")}</H>
        <ul className="list-disc space-y-1 pl-6">
          <li>{tr("Alle – både teknikere og musikere – skal have en konto for at bruge pulten og scenemonitoren.")}</li>
          <li>{tr("Vi gemmer din email og en krypteret adgangskode. Logger du ind med Google, modtager vi din email og dit navn fra Google.")}</li>
          <li>{tr("Ved \"Glemt adgangskode\" sender vi en email med et nulstillingslink til din adresse.")}</li>
          <li>{tr("Vi gemmer, hvornår du accepterede vilkår og privatlivspolitik.")}</li>
        </ul>

        <H>{tr("2. Shows og invitationer")}</H>
        <ul className="list-disc space-y-1 pl-6">
          <li>{tr("Show-opsætning (cues, cue-numre, stikord, noter, tabs, monitorprofiler, navne på ind-/udgange) gemmes på din konto, når du gemmer i skyen.")}</li>
          <li>{tr("Inviterer du en musiker til et show, gemmer vi musikerens email sammen med showet. Musikeren ser kun showets navn og scenemonitoren – aldrig din konto.")}</li>
          <li>{tr("Pulten gemmer sin aktuelle forbindelseskode, så dine egne enheder og inviterede kan koble på automatisk.")}</li>
        </ul>

        <H>{tr("3. Lydfiler og data på din enhed")}</H>
        <ul className="list-disc space-y-1 pl-6">
          <li>{tr("Lydfiler bliver på din computer og sendes kun direkte mellem din pult og telefonerne i showet. De uploades aldrig til os.")}</li>
          <li>{tr("På din enhed gemmer vi indstillinger (sprog, tema, visning, genveje), et anonymt enheds-ID og en sikkerhedskopi af hvor du var i showet, så det kan genoptages efter et nedbrud.")}</li>
          <li>{tr("Scenemonitoren gemmer den seneste setliste, stikord og tabs lokalt, så skærmen ikke bliver tom ved Wi-Fi-udfald.")}</li>
          <li>{tr("Eksporterede")} <code>{tr(".stagecue")}</code>{tr("-filer ligger kun, hvor du selv gemmer dem.")}</li>
        </ul>

        <H>{tr("4. Licens og enheder")}</H>
        <p>{tr("Vi gemmer din licenstype, prøveperiodens start og et anonymt enheds-ID for hver pult-enhed (maks. 3 aktive). Det bruges til at håndhæve licensen og forhindre misbrug af prøveperioden – ikke til at spore dig.")}</p>

        <H>{tr("5. Supportsager og forslag")}</H>
        <p>{tr("Når du opretter en supportsag eller et forslag, gemmer vi type, emne, beskrivelse, sagsnummer og den email, du oplyser, så vi kan svare dig.")}</p>

        <H>{tr("6. Besøgsstatistik")}</H>
        <p>{tr("Vi bruger Lovables besøgsstatistik på hjemmesiden. Den bruger ingen cookies, gemmer intet på din enhed, beholder ikke IP-adresser og identificerer ikke besøgende. Den registrerer hvilke sider der besøges, hvor besøgende kom fra, land, browser, styresystem og enhedstype, hvor længe man bliver, hvor hurtigt siderne indlæses, fejl samt hvilke knapper og links der klikkes på. Det registreres for alle besøgende. Detaljerede data gemmes i 90 dage og daglige opsummeringer i et år. Lovable indsamler disse data for os.")} <a className="underline" href="https://lovable.dev/privacy" target="_blank" rel="noreferrer">{tr("Lovables privatlivspolitik")}</a> {tr("forklarer, hvordan de håndteres.")}</p>

        <H>{tr("7. Annoncemåling (kun med dit samtykke)")}</H>
        <p>{tr("Siger du ja i cookie-banneret, indlæser hjemmesiden måleværktøjer fra Google (Google Analytics/Google Ads) og Meta (Meta Pixel). De sætter cookies på din enhed og registrerer sidevisninger samt om du opretter en konto, åbner demoen, henter Windows-appen eller køber en licens (plan og beløb), så vi kan se, om vores annoncer virker. Google og Meta modtager også din IP-adresse og oplysninger om din browser, og data kan blive behandlet uden for EU. Siger du nej, indlæses ingen af delene, og siden fungerer som normalt. Du kan altid ændre dit valg under \"Cookie-indstillinger\" nederst på siden. Windows-appen indeholder ingen annoncemåling.")}</p>

        <H>{tr("8. Hvem modtager data")}</H>
        <ul className="list-disc space-y-1 pl-6">
          <li>{tr("Vores hosting- og databaseudbyder (Lovable Cloud), som opbevarer konto-, show- og supportdata.")}</li>
          <li>{tr("Google, hvis du vælger at logge ind med Google.")}</li>
          <li>{tr("Google og Meta, hvis du har sagt ja til annoncemåling.")}</li>
          <li>{tr("Forbindelsen mellem pult og telefoner etableres via en formidlingstjeneste (PeerJS); selve showdata og lyd sendes direkte mellem enhederne.")}</li>
        </ul>

        <H>{tr("9. Hvad vi ikke gør")}</H>
        <p>{tr("Vi sælger ikke data, viser ingen reklamer på siden og bruger ikke reklame-cookies uden dit samtykke.")}</p>

        <H>{tr("10. Dine rettigheder (GDPR)")}</H>
        <p>{tr("Du kan til enhver tid se, rette, eksportere og slette dine data. Under \"Konto\" findes knappen \"Slet min konto\", som permanent fjerner konto, shows, invitationer og licensdata. Spørgsmål kan sendes via supportsiden.")}</p>

        <H>{tr("11. Opbevaring")}</H>
        <p>{tr("Data gemmes, så længe du har en konto, og slettes, når kontoen slettes. Supportsager kan gemmes op til 2 år af hensyn til fejlrettelse.")}</p>
      </article>
    </SiteShell>
  );
}
