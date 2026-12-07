import { createFileRoute } from "@tanstack/react-router";
import { SiteShell, meta } from "@/components/site/SiteShell";
import { FeedbackForm } from "@/components/site/FeedbackForm";
import { useT, type Tr } from "@/lib/site/i18n";

export const Route = createFileRoute("/support")({
  head: () => meta("Support & FAQ – StageCueShow", "Help with audio outputs, MIDI controllers, DMX lighting, offline use and licenses. Contact StageCueShow support.", "/support"),
  component: Support,
});

const FAQ: { question: Tr<string>; answer: Tr<string> }[] = [
  { question: { en: "Will my MIDI controller work?", da: "Virker min MIDI controller?" }, answer: { en: "Connect a USB-MIDI controller and select it in the MIDI settings. Choose Learn GO and press the button or pedal you want to use. Check that your computer recognizes the device before the show.", da: "Tilslut en USB-MIDI-controller og vælg den i MIDI-indstillingerne. Vælg Lær GO og tryk på den knap eller pedal, du vil bruge. Kontrollér, at computeren genkender enheden før showet." } },
  { question: { en: "Can I send audio to different outputs?", da: "Kan jeg sende lyd til flere udgange?" }, answer: { en: "Yes. With Pro, each audio cue can use its own output, such as an audio interface or a virtual audio device. The available outputs depend on your computer, drivers and audio hardware.", da: "Ja. Med Pro kan hvert lyd-cue have sin egen udgang, fx et lydkort eller en virtuel lydenhed. De tilgængelige udgange afhænger af din computer, drivere og lydudstyr." } },
  { question: { en: "How do I control lighting?", da: "Hvordan styrer jeg lys?" }, answer: { en: "Use MIDI cues to send notes or CC messages to compatible lighting software or a console. The Windows app also supports DMX cues over Art-Net or sACN, with up to 10 universes. You need compatible network lighting equipment; test your setup before a show.", da: "Brug MIDI-cues til at sende noder eller CC til et kompatibelt lysprogram eller en lyspult. Windows-appen understøtter også DMX-cues via Art-Net eller sACN med op til 10 universer. Det kræver kompatibelt netværksudstyr til lys; test opsætningen før et show." } },
  { question: { en: "Do I need internet during a show?", da: "Kræver det internet under showet?" }, answer: { en: "The Windows app can run entirely offline with your show and media stored locally. Its local Wi-Fi stage-monitor link works without internet. Online account access, cloud saves and internet-based remote connections still need internet.", da: "Windows-appen kan køre helt offline med dit show og mediefiler gemt lokalt. Dens lokale Wi-Fi-link til scenemonitor virker uden internet. Online konto, sky-gemning og internetbaserede fjernforbindelser kræver stadig internet." } },
  { question: { en: "Does the band have to pay?", da: "Skal bandet betale?" }, answer: { en: "No. Musicians and crew can view lyrics, chords and personal notes on stage monitors without paying or signing in. Free includes up to 2 monitors; Pro supports unlimited monitors.", da: "Nej. Musikere og crew kan se tekst, akkorder og egne noter på scenemonitorer uden betaling eller login. Gratis inkluderer op til 2 monitorer; Pro har ubegrænsede monitorer." } },
  { question: { en: "How many computers can I use?", da: "Hvor mange computere må jeg bruge?" }, answer: { en: "A license allows up to 3 console computers. Remove old computers under Account when you need to change devices. Stage-monitor phones do not count as console computers.", da: "En licens giver adgang til op til 3 pult-computere. Fjern gamle computere under Konto, når du skal skifte enhed. Telefoner med scenemonitor tæller ikke som pult-computere." } },
];

function Support() {
  const t = useT();
  return (
    <SiteShell>
      <section className="mx-auto max-w-3xl px-4 py-20">
        <h1 className="text-4xl font-black sm:text-5xl">{t({ en: "StageCueShow support & help", da: "StageCueShow support og hjælp" })}</h1>
        <h2 className="mt-12 text-xl font-bold">{t({ en: "Frequently asked questions", da: "Ofte stillede spørgsmål" })}</h2>
        <div className="mt-4 divide-y divide-border rounded-xl border border-border">
          {FAQ.map(({ question, answer }) => (
            <details key={question.en} className="group p-4">
              <summary className="cursor-pointer font-semibold">{t(question)}</summary>
              <p className="mt-2 text-muted-foreground">{t(answer)}</p>
            </details>
          ))}
        </div>
        <h2 className="mt-12 text-xl font-bold">{t({ en: "Report a bug, suggest a change or get help", da: "Fejlmeld, foreslå en ændring eller få hjælp" })}</h2>
        <div id="ticket"><FeedbackForm /></div>
        <h2 className="mt-12 text-xl font-bold">{t({ en: "Contact", da: "Kontakt" })}</h2>
        <p className="mt-2 text-muted-foreground">{t({ en: "Email", da: "Skriv til" })} <a href="mailto:contact@stagecueshow.com" className="font-semibold text-go underline">contact@stagecueshow.com</a> – {t({ en: "we usually reply within 24 hours.", da: "vi svarer typisk inden for 24 timer." })}</p>
      </section>
    </SiteShell>
  );
}
