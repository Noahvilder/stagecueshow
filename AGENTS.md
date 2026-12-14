<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Shows are stored per user in the `shows` table (JSON in `data`); audio blobs stay in the PC's IndexedDB and reach phones over the PeerJS channel — keeps large files off the cloud.
- Hub storage badges use verified cloud reads, retaining unknown status on failure; explicit saves (`pushShow`, hub and console) never replace a newer cloud copy or enable auto-sync, so status cannot imply an unverified backup.
- The PC host writes its current remote code to `shows.remote_code` so mobile mode can auto-connect without typing the code.
- Monitor profiles and per-profile cue notes live in show JSON and travel in PeerJS state snapshots; viewer connections cannot send transport or other editing commands, only `setMonitorNote`.
- Desktop .exe uses Tauri v2 in `src-tauri/`, built on GitHub Actions (`.github/workflows/release.yml`) since the sandbox is Linux; v1 window loads the published site, so it needs internet until a static offline bundle exists.
- Windows app bundles an offline SPA build (STAGECUE_DESKTOP=1 → dist/client/index.html); inside it isOffline() skips login and stores shows in localStorage, so the .exe never needs internet.
- Windows auto-update uses tauri-plugin-updater via custom Rust commands (update_check/update_install) so no capabilities file is needed; release.yml signs with the TAURI_SIGNING_PRIVATE_KEY secret and publishes latest.json to GitHub Releases.
- DMX output lives in src/lib/show/dmx.ts as one shared DmxOut (up to 10 universes, 512 channels each, LTP fades, Art-Net/sACN via Tauri send_udp with broadcast) — one source of truth for cues and the monitor.
- The full-screen DMX workspace edits existing show cues (including group children) and uses the shared DmxOut; cue-value edits never transmit until tested, while manual live faders are explicit, preventing accidental output during programming.
- Console parameter dividers use scoped `.cue-inspector` / `.show-settings` styles and shared semantic theme tokens; exclude nested fields to avoid duplicate lines and keep website forms unaffected.
- Workspace modes are local presentation preferences over the same Show format; guided cue drafts are saved only on completion, and docked panels never replace the Pro window layout, preserving compatibility and cancellation.
- Public site pages set canonical + og:url through `meta(title, description, path)` in SiteShell (apex https://stagecueshow.com); never in `__root.tsx`, since route links are concatenated and would duplicate the canonical.
- The demo show (src/lib/show/demo.ts) synthesizes its sounds in code and stores them like user audio; never bundle audio files for it — keeps the offline build small and the demo identical in browser and desktop app.
- First-visit help in the console (welcome guide, shortcut overview) must never capture keys or block GO; it is dismissed once per device via localStorage.

- Authentication emails use the managed signed email handler and shared email-safe styles; keep all six actions and let /lovable/* bypass application guards so login delivery stays independent of user sessions.

- Browser demos use a public /demo route and isolated tab-local guest storage; never bypass account guards, query licenses, sync guest shows, or mount RemoteHost for guests, so trials cannot affect account data.
- Both DMX editors use captureDmx with full-scene and label preservation; output and preflight share activeDmxAddress and deactivation clears inactive levels/fades to prevent stale output.

- Visual cues share the local blob store and media-reference traversal with audio; retain historical archive paths and folder maps so backups remain compatible.
- Each console engine owns two manually opened visual-output windows (Engine.visuals, cue.screen picks one, absent = 1) and stop/pause/panic reach both; GO never opens popups, stop/panic cancels pending media loads, and media errors must not advance auto-follow.
- Ad tracking (Google + Meta) lives in src/lib/site/ads.ts behind `adsAllowed`: tags load only after stored consent, never in the Tauri app, and the consent banner sits in SiteShell only — keeps the console and GO free of overlays and third-party scripts.
- Group cues without `mode` stay parallel; "sequence"/"shuffle" playlists advance inside Engine.runPlaylist under a per-GO token, so stop, panic and a new GO can never leave an old run advancing.
- A backup PC replays the master's transport log (RemoteState.tx, fed only by Engine.onTx) with engine.shadow and dmx.hold on, so it plays along without doubling MIDI/OSC/DMX; automatic takeover stays opt-in because a lost link with both PCs alive would double the sound.
- The ASIO safety buffer lives in src-tauri/src/jitter.rs with std only, so it is unit-tested with plain rustc off Windows; its size is a per-PC localStorage setting, never show data.
- Cutting a sound cue (src/lib/show/slice.ts) is non-destructive: cut marks live on the cue and split it into cues sharing one file, the first keeping the original id so stop/fade targets survive.
- The phone show page (RemoteControl with showId) keeps MobileBuilder mounted as the main screen and follows the pult's remote code without remounting; its small GO/Stop pair is a per-device localStorage preference (src/lib/show/mobile.ts) — an open cue edit must survive the pult connecting, and layout choices are never show data.
- A backup PC keeps a local-network and an internet link to the master at once (HotStandby); the master counts as lost only when every link is silent, and it connects with PeerJS role "backup" (read-only like a viewer) so the master can show that it is being followed.
- Cue numbering is normalized by ensureNumbers before import, insertion and movement; existing numbers are preserved, so changing order cannot change cue identity.
- Preflight accepts descending numbers only for the exact numberOrderKey pair stored in show JSON; repairs are explicit and movement-button visibility is a per-device view preference.
- UI text is Danish source wrapped in `tr`/`tn`/`loc` (appI18n.ts) with rows for all six languages; appI18n.test.ts fails on a missing row.
