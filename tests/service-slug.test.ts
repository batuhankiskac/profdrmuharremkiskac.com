import { describe, expect, it } from "vitest";
import { assignSlugs } from "@/lib/slug";

describe("hizmet slug'ları", () => {
  it("büyük harfli Türkçe başlıklardan okunur adres üretir", () => {
    const slugs = assignSlugs([
      { id: "OFX7H6zumKp13ITVhEZ1", title: "OZON TEDAVİSİ (OZONTERAPİ)", createdAt: "2025-01-01" },
      { id: "rpObWbwxTGJwIvUJxklj", title: "SİBO TEDAVİSİ", createdAt: "2025-01-02" },
      { id: "x", title: "SİBO TEDAVİSİ", createdAt: "2025-02-01" },
    ]);
    expect(slugs.get("OFX7H6zumKp13ITVhEZ1")).toBe("ozon-tedavisi-ozonterapi");
    expect(slugs.get("rpObWbwxTGJwIvUJxklj")).toBe("sibo-tedavisi");
    expect(slugs.get("x")).toBe("sibo-tedavisi-2");
  });

  it("kayıtlı slug başlıktan önce gelir", () => {
    const slugs = assignSlugs([
      { id: "a", title: "YENİ BAŞLIK", slug: "eski-adres", createdAt: null },
    ]);
    expect(slugs.get("a")).toBe("eski-adres");
  });
});
