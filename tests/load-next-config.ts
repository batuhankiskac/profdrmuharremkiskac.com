import type { NextConfig } from "next";

// Hostinger replaces next.config during its build, and `next build` type-checks
// the tests. A direct import of its default export then fails the deployment, so
// the path is typed as a plain string to keep TypeScript from resolving it.
const CONFIG_PATH: string = "../next.config";

export async function loadNextConfig(): Promise<NextConfig> {
  return (await import(/* @vite-ignore */ CONFIG_PATH)).default;
}
