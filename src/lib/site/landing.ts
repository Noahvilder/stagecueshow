import { LANGS, type Lang } from "./i18n";

export const SITE_URL = "https://stagecueshow.com";

/** One search topic; each has a page per language at its own address. */
export const TOPICS = ["qlab", "showcontrol", "backing"] as const;
export type Topic = (typeof TOPICS)[number];

export type LandingText = {
  slug: string;
  /** Short link text for the footer and "read also". */
  label: string;
  title: string;
  desc: string;
  h1: string;
  intro: string;
  points: [string, string][];
  who: string[];
  /** Comparison rows: label, StageCueShow, the other product. "{price}" becomes the local price. */
  rows?: [string, string, string][];
};

export const LANDING: Record<Topic, Record<Lang, LandingText>> = {
  qlab: {
    en: {
      slug: "qlab-alternative-windows",
      label: "QLab for Windows",
      title: "QLab for Windows? Try StageCueShow, a cue-based alternative",
      desc: "QLab only runs on Mac. StageCueShow brings the same cue list and GO button to Windows 10/11: audio, MIDI, DMX lighting and stage monitors on phones. Free plan.",
      h1: "QLab for Windows: a cue-based alternative",
      intro: "QLab is a popular cue-based playback tool for theatre and live shows, but it only runs on Mac. StageCueShow gives Windows users the same way of working: build a cue list, press GO and run the show — with stage monitors for the band on their own phones.",
      points: [
        ["The workflow you know", "Numbered cues for audio, fades, stops, MIDI and lighting, fired in order with one GO button or a MIDI foot pedal."],
        ["Sound, light and video in one show file", "Audio cues, DMX lighting over Art-Net or sACN and video or images for a projector are saved together in one file that you can move to another PC."],
        ["Made for a nervous first night", "A show check finds missing audio files before the doors open, a show lock blocks accidental edits, and after a crash you resume from the same cue."],
        ["Start without paying", "The free plan has no time limit, and you can try the console in your browser before installing anything."],
      ],
      who: ["Schools and amateur theatres that have Windows PCs", "Bands running backing tracks, clicks and MIDI from one laptop", "Sound techs who want a simple GO button and a MIDI foot pedal"],
      rows: [
        ["Runs on", "Windows 10/11", "macOS only"],
        ["Price", "{price}", "Free version and paid licences"],
        ["Audio cues with fades", "Yes", "Yes"],
        ["MIDI in/out", "Yes", "Yes"],
        ["Stage monitors on phones (lyrics, notes, next cue)", "Built in, via QR code", "Not built in"],
        ["Click track generator", "Built in", "Not built in"],
      ],
    },
    da: {
      slug: "qlab-til-windows",
      label: "QLab til Windows",
      title: "QLab til Windows? Prøv StageCueShow, et cue-baseret alternativ",
      desc: "QLab findes kun til Mac. StageCueShow giver samme cue-liste og GO-knap på Windows 10/11: lyd, MIDI, DMX-lys og scenemonitorer på telefonen. Gratis plan.",
      h1: "QLab til Windows: et cue-baseret alternativ",
      intro: "QLab er et udbredt program til afvikling af lyd i teater og liveshows, men det kører kun på Mac. StageCueShow giver Windows-brugere samme arbejdsgang: byg en cue-liste, tryk GO og kør showet – med scenemonitorer til bandet på deres egne telefoner.",
      points: [
        ["Den arbejdsgang du kender", "Nummererede cues til lyd, fades, stop, MIDI og lys, som afvikles i rækkefølge med én GO-knap eller en MIDI-fodpedal."],
        ["Lyd, lys og video i én showfil", "Lyd-cues, DMX-lys over Art-Net eller sACN og video eller billeder til en projektor gemmes samlet i én fil, som kan flyttes til en anden pc."],
        ["Lavet til en nervøs premiere", "Et show-tjek finder manglende lydfiler, før dørene åbner, en showlås forhindrer fejlredigering, og efter et nedbrud fortsætter du fra samme cue."],
        ["Kom i gang uden at betale", "Gratis-planen har ingen tidsbegrænsning, og du kan prøve pulten i browseren, før du installerer noget."],
      ],
      who: ["Skoler og amatørteatre, der har Windows-pc'er", "Bands, der kører backing tracks, click og MIDI fra én bærbar", "Lydfolk, der vil have en enkel GO-knap og en MIDI-fodpedal"],
      rows: [
        ["Kører på", "Windows 10/11", "Kun macOS"],
        ["Pris", "{price}", "Gratis version og betalte licenser"],
        ["Lyd-cues med fades", "Ja", "Ja"],
        ["MIDI ind/ud", "Ja", "Ja"],
        ["Scenemonitorer på telefoner (tekst, noter, næste cue)", "Indbygget, via QR-kode", "Ikke indbygget"],
        ["Clicktrack-generator", "Indbygget", "Ikke indbygget"],
      ],
    },
    de: {
      slug: "qlab-alternative-windows-de",
      label: "QLab für Windows",
      title: "QLab für Windows? StageCueShow als Cue-basierte Alternative",
      desc: "QLab läuft nur auf dem Mac. StageCueShow bringt Cue-Liste und GO-Taste auf Windows 10/11: Audio, MIDI, DMX-Licht und Bühnenmonitore auf dem Handy. Gratis-Plan.",
      h1: "QLab für Windows: eine Cue-basierte Alternative",
      intro: "QLab ist ein beliebtes Cue-basiertes Wiedergabeprogramm für Theater und Live-Shows – läuft aber nur auf dem Mac. StageCueShow bietet Windows-Nutzern dieselbe Arbeitsweise: Cue-Liste anlegen, GO drücken, Show fahren. Dazu kommen Bühnenmonitore für die Band direkt auf dem eigenen Handy.",
      points: [
        ["Die gewohnte Arbeitsweise", "Nummerierte Cues für Audio, Fades, Stopps, MIDI und Licht, der Reihe nach ausgelöst mit einer GO-Taste oder einem MIDI-Fußpedal."],
        ["Ton, Licht und Video in einer Show-Datei", "Audio-Cues, DMX-Licht über Art-Net oder sACN sowie Videos und Bilder für den Beamer liegen gemeinsam in einer Datei, die sich auf einen anderen PC mitnehmen lässt."],
        ["Gemacht für eine nervöse Premiere", "Ein Show-Check findet fehlende Audiodateien vor dem Einlass, die Show-Sperre verhindert versehentliche Änderungen, und nach einem Absturz geht es am selben Cue weiter."],
        ["Kostenlos anfangen", "Der Gratis-Plan hat kein Zeitlimit, und das Pult lässt sich im Browser ausprobieren, bevor etwas installiert wird."],
      ],
      who: ["Schulen, Amateurtheater und Kulturhäuser mit Windows-PCs", "Bands mit Backing-Tracks, Click und MIDI von einem Laptop", "Veranstaltungstechniker, die einen schnellen, zuverlässigen GO-Ablauf brauchen"],
      rows: [
        ["Betriebssystem", "Windows 10/11", "nur macOS"],
        ["Preis", "{price}", "Kostenlose Version und kostenpflichtige Lizenzen"],
        ["Audio-Cues mit Fades", "Ja", "Ja"],
        ["MIDI ein/aus", "Ja", "Ja"],
        ["Bühnenmonitore auf dem Handy (Texte, Notizen, nächster Cue)", "Eingebaut, per QR-Code", "Nicht eingebaut"],
        ["Click-Track-Generator", "Eingebaut", "Nicht eingebaut"],
      ],
    },
    fr: {
      slug: "qlab-pour-windows",
      label: "QLab pour Windows",
      title: "QLab pour Windows ? StageCueShow, une alternative par cues",
      desc: "QLab ne fonctionne que sur Mac. StageCueShow apporte la liste de cues et le bouton GO sur Windows 10/11 : audio, MIDI, lumière DMX et retours sur téléphone.",
      h1: "QLab pour Windows : une alternative basée sur les cues",
      intro: "QLab est un logiciel de lecture par cues très répandu au théâtre et dans le spectacle vivant, mais il ne fonctionne que sur Mac. StageCueShow offre la même façon de travailler sous Windows : créez une liste de cues, appuyez sur GO et jouez le spectacle, avec des retours de scène sur les téléphones des musiciens.",
      points: [
        ["La méthode que vous connaissez", "Des cues numérotés pour l'audio, les fondus, les arrêts, le MIDI et la lumière, lancés dans l'ordre avec un bouton GO ou une pédale MIDI."],
        ["Son, lumière et vidéo dans un seul fichier", "Les cues audio, la lumière DMX en Art-Net ou sACN et les vidéos ou images pour le projecteur sont enregistrés dans un seul fichier, facile à copier sur un autre PC."],
        ["Pensé pour les soirs de première", "Une vérification du spectacle repère les fichiers audio manquants avant l'ouverture des portes, le verrouillage empêche les modifications accidentelles et, après un plantage, vous reprenez au même cue."],
        ["Commencer sans payer", "L'offre gratuite n'a pas de limite de temps, et vous pouvez essayer la console dans le navigateur avant d'installer quoi que ce soit."],
      ],
      who: ["Écoles et troupes amateurs équipées de PC Windows", "Groupes qui lancent bandes, clic et MIDI depuis un seul portable", "Régisseurs son qui veulent un bouton GO simple et une pédale MIDI"],
      rows: [
        ["Fonctionne sous", "Windows 10/11", "macOS uniquement"],
        ["Prix", "{price}", "Version gratuite et licences payantes"],
        ["Cues audio avec fondus", "Oui", "Oui"],
        ["MIDI entrée/sortie", "Oui", "Oui"],
        ["Retours de scène sur téléphone (paroles, notes, cue suivant)", "Intégrés, par code QR", "Non intégrés"],
        ["Générateur de clic", "Intégré", "Non intégré"],
      ],
    },
    es: {
      slug: "qlab-para-windows",
      label: "QLab para Windows",
      title: "¿QLab para Windows? StageCueShow, una alternativa por cues",
      desc: "QLab solo funciona en Mac. StageCueShow lleva la lista de cues y el botón GO a Windows 10/11: audio, MIDI, luces DMX y monitores de escenario en el móvil.",
      h1: "QLab para Windows: una alternativa basada en cues",
      intro: "QLab es un programa de reproducción por cues muy usado en teatro y espectáculos en vivo, pero solo funciona en Mac. StageCueShow ofrece la misma forma de trabajar en Windows: crea una lista de cues, pulsa GO y lleva el espectáculo, con monitores de escenario en los móviles de la banda.",
      points: [
        ["La forma de trabajar que ya conoces", "Cues numerados de audio, fundidos, paradas, MIDI y luces, lanzados en orden con un botón GO o un pedal MIDI."],
        ["Sonido, luces y vídeo en un solo archivo", "Los cues de audio, las luces DMX por Art-Net o sACN y los vídeos o imágenes para el proyector se guardan juntos en un archivo que puedes llevar a otro PC."],
        ["Pensado para los nervios del estreno", "Una comprobación del show detecta archivos de audio que faltan antes de abrir puertas, el bloqueo evita cambios accidentales y, tras un fallo, continúas desde el mismo cue."],
        ["Empieza sin pagar", "El plan gratis no tiene límite de tiempo, y puedes probar la consola en el navegador antes de instalar nada."],
      ],
      who: ["Escuelas y grupos de teatro aficionado con PC Windows", "Bandas que lanzan pistas, claqueta y MIDI desde un portátil", "Técnicos de sonido que quieren un botón GO sencillo y un pedal MIDI"],
      rows: [
        ["Funciona en", "Windows 10/11", "Solo macOS"],
        ["Precio", "{price}", "Versión gratuita y licencias de pago"],
        ["Cues de audio con fundidos", "Sí", "Sí"],
        ["MIDI entrada/salida", "Sí", "Sí"],
        ["Monitores de escenario en el móvil (letras, notas, siguiente cue)", "Integrados, por código QR", "No integrados"],
        ["Generador de claqueta", "Integrado", "No integrado"],
      ],
    },
    sv: {
      slug: "qlab-for-windows-sv",
      label: "QLab för Windows",
      title: "QLab för Windows? StageCueShow, ett cue-baserat alternativ",
      desc: "QLab finns bara för Mac. StageCueShow ger samma cuelista och GO-knapp på Windows 10/11: ljud, MIDI, DMX-ljus och scenmonitorer i mobilen. Gratisplan.",
      h1: "QLab för Windows: ett cue-baserat alternativ",
      intro: "QLab är ett populärt cue-baserat uppspelningsprogram för teater och liveshower, men det finns bara för Mac. StageCueShow ger Windows-användare samma arbetssätt: bygg en cuelista, tryck GO och kör showen – med scenmonitorer för bandet i deras egna mobiler.",
      points: [
        ["Arbetssättet du känner igen", "Numrerade cues för ljud, fades, stopp, MIDI och ljus som körs i ordning med en GO-knapp eller en MIDI-fotpedal."],
        ["Ljud, ljus och video i en showfil", "Ljud-cues, DMX-ljus över Art-Net eller sACN och video eller bilder för en projektor sparas tillsammans i en fil som kan flyttas till en annan dator."],
        ["Gjort för en nervös premiär", "En showkontroll hittar saknade ljudfiler innan dörrarna öppnas, ett showlås hindrar oavsiktliga ändringar, och efter en krasch fortsätter du från samma cue."],
        ["Börja utan att betala", "Gratisplanen har ingen tidsgräns, och du kan prova konsolen i webbläsaren innan du installerar något."],
      ],
      who: ["Skolor och amatörteatrar som har Windows-datorer", "Band som kör backing tracks, klick och MIDI från en laptop", "Ljudtekniker som vill ha en enkel GO-knapp och en MIDI-fotpedal"],
      rows: [
        ["Körs på", "Windows 10/11", "Endast macOS"],
        ["Pris", "{price}", "Gratisversion och betalda licenser"],
        ["Ljud-cues med fades", "Ja", "Ja"],
        ["MIDI in/ut", "Ja", "Ja"],
        ["Scenmonitorer i mobilen (text, anteckningar, nästa cue)", "Inbyggt, via QR-kod", "Inte inbyggt"],
        ["Klickspårsgenerator", "Inbyggd", "Inte inbyggd"],
      ],
    },
    no: {
      slug: "qlab-for-windows-no",
      label: "QLab for Windows",
      title: "QLab for Windows? StageCueShow, et cue-basert alternativ",
      desc: "QLab finnes bare for Mac. StageCueShow gir samme cueliste og GO-knapp på Windows 10/11: lyd, MIDI, DMX-lys og scenemonitorer på mobilen. Gratisplan.",
      h1: "QLab for Windows: et cue-basert alternativ",
      intro: "QLab er et populært cue-basert avspillingsprogram for teater og liveshow, men det finnes bare for Mac. StageCueShow gir Windows-brukere samme arbeidsmåte: bygg en cueliste, trykk GO og kjør showet – med scenemonitorer for bandet på deres egne mobiler.",
      points: [
        ["Arbeidsmåten du kjenner", "Nummererte cues for lyd, fades, stopp, MIDI og lys, som kjøres i rekkefølge med én GO-knapp eller en MIDI-fotpedal."],
        ["Lyd, lys og video i én showfil", "Lyd-cues, DMX-lys over Art-Net eller sACN og video eller bilder til en projektor lagres samlet i én fil som kan flyttes til en annen PC."],
        ["Laget for en nervøs premiere", "En showsjekk finner manglende lydfiler før dørene åpner, en showlås hindrer utilsiktede endringer, og etter en krasj fortsetter du fra samme cue."],
        ["Kom i gang uten å betale", "Gratisplanen har ingen tidsbegrensning, og du kan prøve konsollen i nettleseren før du installerer noe."],
      ],
      who: ["Skoler og amatørteatre som har Windows-PC-er", "Band som kjører backing tracks, klikk og MIDI fra én bærbar", "Lydteknikere som vil ha en enkel GO-knapp og en MIDI-fotpedal"],
      rows: [
        ["Kjører på", "Windows 10/11", "Kun macOS"],
        ["Pris", "{price}", "Gratisversjon og betalte lisenser"],
        ["Lyd-cues med fades", "Ja", "Ja"],
        ["MIDI inn/ut", "Ja", "Ja"],
        ["Scenemonitorer på mobilen (tekst, notater, neste cue)", "Innebygd, via QR-kode", "Ikke innebygd"],
        ["Klikkspor-generator", "Innebygd", "Ikke innebygd"],
      ],
    },
  },
  showcontrol: {
    en: {
      slug: "show-control-software",
      label: "Show control software",
      title: "Show control software for Windows – StageCueShow",
      desc: "Run sound, MIDI, DMX lighting and video from one cue list on Windows 10/11. Built for theatre, school plays, churches and events. Free plan, runs offline.",
      h1: "Show control software for Windows",
      intro: "StageCueShow runs a whole performance from one cue list: sound effects and music, lighting, video and MIDI. The operator presses GO and the next cue plays, on time, every night.",
      points: [
        ["One cue list for the whole show", "Audio, fade, stop, MIDI, lighting and memo cues sit in show order. Group cues start several things on one GO, and auto-follow chains cues together."],
        ["Sound to the right speakers", "Route each audio cue to its own output, up to 32 channels, and listen to a cue in headphones before it goes out to the room."],
        ["Lighting and video included", "Store DMX looks as cues and send them over Art-Net or sACN. Show video and images on a projector from the same list."],
        ["Safe on show night", "The Windows app runs without internet. A show check finds missing files, and a second PC can follow along as a hot standby."],
      ],
      who: ["Theatres, revues and school productions", "Churches, conferences and events with a fixed running order", "Sound and light operators who run the show alone"],
    },
    da: {
      slug: "showstyring-teater",
      label: "Showstyring til teater",
      title: "Showstyring til teater og events på Windows – StageCueShow",
      desc: "Afvikl lyd, MIDI, DMX-lys og video fra én cue-liste på Windows 10/11. Til teater, revy, skoleforestillinger, kirker og events. Gratis plan, virker offline.",
      h1: "Showstyring og lydafvikling til teater på Windows",
      intro: "StageCueShow afvikler en hel forestilling fra én cue-liste: lydeffekter og musik, lys, video og MIDI. Afvikleren trykker GO, og næste cue kører – til tiden, hver aften.",
      points: [
        ["Én cue-liste til hele forestillingen", "Lyd-, fade-, stop-, MIDI-, lys- og memo-cues står i forestillingens rækkefølge. Gruppe-cues starter flere ting på ét GO, og auto-følg kæder cues sammen."],
        ["Lyden ud i de rigtige højttalere", "Send hvert lyd-cue til sin egen udgang, op til 32 kanaler, og forlyt et cue i hovedtelefoner, før det går ud i salen."],
        ["Lys og video er med", "Gem DMX-lysbilleder som cues og send dem over Art-Net eller sACN. Vis video og billeder på en projektor fra samme liste."],
        ["Tryg på premiereaftenen", "Windows-programmet kører uden internet. Et show-tjek finder manglende filer, og en ekstra pc kan følge med som hot-standby."],
      ],
      who: ["Teatre, revyer og skoleforestillinger", "Kirker, konferencer og events med fast afviklingsplan", "Lyd- og lysfolk, der afvikler showet alene"],
    },
    de: {
      slug: "show-control-software-theater",
      label: "Show-Control-Software",
      title: "Show-Control-Software für Windows – StageCueShow",
      desc: "Ton, MIDI, DMX-Licht und Video aus einer Cue-Liste unter Windows 10/11. Für Theater, Schulaufführungen, Kirchen und Events. Gratis-Plan, läuft offline.",
      h1: "Show-Control-Software für Theater unter Windows",
      intro: "StageCueShow fährt eine ganze Vorstellung aus einer Cue-Liste: Geräusche und Musik, Licht, Video und MIDI. Die Technik drückt GO, und der nächste Cue läuft – pünktlich, jeden Abend.",
      points: [
        ["Eine Cue-Liste für die ganze Vorstellung", "Audio-, Fade-, Stopp-, MIDI-, Licht- und Memo-Cues stehen in Ablaufreihenfolge. Gruppen-Cues starten mehrere Dinge mit einem GO, und Auto-Follow verkettet Cues."],
        ["Ton auf die richtigen Lautsprecher", "Jeder Audio-Cue geht auf seinen eigenen Ausgang, bis zu 32 Kanäle, und lässt sich im Kopfhörer vorhören, bevor er in den Saal geht."],
        ["Licht und Video inklusive", "DMX-Stimmungen als Cues speichern und über Art-Net oder sACN senden. Videos und Bilder laufen aus derselben Liste über den Beamer."],
        ["Sicher am Premierenabend", "Die Windows-App läuft ohne Internet. Ein Show-Check findet fehlende Dateien, und ein zweiter PC kann als Hot-Standby mitlaufen."],
      ],
      who: ["Theater, Kabarett und Schulaufführungen", "Kirchen, Konferenzen und Events mit festem Ablauf", "Ton- und Lichttechniker, die die Show allein fahren"],
    },
    fr: {
      slug: "logiciel-regie-spectacle",
      label: "Logiciel de régie",
      title: "Logiciel de régie de spectacle pour Windows – StageCueShow",
      desc: "Lancez son, MIDI, lumière DMX et vidéo depuis une seule liste de cues sous Windows 10/11. Pour le théâtre, les écoles, les églises et l'événementiel.",
      h1: "Logiciel de régie son et lumière pour Windows",
      intro: "StageCueShow fait tourner tout un spectacle depuis une seule liste de cues : bruitages et musiques, lumière, vidéo et MIDI. Le régisseur appuie sur GO et le cue suivant part, à l'heure, chaque soir.",
      points: [
        ["Une seule liste pour tout le spectacle", "Les cues audio, fondu, arrêt, MIDI, lumière et mémo sont rangés dans l'ordre du spectacle. Les groupes lancent plusieurs éléments sur un seul GO et l'enchaînement automatique relie les cues."],
        ["Le son vers les bonnes enceintes", "Envoyez chaque cue audio vers sa propre sortie, jusqu'à 32 canaux, et écoutez-le au casque avant de l'envoyer en salle."],
        ["Lumière et vidéo comprises", "Enregistrez des états lumineux DMX comme cues et envoyez-les en Art-Net ou sACN. Diffusez vidéos et images sur un projecteur depuis la même liste."],
        ["Serein le soir de la première", "L'application Windows fonctionne sans Internet. Une vérification repère les fichiers manquants, et un second PC peut suivre en secours."],
      ],
      who: ["Théâtres, revues et spectacles scolaires", "Églises, conférences et événements au déroulé fixe", "Régisseurs son et lumière qui gèrent seuls le spectacle"],
    },
    es: {
      slug: "software-control-espectaculos",
      label: "Control de espectáculos",
      title: "Control de espectáculos para Windows – StageCueShow",
      desc: "Lanza sonido, MIDI, luces DMX y vídeo desde una sola lista de cues en Windows 10/11. Para teatro, colegios, iglesias y eventos. Plan gratis, sin conexión.",
      h1: "Software de control de espectáculos para Windows",
      intro: "StageCueShow lleva toda una función desde una sola lista de cues: efectos de sonido y música, luces, vídeo y MIDI. El técnico pulsa GO y entra el siguiente cue, a tiempo, cada noche.",
      points: [
        ["Una lista de cues para toda la función", "Los cues de audio, fundido, parada, MIDI, luces y memo están en el orden del espectáculo. Los grupos lanzan varias cosas con un solo GO y el seguimiento automático encadena cues."],
        ["El sonido a los altavoces correctos", "Envía cada cue de audio a su propia salida, hasta 32 canales, y escúchalo en auriculares antes de que suene en la sala."],
        ["Luces y vídeo incluidos", "Guarda escenas DMX como cues y envíalas por Art-Net o sACN. Muestra vídeos e imágenes en un proyector desde la misma lista."],
        ["Tranquilidad la noche del estreno", "La aplicación de Windows funciona sin internet. Una comprobación detecta archivos que faltan, y un segundo PC puede seguir el show como respaldo."],
      ],
      who: ["Teatros, revistas y funciones escolares", "Iglesias, conferencias y eventos con un guion fijo", "Técnicos de sonido y luces que llevan el show solos"],
    },
    sv: {
      slug: "showkontroll-teater",
      label: "Showkontroll för teater",
      title: "Show control-program för Windows – StageCueShow",
      desc: "Kör ljud, MIDI, DMX-ljus och video från en cuelista på Windows 10/11. För teater, skolföreställningar, kyrkor och evenemang. Gratisplan, fungerar offline.",
      h1: "Show control och ljudkörning för teater på Windows",
      intro: "StageCueShow kör en hel föreställning från en cuelista: ljudeffekter och musik, ljus, video och MIDI. Teknikern trycker GO och nästa cue går – i tid, varje kväll.",
      points: [
        ["En cuelista för hela föreställningen", "Ljud-, fade-, stopp-, MIDI-, ljus- och memo-cues ligger i föreställningens ordning. Gruppcues startar flera saker på ett GO, och auto-följ kedjar ihop cues."],
        ["Ljudet till rätt högtalare", "Skicka varje ljud-cue till sin egen utgång, upp till 32 kanaler, och förlyssna i hörlurar innan det går ut i salongen."],
        ["Ljus och video ingår", "Spara DMX-ljusbilder som cues och skicka dem över Art-Net eller sACN. Visa video och bilder på en projektor från samma lista."],
        ["Trygg på premiärkvällen", "Windows-appen körs utan internet. En showkontroll hittar saknade filer, och en andra dator kan följa med som hot-standby."],
      ],
      who: ["Teatrar, revyer och skolföreställningar", "Kyrkor, konferenser och evenemang med fast körschema", "Ljud- och ljustekniker som kör showen själva"],
    },
    no: {
      slug: "showstyring-teater-no",
      label: "Showstyring for teater",
      title: "Showstyring for teater og arrangementer – StageCueShow",
      desc: "Kjør lyd, MIDI, DMX-lys og video fra én cueliste på Windows 10/11. For teater, revy, skoleforestillinger, kirker og arrangementer. Gratisplan, virker offline.",
      h1: "Showstyring og lydavvikling for teater på Windows",
      intro: "StageCueShow kjører en hel forestilling fra én cueliste: lydeffekter og musikk, lys, video og MIDI. Teknikeren trykker GO, og neste cue går – i tide, hver kveld.",
      points: [
        ["Én cueliste for hele forestillingen", "Lyd-, fade-, stopp-, MIDI-, lys- og memo-cues står i forestillingens rekkefølge. Gruppecues starter flere ting på ett GO, og auto-følg kjeder cues sammen."],
        ["Lyden ut i riktige høyttalere", "Send hvert lyd-cue til sin egen utgang, opptil 32 kanaler, og forlytt et cue i hodetelefoner før det går ut i salen."],
        ["Lys og video er med", "Lagre DMX-lysbilder som cues og send dem over Art-Net eller sACN. Vis video og bilder på en projektor fra samme liste."],
        ["Trygg på premierekvelden", "Windows-appen kjører uten internett. En showsjekk finner manglende filer, og en ekstra PC kan følge med som hot-standby."],
      ],
      who: ["Teatre, revyer og skoleforestillinger", "Kirker, konferanser og arrangementer med fast kjøreplan", "Lyd- og lysteknikere som kjører showet alene"],
    },
  },
  backing: {
    en: {
      slug: "backing-track-player",
      label: "Backing track player",
      title: "Backing track player for Windows – StageCueShow",
      desc: "Play backing tracks and click live from a Windows laptop. Click to the drummer, tracks to the PA, start songs with a MIDI pedal. Lyrics on the band's phones.",
      h1: "Backing track player for live bands on Windows",
      intro: "StageCueShow plays your backing tracks in setlist order and keeps the band together: click in the in-ears, tracks to the front of house, and lyrics and chords on every musician's phone.",
      points: [
        ["Click and tracks on separate outputs", "Send each track to its own output on your audio interface, so the click reaches the in-ears and never the audience."],
        ["Built-in click track", "Generate a click with tempo changes and a spoken count-in instead of recording one for every song."],
        ["Hands-free start", "Connect any USB MIDI foot pedal, click Learn and press the pedal. From then on it starts the next song."],
        ["Stage monitors on phones", "The band scans a QR code and sees lyrics, chords, tabs and their own notes for the current song. No login needed."],
      ],
      who: ["Bands and duos playing with backing tracks", "Cover and party bands with a fixed setlist", "Solo artists who start everything themselves"],
    },
    da: {
      slug: "backing-track-afspiller",
      label: "Backing track-afspiller",
      title: "Backing track-afspiller til Windows – StageCueShow",
      desc: "Afspil backing tracks og click live fra en Windows-bærbar. Click til trommeslageren, tracks til PA'en, start sange med en MIDI-pedal. Tekster på telefonen.",
      h1: "Backing track-afspiller til livebands på Windows",
      intro: "StageCueShow afspiller jeres backing tracks i setlistens rækkefølge og holder bandet samlet: click i in-ears, tracks ud i salen og tekst og akkorder på hver musikers telefon.",
      points: [
        ["Click og tracks på hver sin udgang", "Send hvert spor til sin egen udgang på lydkortet, så clicket når in-ears og aldrig publikum."],
        ["Indbygget clicktrack", "Lav et click med tempoændringer og talt optælling i stedet for at indspille et til hver sang."],
        ["Start uden hænder", "Tilslut en USB-MIDI-fodpedal, klik Lær og tryk på pedalen. Derefter starter den næste sang."],
        ["Scenemonitorer på telefonen", "Bandet scanner en QR-kode og ser tekst, akkorder, tabs og egne noter til den aktuelle sang. Uden login."],
      ],
      who: ["Bands og duoer, der spiller med backing tracks", "Cover- og festbands med fast setliste", "Solister, der selv starter det hele"],
    },
    de: {
      slug: "backing-track-player-de",
      label: "Backing-Track-Player",
      title: "Backing-Track-Player für Windows – StageCueShow",
      desc: "Backing-Tracks und Click live vom Windows-Laptop. Click zum Drummer, Tracks auf die PA, Songstart per MIDI-Pedal. Songtexte auf den Handys der Band.",
      h1: "Backing-Track-Player für Live-Bands unter Windows",
      intro: "StageCueShow spielt eure Backing-Tracks in Setlisten-Reihenfolge und hält die Band zusammen: Click im In-Ear, Tracks auf die PA und Texte und Akkorde auf dem Handy jedes Musikers.",
      points: [
        ["Click und Tracks auf getrennten Ausgängen", "Jede Spur geht auf einen eigenen Ausgang des Audio-Interfaces, so landet der Click im In-Ear und nie beim Publikum."],
        ["Eingebauter Click-Track", "Einen Click mit Tempowechseln und gesprochenem Einzähler erzeugen, statt für jeden Song einen aufzunehmen."],
        ["Start ohne Hände", "Ein USB-MIDI-Fußpedal anschließen, auf Lernen klicken und das Pedal treten. Danach startet es den nächsten Song."],
        ["Bühnenmonitore auf dem Handy", "Die Band scannt einen QR-Code und sieht Texte, Akkorde, Tabs und eigene Notizen zum aktuellen Song. Ohne Login."],
      ],
      who: ["Bands und Duos mit Backing-Tracks", "Cover- und Partybands mit fester Setliste", "Solokünstler, die alles selbst starten"],
    },
    fr: {
      slug: "lecteur-backing-tracks",
      label: "Lecteur de backing tracks",
      title: "Lecteur de backing tracks pour Windows – StageCueShow",
      desc: "Jouez backing tracks et clic en live depuis un portable Windows. Clic pour le batteur, pistes vers la sono, démarrage à la pédale MIDI. Paroles sur téléphone.",
      h1: "Lecteur de backing tracks pour groupes live sous Windows",
      intro: "StageCueShow lit vos backing tracks dans l'ordre de la setlist et garde le groupe ensemble : clic dans les in-ears, pistes vers la façade, paroles et accords sur le téléphone de chaque musicien.",
      points: [
        ["Clic et pistes sur des sorties séparées", "Envoyez chaque piste vers sa propre sortie de la carte son : le clic arrive dans les in-ears et jamais dans la salle."],
        ["Clic intégré", "Générez un clic avec changements de tempo et décompte vocal au lieu d'en enregistrer un pour chaque morceau."],
        ["Démarrage sans les mains", "Branchez une pédale USB-MIDI, cliquez sur Learn et appuyez sur la pédale. Elle lance ensuite le morceau suivant."],
        ["Retours de scène sur téléphone", "Le groupe scanne un code QR et voit paroles, accords, tablatures et notes personnelles du morceau en cours. Sans compte."],
      ],
      who: ["Groupes et duos qui jouent avec des backing tracks", "Groupes de reprises et de soirée avec une setlist fixe", "Artistes solo qui lancent tout eux-mêmes"],
    },
    es: {
      slug: "reproductor-backing-tracks",
      label: "Reproductor de backing tracks",
      title: "Reproductor de backing tracks para Windows – StageCueShow",
      desc: "Reproduce backing tracks y claqueta en directo desde un portátil Windows. Claqueta para el batería, pistas a la PA, inicio con pedal MIDI. Letras en el móvil.",
      h1: "Reproductor de backing tracks para bandas en directo",
      intro: "StageCueShow reproduce tus backing tracks en el orden del setlist y mantiene unida a la banda: claqueta en los in-ears, pistas hacia la sala y letras y acordes en el móvil de cada músico.",
      points: [
        ["Claqueta y pistas en salidas separadas", "Envía cada pista a su propia salida de la interfaz de audio: la claqueta llega a los in-ears y nunca al público."],
        ["Claqueta integrada", "Genera una claqueta con cambios de tempo y cuenta de entrada por voz en lugar de grabar una para cada canción."],
        ["Inicio sin manos", "Conecta un pedal USB-MIDI, haz clic en Learn y pisa el pedal. A partir de ahí inicia la siguiente canción."],
        ["Monitores de escenario en el móvil", "La banda escanea un código QR y ve letras, acordes, tablaturas y sus propias notas de la canción actual. Sin registro."],
      ],
      who: ["Bandas y dúos que tocan con backing tracks", "Bandas de versiones y de fiestas con setlist fijo", "Solistas que lo lanzan todo ellos mismos"],
    },
    sv: {
      slug: "backing-track-spelare",
      label: "Backing track-spelare",
      title: "Backing track-spelare för Windows – StageCueShow",
      desc: "Spela backing tracks och klick live från en Windows-laptop. Klick till trummisen, spår till PA:t, starta låtar med en MIDI-pedal. Texter i bandets mobiler.",
      h1: "Backing track-spelare för liveband på Windows",
      intro: "StageCueShow spelar era backing tracks i låtlistans ordning och håller ihop bandet: klick i in-ears, spår ut i PA:t och text och ackord i varje musikers mobil.",
      points: [
        ["Klick och spår på skilda utgångar", "Skicka varje spår till sin egen utgång på ljudkortet, så att klicket når in-ears och aldrig publiken."],
        ["Inbyggt klickspår", "Skapa ett klick med tempoändringar och talad inräkning i stället för att spela in ett för varje låt."],
        ["Starta utan händer", "Anslut en USB-MIDI-fotpedal, klicka på Learn och trampa på pedalen. Sedan startar den nästa låt."],
        ["Scenmonitorer i mobilen", "Bandet skannar en QR-kod och ser text, ackord, tabbar och egna anteckningar för aktuell låt. Ingen inloggning."],
      ],
      who: ["Band och duor som spelar med backing tracks", "Cover- och partyband med fast låtlista", "Soloartister som startar allt själva"],
    },
    no: {
      slug: "backing-track-avspiller",
      label: "Backing track-avspiller",
      title: "Backing track-avspiller for Windows – StageCueShow",
      desc: "Spill backing tracks og klikk live fra en Windows-bærbar. Klikk til trommisen, spor til PA-en, start låter med en MIDI-pedal. Tekster på bandets mobiler.",
      h1: "Backing track-avspiller for liveband på Windows",
      intro: "StageCueShow spiller backing tracks i setlistens rekkefølge og holder bandet samlet: klikk i in-ears, spor ut i PA-en og tekst og akkorder på mobilen til hver musiker.",
      points: [
        ["Klikk og spor på hver sin utgang", "Send hvert spor til sin egen utgang på lydkortet, slik at klikket når in-ears og aldri publikum."],
        ["Innebygd klikkspor", "Lag et klikk med tempoendringer og talt inntelling i stedet for å spille inn ett for hver låt."],
        ["Start uten hender", "Koble til en USB-MIDI-fotpedal, klikk Learn og tråkk på pedalen. Deretter starter den neste låt."],
        ["Scenemonitorer på mobilen", "Bandet skanner en QR-kode og ser tekst, akkorder, tabs og egne notater for låten som spilles. Ingen innlogging."],
      ],
      who: ["Band og duoer som spiller med backing tracks", "Cover- og festband med fast setliste", "Soloartister som starter alt selv"],
    },
  },
};

