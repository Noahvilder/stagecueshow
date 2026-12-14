import { createServerFn } from "@tanstack/react-start";
import { fetchLatestRelease } from "./release.server";

export const getLatestRelease = createServerFn({ method: "GET" }).handler(() => fetchLatestRelease());
