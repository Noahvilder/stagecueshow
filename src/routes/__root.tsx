import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTrSite } from "@/lib/show/appI18n";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { UpdateBanner } from "@/components/UpdateBanner";
import { installDesktopGuards, isDesktop } from "../lib/desktop";
import { startAds } from "../lib/site/ads";

function NotFoundComponent() {
  const tr = useTrSite();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="text-7xl font-bold text-foreground" aria-hidden="true">404</div>
        <h1 className="mt-4 text-xl font-semibold text-foreground">{tr("Page not found")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {tr("The page you're looking for doesn't exist or has been moved.")}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {tr("Go home")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const tr = useTrSite();
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {tr("This page didn't load")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {tr("Something went wrong on our end. You can try refreshing or head back home.")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {tr("Try again")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {tr("Go home")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "StageCueShow – Show control software for Windows" },
      { name: "description", content: "Cue-based show control for Windows with MIDI, multi-output audio routing and wireless stage monitors." },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "StageCueShow – Show control software for Windows" },
      { property: "og:description", content: "Cue-based show control for Windows with MIDI, multi-output audio routing and wireless stage monitors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
      { property: "og:site_name", content: "StageCueShow" },
      { name: "google-site-verification", content: "YdHxCDGtRx9F365du3e9_tMx9UGT_-c58SambqUN220" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "StageCueShow",
          url: "https://stagecueshow.com",
          logo: "https://stagecueshow.com/icon-512.png",
        }),
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700;900&family=JetBrains+Mono:wght@400;700&display=swap" },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "48x48" },
      { rel: "icon", href: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // Landing pages carry their language in the address; every other page is served in English.
  const lang = useRouterState({
    select: (s) => {
      for (const m of s.matches) {
        const d = (m as { loaderData?: unknown }).loaderData;
        if (d && typeof d === "object" && "lang" in d && typeof d.lang === "string") return d.lang === "no" ? "nb" : d.lang;
      }
      return "en";
    },
  });
  return (
    <html lang={lang}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => { startAds(); }, []);
  useEffect(() => {
    if (!isDesktop()) return;
    document.documentElement.dataset["desktop"] = "1";
    return installDesktopGuards((to) => void router.navigate({ to, replace: true }));
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <UpdateBanner />
    </QueryClientProvider>
  );
}
