- [x] Monitor-profiler pr. show og personlige cue-noter på PC og mobil.
- [x] Personlige QR-links og passiv profilvisning.
- [x] Test gemning, synkronisering og fallback.
- [x] Memoer/rolle-noter i grupper på scenemonitor + stående memo.
- [x] Gruppe: "start efter gruppe-GO" i stedet for næste cue/post-wait; ventende vises i Aktive.
- [x] Cue-standarder gemt i showet.
- [x] Monitor husker tidligere shows.
- [x] Desktop: ingen tilbage/salgssider; Pro-licens læses altid.
- [x] Søgning og sang-rækkefølge.
- [x] Tabs 4–8 strenge + transponering.
- [x] Dialoger øverst; vindues-snap (frit/gitter/magnet).
- [x] Modul 1: Sprogmenu og sprogvælger i Generelt; skift og genåbning afprøvet. Nogle eksisterende tekster mangler fortsat oversættelse.
- [x] OSC-cues og virtuel MIDI-port-genkendelse.
- [x] Lokal Wi-Fi-scenemonitor uden internet (v0.1.4).
- [x] Release: Video- og billed-cues med projektor/skærm-output, fades, lokal lagring og backup; billed- og video-GO samt Stop alt afprøvet i gæstedemo og almindeligt show på testkonto; gemning/genåbning og mobil 390px kontrolleret, 163 tests består.
- [ ] Release: Video-output i Windows-appen og på fysisk projektor (kræver ny Windows-build og ejerens udstyr).
- [x] Release: Playlister i gruppe-cues (i rækkefølge, tilfældig, gentag, pause mellem numre); afprøvet i browserdemoen med GO og Stop alt.
- [x] Lamper: lampetyper (indbyggede, egne og import fra Open Fixture Library .json / QLC+ .qxf), lamper på startkanal, kanalnavne, farvevælger og skydere pr. lampe i lys-cues og DMX-arbejdsfladen, advarsel i Tjek show; afprøvet i browserdemoen på dansk og tysk. Fysisk lys er ikke afprøvet.
- [x] ASIO-lyd: sikkerhedsbuffer med valg af forsinkelse, status for udfald og driverfejl, tjek af manglende ASIO-udgang; bufferlogikken er testet, selve Windows-delen er ikke bygget eller hørt endnu.
- [x] Release: Backup-PC følger masterens GO/stop (lydløs eller med lyd), samtidig lokal og internetforbindelse, manuelt indtastet masterkode og valgfri automatisk overtagelse; internet, GO, masterstatus og manuel overtagelse er afprøvet med to åbne pulte på testkonto. Lokal Windows-forbindelse og automatisk overtagelse kræver fortsat fysisk test med to PC'er.
- [x] Oversættelser: alle tekster i pult, telefon, scenemonitor, login, konto, vilkår og privatliv på alle seks sprog; pulten gennemgået på tysk i browserdemoen, 242 tests består. Indloggede sider (showoversigt, konto, telefon, scenemonitor) er ikke set i browseren.
- [x] Oversættelser: Windows-installationsguiden følger computerens sprog (7 sprog), og den lokale Wi-Fi-scenemonitor følger telefonens sprog (afprøvet i browser). Systemmails er bevidst kun på engelsk.
- [ ] Installationsguidens sprog set på en Windows-PC (kræver ny Windows-build).
- [ ] Release: Samlet regressionstest og ny Windows-udgivelse.
- [ ] Release: Fysisk DMX-, ASIO- og to-PC-test (kræver ejerens udstyr).
- [ ] Release: Udgiv hjemmesiden efter samlet godkendelse.
- [x] Links åbner i computerens egen browser fra Windows-appen (uden ekstra plugin); linkreglerne er afprøvet i browseren.
- [ ] Links fra Windows-appen afprøvet på en Windows-PC (kræver ny Windows-build).
- [x] Opdater vilkår og installationslicens: lysstyring, sikkerhed, offline-brug, netværk og Art-Net-kreditering; Gratis/Pro uændret.
- [x] Visuel opgradering: højere kontrast og tynde skillelinjer i menuer, indstillinger og cue-faner; 117 tests består og menu afprøvet separat.
- [ ] Visuel kontrol af indstillinger og cue-faner i eget show (venter: kontoen har allerede tre registrerede pult-enheder; ingen enheder fjernet).
- [x] Fase 1: Pro / Teater & Skole, Akt/Scene og trinvis oprettelse/redigering; testet med GO, jingleafspilning, frem/tilbage, annullering og genåbning.
- [x] Fase 2: Classic med sætlistefokus, BPM/takt-puls og auto-stop ved sanggrænser.
- [x] Fase 3: Lydbræt i fuldskærm (store pads, nedtælling, Stop alle, taltaster 1-0); tests består, ikke afprøvet visuelt.
- [x] Fase 4: Talertimer og faste afviklingsknapper, også på scenemonitor (ikke afprøvet på telefon).
- [x] Selvstændig DMX-arbejdsflade: faders, gitter, cue-redigering og test af kanal 10/512 afprøvet i browseren; fysisk output kræver Windows og DMX-udstyr.

