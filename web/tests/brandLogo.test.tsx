import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BrandLogo } from "@/components/BrandLogo";

describe("R3: โลโก้ SCOT ตามธีม", () => {
  it("ມີໄຟລ໌ light/dark (webp + png) ໃນ public/brand", () => {
    for (const t of ["light", "dark"])
      for (const ext of ["webp", "png"]) expect(existsSync(path.join(process.cwd(), "public", "brand", `scot-logo-${t}.${ext}`))).toBe(true);
  });
  it("render 2 ຮູບ: ຊື່ SCOT ຢູ່ role=img ຂອງຕົວຫໍ່ ອັນດຽວ, ຮູບຂ້າງໃນ alt=\"\" aria-hidden, ມີ width/height", () => {
    const html = renderToStaticMarkup(<BrandLogo width={150} />);
    expect(html.match(/aria-label="SCOT"/g)).toHaveLength(1);
    expect(html.match(/alt="SCOT"/g)).toBeNull();
    expect(html.match(/<img /g)).toHaveLength(2);
    expect(html.match(/alt=""/g)).toHaveLength(2);
    expect(html).toContain("sb-logo-light");
    expect(html).toContain("sb-logo-dark");
    expect(html).toContain('width="150"');
    expect(html).toContain('height="86"');
    expect(html).toContain('decoding="async"');
  });
  it("CSS: ມືດ (ຄ່າເລີ່ມຕົ້ນ) ເຊື່ອງ -light; ທີມສະຫວ່າງ ສະຫຼັບ", () => {
    const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
    expect(css).toMatch(/\.sb-logo-light\s*\{\s*display:\s*none/);
    expect(css).toMatch(/\[data-theme="light"\] \.sb-logo-dark\s*\{\s*display:\s*none/);
  });
});
