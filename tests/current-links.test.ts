import { describe, expect, it } from "vitest";
import { withCurrentLinks } from "@/lib/current-links";

const articles = [{ id: "GIgwCZey3sPANlnW0dVB", slug: "sibo-nefes-testi" }];
const services = [{ id: "POFuMnkkOMixF4GL3haM", slug: "tip-2-diyabet" }];
const run = (text: string) => withCurrentLinks(text, articles, services);

describe("withCurrentLinks", () => {
  it("replaces old id addresses, absolute or relative", () => {
    expect(run("[a](https://profdrmuharremkiskac.com/makaleler/GIgwCZey3sPANlnW0dVB)")).toBe(
      "[a](https://profdrmuharremkiskac.com/makaleler/sibo-nefes-testi)",
    );
    expect(run("[b](/hizmetler/POFuMnkkOMixF4GL3haM#test)")).toBe("[b](/hizmetler/tip-2-diyabet#test)");
  });

  it("keeps slugs, unknown ids, longer ids and other sites", () => {
    for (const text of [
      "[a](/makaleler/sibo-nefes-testi)",
      "[a](/makaleler/AAAAAAAAAAAAAAAAAAAA)",
      "[a](/makaleler/GIgwCZey3sPANlnW0dVBx)",
      "[a](/hizmetler/GIgwCZey3sPANlnW0dVB)",
    ]) expect(run(text)).toBe(text);
  });
});