- [x] Demo-show med indbygget lyd og lys, velkomst-guide i tre trin og genvejsoversigt på ?; afprøvet i pulten.
- [x] Modul 1: Browserprøve uden login med lokal demo; GO, gemning og adskillelse fra kontoens shows afprøvet.
- [x] Modul 1: 10 DMX-universer testet; kanal 10/512 programmeret og afprøvet i browseren. Deaktivering rydder niveauer og fades; fysisk Windows/DMX-output mangler hardwaretest.
- [x] Live-testkøb gennemført af ejeren.

- [x] Prepare six branded authentication emails and sender integration.
- [x] Use the requested root-domain sender address while preserving managed delivery and support replies.
- [ ] Diagnose Zoho SPF warning (waiting for screenshot with Zoho's recommended record; one SPF record is already publicly present).
- [x] Custom email sending activated; owner confirmed system mail and contact mail arrive outside spam.
- [x] Klip i lydcues: klippemærker på lydkurven deler et cue i flere uden at ændre filen; afprøvet i browserdemoen.
- [x] To uafhængige skærme til video og billeder; afprøvet i browseren med to vinduer, ikke på to fysiske projektorer.
- [x] Forside og FAQ: "100% offline" ændret til "kan køre 100% offline" på alle sprog.
- [x] Samlet gennemtest i browserdemoen: 208 tests, alle offentlige sider, hvert menupunkt, alle cue-typer, hele demo-showet med GO, guiden, Classic og telefonbredde; ingen fejl fundet. Ikke dækket: indloggede funktioner (sky-gemning, telefon-fjernbetjening, konto), Windows-appen og fysisk udstyr.
- [x] Telefon: cue-listen som hovedskærm med Tilføj cue, egen side pr. cue, små GO/Stop-knapper der kan slås fra under Indstillinger; vælges kun automatisk på små skærme uden for Windows-appen. Afprøvet i telefonstørrelse uden pult.
- [ ] Telefon: GO/Stop og live-redigering afprøvet mod en åben pult (kræver to enheder).
- [x] Showoversigt og pult: verificeret sky-status, filtre, tydelig Gem til sky/Opdatér i skyen og fejlbeskeder; nyere sky-kopier overskrives ikke, heller ikke når automatisk sky-backup er slået til. Begge knapper, sky-filter og genåbning er afprøvet med en isoleret testkonto; 228 automatiske tests består.

- [ ] Projektion: fuldskærmsflade med hjørner, masker, bløde overlapningskanter, kildeudsnit og RGB-DMX; automatiske tests og browserkontrol.
- [ ] Projektion: fysisk kontrol med to projektorer og RGB-LED/Art-Net (kræver Windows-build og ejerens udstyr).

- [x] v0.1.7: Faste cue-numre, bevidst rækkefølge og op/ned-indstilling; 238 automatiske tests består.
- [x] v0.1.7: Rust-låsefil regenereret, og Windows-versionen er 0.1.7 i alle tre versionsfiler.
- [x] v0.1.7: Browserkontrol af ældre show, flytning, Bevidst, enkeltrettelse, samlet omnummerering, annullering og op/ned-indstilling inklusive tastaturgenvej.
- [x] v0.1.7: Windows-udgivelse bygget og lagt på GitHub.
- [x] v0.1.8: Version sat til 0.1.8 i alle tre versionsfiler; 260 automatiske tests består.
- [x] v0.1.8: Windows-udgivelse bygget og lagt på GitHub.
- [x] v0.1.9: Version sat til 0.1.9 i alle tre versionsfiler (svævende notifikationer og én samlet showfil).
- [ ] v0.1.9: Tag v0.1.9 eller ny Windows-kørsel fra main på GitHub, og installationstest (kræver GitHub og Windows-PC).

- [x] Pult: svævende notifikationer nederst til højre; status lukker efter 4 sekunder, fejl forbliver til kryds/løsning. Simuleret MIDI-afbrydelse, genforbindelse, genopstået fejl og uændret GO-placering afprøvet i browseren; 274 tests består. Fysisk MIDI ikke afprøvet.

- [x] Én samlet showfil (.stagecue) med cues, lys, lyd, video og billeder; Gem show, Gem som… og Åbn show bruger kun den. Projektmappe og backup-eksport fjernet fra menuen; ældre .json-filer og backups kan stadig åbnes. Afprøvet i browserdemoen (gem, gem igen, åbn på tom computer, ældre fil); ikke afprøvet i Windows-appen eller med filer over 4 GB.

- [x] Søgning: tre emnesider (QLab til Windows, showstyring til teater, backing track-afspiller) på alle syv sprog med egne adresser, sprogkoblinger, programoplysninger til Google og opdateret sitemap.
- [ ] Søgning: omtaler og links udefra (AlternativeTo, fora, Open Fixture Library/QLC+-fællesskaber) – kræver ejeren.

- [x] Nyt grønt logo som browser-, Google- og telefonikon; links, billedstørrelser og Google-oplysninger afprøvet i browseren.
- [ ] Nyt grønt Windows-ikon: app-icon.png er opdateret; ikongenerering og installation afprøves i næste Windows-udgivelse.

- [x] "Sang" → "Scene" i hele pulten (engelsk "Scene"); showfilens format uændret. Set i browserdemoen.
- [x] Kun engelsk: hjemmeside og pult uden andre sprog og uden sprogvælger; adresser /pricing, /privacy, /terms; kun 3 engelske søgesider; valutavalg USD/EUR/DKK på prissiden. Indloggede sider er ikke set i browseren.
- [x] Klar til test i teatre: roligere skillelinjer, Simple som startvisning, blyant og "Rename show…", nye lyd-/MIDI-udgange uden udstyr (guide, Simple og Advanced; annulleret guide gemmer intet), forventet udstyrsnavn i patch-matricen, håndindtastet MIDI i MIDI-controller-vinduet, linje om showfil/denne computer i hver indstillingsfane, fri supportformular. Afprøvet i browserdemoen; 288 tests består. Automatisk valg af udstyr, når det tilsluttes, er kun dækket af tests – ikke af fysisk udstyr.
- [x] Kontosiden følger valutavalget (USD/EUR/DKK) og admin-panelet er på engelsk; set i browseren som indlogget.
- [ ] Bekræft at beløbet ved kassen står i samme valuta som den viste pris (købet sender ikke valutavalget med).
- [x] Scenemonitor-oversigt med fliser, fuld visning og noteredigering; afprøvet i browserdemoen.
- [x] "Only show patch" (afprøvet i et lyd-cue) og automatisk hentning af lydkortnavne (ikke afprøvet med fysisk udstyr).
- [ ] Egne skærmlayouts gemt i showfilen, som tilpasser sig skærmstørrelsen (foreslået, afventer ejerens ja).
- [x] Højreklik-menuen med "Undersøg" er fjernet i Windows-appen; afprøvet i test.
- [x] v0.1.10: Version sat til 0.1.10 i alle tre versionsfiler.
- [x] v0.1.11: Version sat til 0.1.11 i alle tre versionsfiler.
- [ ] v0.1.10: Tag v0.1.10 eller ny Windows-kørsel fra main på GitHub, og installationstest (kræver GitHub og Windows-PC).

- [x] Pult: talfelter kan tømmes under indtastning, menulinjer uden dobbelte streger, én visning med frie vinduer og trinvis cue-guide. Opret/rediger med guide, tomt talfelt, nyt tal og Windows-menuen afprøvet i browserdemoen; Windows-appen kræver ny udgivelse.

- [x] Hjemmesiden er cookie-fri: Meta-pixel, Google-måling og cookie-banner er fjernet; privatlivspolitikken er opdateret.

## Concert: LFO and monitors
- [x] Monitor live position follows actual cue starts through auto-follow and pre/post waits, without adding backup transport events.
- [x] CC LFO controls and existing stopping paths implemented; live start and indefinite-duration behaviour explained in the editor.
- [x] Monitor cue role editor, visibility choices and shared screen rendering implemented.
- [x] Monitor Manager, internet/local links and local viewer rendering implemented; connection cleanup and QR freshness corrected.
- [x] Owner-requested regression: 327 tests pass, including internet viewer and LFO end values at duration/Stop/Stop all/Panic. Browser checks pass for menus, all 13 buttons, non-overlapping start layout, Inspector tabs, undo/redo/duplicate, row details, Monitor Manager and role preview. Local viewer checked with simulated WebSocket, including chords/tabs, blank, lost signal and phone display. Physical connections and online QR/reconnect are not verified end-to-end.
- [ ] Verify real Windows MIDI and local Wi-Fi on owner's equipment (requires Windows release and equipment).

## 0.2.0: Editing, then console overview
- [x] 31: Undo/Redo show edits (Ctrl+Z / Ctrl+Y), bounded per-open-show history and editable shortcuts.
- [x] 32: Duplicate selected cue (Ctrl+D), independent cue/message IDs and shared media references.
- [x] Console overview: menus and quick buttons chosen by the owner; implement the agreed menu grouping, remove duplicate entries and add + Click alongside all existing cue buttons.
- [x] Console overview: start layout sized to the screen without overlap, Inspector with General first and the chosen tab kept between cues, and per-type cue-row details under View (per device). Not tried in the browser; no tests written, at the owner's request.
- [ ] Help additions: manual update check, approved What's new content and versioned About (separate functionality, not part of this menu pass).

## v0.1.12
- [x] Version 0.1.12 set in Tauri config, Cargo manifest and regenerated Cargo lock; existing GitHub Actions workflow creates the signed Windows installer and update manifest.
- [ ] Build and install the Windows release (requires GitHub Actions and owner's Windows PC).

## Cue progress and wait countdowns
- [x] 14: Live progress, paused/indefinite status and fade progress implemented on cue rows; build checked, no browser check.
- [x] 25: Live pre/post waits on cue rows and in Active cues; queued follow cancelled on stop, panic and new GO. Eight focused logic tests pass; no full suite or browser check.
- [x] Remove timeline view (12) from the wish list without renumbering other items.

## Console lock, Inspector and health
- [x] 13: Session code entered twice; locking stops cues, blocks local/remote/timecode GO and editing, matching-code unlock. Focused code/engine checks pass; no browser check.
- [x] 16: General/type, Timing and Advanced tabs; preserve selected tab and operator notes. Build checked; no browser check.
- [x] 18: Fixed health footer with live audio state, detected MIDI, successful DMX fps and available battery status; unknown remains unknown, errors stay in notifications. Focused DMX checks pass; no hardware/browser check.
- [x] English visible media file picker independent of browser language (audio including group/wizard, video and image); system file dialog still follows the computer language. Build checked; no browser check.

- [x] Jævn tilpasning af show-pc-vinduer og monitors; små/store/separate vinduer og lokal monitor afprøvet, 342 tests består.
- [x] Version 0.1.13 i appopsætning og Cargo-lockfil.
- [x] Udgivelse af hjemmesiden bestilt; platformen færdiggør deploy.

## v0.1.14
- [x] Console popup windows require an explicit close/cancel action; background clicks and Escape no longer dismiss Settings, Find & Replace, Click, Pro, cue guide, scene creation or command search. Ordinary dropdown menus remain unchanged.
- [x] Version bumped to 0.1.14 in the desktop configuration and Cargo manifest.
- [ ] Build/install the Windows release (requires GitHub Actions and owner’s Windows PC).
