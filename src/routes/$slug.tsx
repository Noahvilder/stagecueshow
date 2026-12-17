import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { LandingPage } from "@/components/site/LandingPage";
import { SiteShell } from "@/components/site/SiteShell";
import { useTrSite } from "@/lib/show/appI18n";
import { findLanding, landingHead } from "@/lib/site/landing";

// Search landing pages: each topic has one English address (src/lib/site/landing.ts).
export const Route = createFileRoute("/$slug")({
  loader: ({ params }) => {
    const hit = findLanding(params.slug);
    if (!hit) throw notFound();
    return hit;
  },
  head: ({ loaderData }) =>
    loaderData
      ? landingHead(loaderData.topic)
      : { meta: [{ title: "StageCueShow" }, { name: "robots", content: "noindex" }] },
  component: Page,
  notFoundComponent: Missing,
  errorComponent: Failed,
});

function Page() {
  const { topic } = Route.useLoaderData();
  return <SiteShell><LandingPage topic={topic} /></SiteShell>;
}

function Missing() {
  const tr = useTrSite();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="text-7xl font-bold text-foreground" aria-hidden="true">404</div>
        <h1 className="mt-4 text-xl font-semibold text-foreground">{tr("Page not found")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{tr("The page you're looking for doesn't exist or has been moved.")}</p>
        <Link to="/" className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">{tr("Go home")}</Link>
      </div>
    </div>
  );
}

function Failed({ reset }: ErrorComponentProps) {
  const tr = useTrSite();
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-foreground">{tr("This page didn't load")}</h1>
        <button onClick={() => { void router.invalidate(); reset(); }} className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">{tr("Try again")}</button>
      </div>
    </div>
  );
}