/** Fixed texts shared by every landing page. "{p}" becomes the monthly Pro price. */
export const LANDING_UI: Record<Lang, { compare: string; who: string; download: string; demo: string; pricing: string; price: string; more: string; notice: string }> = {
  en: { compare: "Quick comparison", who: "Who it is for", download: "⬇ Download free for Windows", demo: "Try it in the browser", pricing: "See pricing", price: "Free plan · Pro from {p} per month", more: "Also from StageCueShow", notice: "QLab® is a registered trademark of Figure 53, LLC. StageCueShow is an independent product and is not affiliated with, sponsored or endorsed by Figure 53, LLC. Check the vendor's website for current versions and pricing." },
  da: { compare: "Kort sammenligning", who: "Hvem er det til?", download: "⬇ Hent gratis til Windows", demo: "Prøv i browseren", pricing: "Se priser", price: "Gratis plan · Pro fra {p} pr. måned", more: "Læs også", notice: "QLab® er et registreret varemærke tilhørende Figure 53, LLC. StageCueShow er et selvstændigt produkt og er ikke tilknyttet, sponsoreret eller godkendt af Figure 53, LLC. Se producentens hjemmeside for aktuelle versioner og priser." },
  de: { compare: "Kurzer Vergleich", who: "Für wen?", download: "⬇ Kostenlos für Windows herunterladen", demo: "Im Browser ausprobieren", pricing: "Preise ansehen", price: "Gratis-Plan · Pro ab {p} pro Monat", more: "Auch interessant", notice: "QLab® ist eine eingetragene Marke von Figure 53, LLC. StageCueShow ist ein eigenständiges Produkt und steht in keiner Verbindung zu Figure 53, LLC und wird von dieser weder gesponsert noch unterstützt. Aktuelle Versionen und Preise stehen auf der Website des Herstellers." },
  fr: { compare: "Comparaison rapide", who: "Pour qui ?", download: "⬇ Télécharger gratuitement pour Windows", demo: "Essayer dans le navigateur", pricing: "Voir les tarifs", price: "Offre gratuite · Pro à partir de {p} par mois", more: "À lire aussi", notice: "QLab® est une marque déposée de Figure 53, LLC. StageCueShow est un produit indépendant, sans lien avec Figure 53, LLC, qui ne le sponsorise ni ne l'approuve. Consultez le site de l'éditeur pour les versions et les tarifs actuels." },
  es: { compare: "Comparación rápida", who: "¿Para quién es?", download: "⬇ Descargar gratis para Windows", demo: "Probar en el navegador", pricing: "Ver precios", price: "Plan gratis · Pro desde {p} al mes", more: "Lee también", notice: "QLab® es una marca registrada de Figure 53, LLC. StageCueShow es un producto independiente y no está afiliado, patrocinado ni avalado por Figure 53, LLC. Consulta la web del fabricante para ver las versiones y los precios actuales." },
  sv: { compare: "Snabb jämförelse", who: "Vem är det för?", download: "⬇ Ladda ner gratis för Windows", demo: "Prova i webbläsaren", pricing: "Se priser", price: "Gratisplan · Pro från {p} per månad", more: "Läs också", notice: "QLab® är ett registrerat varumärke som tillhör Figure 53, LLC. StageCueShow är en fristående produkt och är inte knuten till, sponsrad eller godkänd av Figure 53, LLC. Se tillverkarens webbplats för aktuella versioner och priser." },
  no: { compare: "Kort sammenligning", who: "Hvem er det for?", download: "⬇ Last ned gratis for Windows", demo: "Prøv i nettleseren", pricing: "Se priser", price: "Gratisplan · Pro fra {p} per måned", more: "Les også", notice: "QLab® er et registrert varemerke som tilhører Figure 53, LLC. StageCueShow er et selvstendig produkt og er ikke tilknyttet, sponset eller godkjent av Figure 53, LLC. Se produsentens nettsted for gjeldende versjoner og priser." },
};

