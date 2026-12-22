// BH-40: the page for unmatched URLs is outside the (site) layout.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/yok" }));
vi.mock("@/components/AnalyticsConsent", () => ({ default: () => <i data-consent-panel="" /> }));

import RootNotFound from "@/app/not-found";
import { CONSENT_DEFAULT_SCRIPT } from "@/lib/consent";

it("renders the consent defaults and the consent panel", () => {
  const html = renderToStaticMarkup(<RootNotFound />);
  expect(html).toContain("Çerez tercihleri");
  expect(html).toContain(CONSENT_DEFAULT_SCRIPT);
  expect(html).toContain("data-consent-panel");
});
