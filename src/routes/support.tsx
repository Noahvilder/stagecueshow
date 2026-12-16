import { createFileRoute } from "@tanstack/react-router";
import { SiteShell, meta } from "@/components/site/SiteShell";
import { FeedbackForm } from "@/components/site/FeedbackForm";
import { useT, type Tr } from "@/lib/site/i18n";

export const Route = createFileRoute("/support")({
  head: () => meta("Support & FAQ – StageCueShow", "Help with audio outputs, MIDI controllers, DMX lighting, offline use and licenses. Contact StageCueShow support.", "/support"),
  component: Support,
});

const FAQ: { question: Tr<string>; answer: Tr<string> }[] = [
  { question: "Will my MIDI controller work?", answer: "Connect a USB-MIDI controller and select it in the MIDI settings. Choose Learn GO and press the button or pedal you want to use. Check that your computer recognizes the device before the show." },
  { question: "Can I send audio to different outputs?", answer: "Yes. With Pro, each audio cue can use its own output, such as an audio interface or a virtual audio device. The available outputs depend on your computer, drivers and audio hardware." },
  { question: "How do I control lighting?", answer: "Use MIDI cues to send notes or CC messages to compatible lighting software or a console. The Windows app also supports DMX cues over Art-Net or sACN, with up to 10 universes. You need compatible network lighting equipment; test your setup before a show." },
  { question: "Do I need internet during a show?", answer: "The Windows app can run entirely offline with your show and media stored locally. Its local Wi-Fi stage-monitor link works without internet. Online account access, cloud saves and internet-based remote connections still need internet." },
  { question: "Does the band have to pay?", answer: "No. Musicians and crew can view lyrics, chords and personal notes on stage monitors without paying or signing in. Free includes up to 2 monitors; Pro supports unlimited monitors." },
  { question: "How many computers can I use?", answer: "A license allows up to 3 console computers. Remove old computers under Account when you need to change devices. Stage-monitor phones do not count as console computers." },
];

function Support() {
  const t = useT();
  return (
    <SiteShell>
      <section className="mx-auto max-w-3xl px-4 py-20">
        <h1 className="text-4xl font-black sm:text-5xl">{"StageCueShow support & help"}</h1>
        <h2 className="mt-12 text-xl font-bold">Frequently asked questions</h2>
        <div className="mt-4 divide-y divide-border rounded-xl border border-border">
          {FAQ.map(({ question, answer }) => (
            <details key={question.en} className="group p-4">
              <summary className="cursor-pointer font-semibold">{question}</summary>
              <p className="mt-2 text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
        <h2 className="mt-12 text-xl font-bold">Report a bug, suggest a change or get help</h2>
        <div id="ticket"><FeedbackForm /></div>
        <h2 className="mt-12 text-xl font-bold">Contact</h2>
        <p className="mt-2 text-muted-foreground">Email <a href="mailto:contact@stagecueshow.com" className="font-semibold text-go underline">contact@stagecueshow.com</a> – we usually reply within 24 hours.</p>
      </section>
    </SiteShell>
  );
}
