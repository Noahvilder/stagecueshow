/** Phone layout preferences; per device, never show data. */
const TRANSPORT = "stagecue.mobileTransport";

/** The small always-visible GO/Stop buttons in the phone editor are on unless switched off. */
export const mobileTransportOn = () => { try { return localStorage.getItem(TRANSPORT) !== "0"; } catch { return true; } };
export const setMobileTransport = (on: boolean) => { try { if (on) localStorage.removeItem(TRANSPORT); else localStorage.setItem(TRANSPORT, "0"); } catch { /* private mode */ } };

/** The phone view is picked automatically only on small screens outside the Windows app. */
export const autoHubMode = (windowsApp: boolean, smallScreen: boolean): "pc" | "mobile" => (!windowsApp && smallScreen ? "mobile" : "pc");