const LOCALE: Record<Lang, string> = { en: "en_US", da: "da_DK", de: "de_DE", fr: "fr_FR", es: "es_ES", sv: "sv_SE", no: "nb_NO" };
const CURRENCY: Record<Lang, string> = { en: "USD", da: "DKK", de: "EUR", fr: "EUR", es: "EUR", sv: "SEK", no: "NOK" };

const BY_SLUG = new Map<string, { topic: Topic; lang: Lang }>();
for (const topic of TOPICS) for (const lang of LANGS) BY_SLUG.set(LANDING[topic][lang].slug, { topic, lang });

/** Which topic and language an address belongs to. */
export function findLanding(slug: string): { topic: Topic; lang: Lang } | undefined {
  return BY_SLUG.get(slug);
}

export function landingUrl(topic: Topic, lang: Lang): string {
  return `${SITE_URL}/${LANDING[topic][lang].slug}`;
}

/** Every landing address, for the sitemap. */
export function landingUrls(): string[] {
  return TOPICS.flatMap((topic) => LANGS.map((lang) => landingUrl(topic, lang)));
}

/** Tells search engines what the program is; no ratings, since there are none to report. */
export function softwareLd(lang: Lang, description: string) {
  return {
    type: "application/ld+json",
    children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "StageCueShow",
      description,
      inLanguage: lang === "no" ? "nb" : lang,
      operatingSystem: "Windows 10, Windows 11",
      applicationCategory: "MultimediaApplication",
      url: `${SITE_URL}/`,
      downloadUrl: `${SITE_URL}/download`,
      offers: { "@type": "Offer", price: "0", priceCurrency: CURRENCY[lang] },
    }),
  };
}

/** Head tags for one landing page: its own canonical plus links to the same topic in every language. */
export function landingHead(topic: Topic, lang: Lang) {
  const page = LANDING[topic][lang];
  const url = landingUrl(topic, lang);
  return {
    meta: [
      { title: page.title },
      { name: "description", content: page.desc },
      { property: "og:title", content: page.title },
      { property: "og:description", content: page.desc },
      { property: "og:type", content: "article" },
      { property: "og:locale", content: LOCALE[lang] },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "canonical", href: url },
      ...LANGS.map((l) => ({ rel: "alternate", hrefLang: l === "no" ? "nb" : l, href: landingUrl(topic, l) })),
      { rel: "alternate", hrefLang: "x-default", href: landingUrl(topic, "en") },
    ],
    scripts: [softwareLd(lang, page.desc)],
  };
}
