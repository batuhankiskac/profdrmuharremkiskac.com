// BH-42: the anonymous counter endpoint.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const record = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/contact-stats-server", () => ({ recordContactEvent: record }));

import { POST } from "@/app/api/olcum/route";

const post = (body: string, headers: Record<string, string> = {}) =>
  new NextRequest("https://profdrmuharremkiskac.com/api/olcum", {
    method: "POST",
    body,
    headers: { origin: "https://profdrmuharremkiskac.com", ...headers },
  });
const valid = JSON.stringify({ event: "phone", source: "ads", campaign: "123", path: "/iletisim?x=1" });

beforeEach(() => vi.clearAllMocks());

describe("/api/olcum", () => {
  it("records a valid same-origin event without the query string", async () => {
    expect((await POST(post(valid))).status).toBe(204);
    expect(record).toHaveBeenCalledWith({ event: "phone", source: "ads", campaign: "123", path: "/iletisim" });
  });

  it("records a page view and keeps the entry page of a click", async () => {
    await POST(post(JSON.stringify({ event: "view", source: "direct", path: "/makaleler/a?x=1" })));
    expect(record).toHaveBeenLastCalledWith({ event: "view", source: "direct", path: "/makaleler/a" });
    await POST(
      post(JSON.stringify({ event: "phone", source: "organic", path: "/iletisim", entry: "/makaleler/a" })),
    );
    expect(record).toHaveBeenLastCalledWith({
      event: "phone",
      source: "organic",
      path: "/iletisim",
      entry: "/makaleler/a",
    });
  });

  it("still accepts the old payload of pages that were open during the deploy", async () => {
    await POST(post(JSON.stringify({ event: "landing", source: "organic", path: "/" })));
    expect(record).toHaveBeenCalledWith({ event: "landing", source: "organic", path: "/" });
  });

  it("ignores other origins, bots and malformed bodies", async () => {
    await POST(post(valid, { origin: "https://example.com" }));
    await POST(post(valid, { "user-agent": "Googlebot/2.1" }));
    await POST(post("{"));
    await POST(post(JSON.stringify({ event: "x", source: "ads", path: "/" })));
    expect(record).not.toHaveBeenCalled();
  });

  it("does not read a body that announces more than the limit", async () => {
    const request = post(valid, { "content-length": "5000000" });
    const text = vi.spyOn(request, "text");
    expect((await POST(request)).status).toBe(204);
    expect(text).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });
});
