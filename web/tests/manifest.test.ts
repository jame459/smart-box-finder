import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

describe("PWA manifest", () => {
  const m = manifest();

  it("ຊື່ລາວ + standalone + ສີພື້ນ #08110F + start_url", () => {
    expect(m.name).toMatch(/ຊອກກ່ອງ/u);
    expect(m.short_name).toBe("ຊອກກ່ອງ");
    expect(m.lang).toBe("lo");
    expect(m.display).toBe("standalone");
    expect(m.background_color).toBe("#08110F");
    expect(m.theme_color).toBe("#08110F");
    expect(m.start_url).toBe("/");
  });

  it("ມີໄອຄອນ PNG 192 + 512 + maskable ແລະ ໄຟລ໌ມີຢູ່ຈິງໃນ public/", () => {
    const icons = m.icons ?? [];
    const sizes = icons.map((i) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
    for (const icon of icons) {
      expect(icon.type).toBe("image/png");
      expect(existsSync(path.join(process.cwd(), "public", icon.src))).toBe(true);
    }
  });
});
