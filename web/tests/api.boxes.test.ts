import { describe, expect, it } from "vitest";
import { hasVisibleChar, isJsonContentType, parseCreateBody } from "@/lib/api/boxes";

function post(body: string, contentType: string | null = "application/json"): Request {
  const headers = new Headers();
  if (contentType) headers.set("content-type", contentType);
  return new Request("http://localhost/api/boxes", { method: "POST", headers, body });
}

async function status(req: Request): Promise<{ status: number; body: unknown }> {
  const r = await parseCreateBody(req);
  if (r.ok) return { status: 201, body: { code: r.code, name: r.name } };
  return { status: r.response.status, body: await r.response.json() };
}

describe("hasVisibleChar", () => {
  it("ຊື່ປົກກະຕິ (ລາວ / ອັງກິດ) → ມີຕົວທີ່ເຫັນ", () => {
    expect(hasVisibleChar("ກະດຸມດຳ")).toBe(true);
    expect(hasVisibleChar("Zipper 5mm")).toBe(true);
    expect(hasVisibleChar("ກະດຸມ​ດຳ")).toBe(true); // ZWSP ຄັ່ນຄຳໃນພາສາລາວ
  });
  it("zero-width / ຊ່ອງວ່າງ / ຕົວຄວບຄຸມລ້ວນ → ບໍ່ມີຕົວທີ່ເຫັນ", () => {
    for (const s of ["​", "​‌‍", "﻿", " ​ ", "­", "⁠", "\t\n"]) {
      expect(hasVisibleChar(s)).toBe(false);
    }
  });
});

describe("isJsonContentType", () => {
  it("ຍອມຮັບ application/json (ມີ charset / ຕົວພິມໃຫຍ່ / +json)", () => {
    for (const h of ["application/json", "application/json; charset=utf-8", "Application/JSON", "application/vnd.api+json"]) {
      expect(isJsonContentType(h)).toBe(true);
    }
  });
  it("ປະຕິເສດ text/plain, form, ບໍ່ມີ header", () => {
    for (const h of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x", "", null]) {
      expect(isJsonContentType(h)).toBe(false);
    }
  });
});

describe("parseCreateBody", () => {
  it("ຖືກຕ້ອງ → ok (ຊື່ຖືກ trim)", async () => {
    const r = await status(post(JSON.stringify({ code: "BOX-01", name: "  ກະດຸມດຳ " })));
    expect(r).toEqual({ status: 201, body: { code: "BOX-01", name: "ກະດຸມດຳ" } });
  });

  it("Content-Type ບໍ່ແມ່ນ JSON → 415 (ທັງ text/plain ແລະ ບໍ່ມີ header)", async () => {
    const body = JSON.stringify({ code: "BOX-01", name: "x" });
    expect((await status(post(body, "text/plain"))).status).toBe(415);
    expect((await status(post(body, "application/x-www-form-urlencoded"))).status).toBe(415);
    // Request ທີ່ body ເປັນ string ຕັ້ງ text/plain ໃຫ້ເອງ ຈຶ່ງຕ້ອງລຶບອອກ
    const noType = new Request("http://localhost/api/boxes", {
      method: "POST",
      body: new Blob([body]),
    });
    expect((await status(noType)).status).toBe(415);
  });

  it("ຊື່ເປັນ zero-width / ຊ່ອງວ່າງລ້ວນ → 400 field=name", async () => {
    for (const name of ["​", "​‌‍", "﻿﻿", " ​\t"]) {
      const r = await status(post(JSON.stringify({ code: "BOX-01", name })));
      expect(r.status).toBe(400);
      expect(r.body).toMatchObject({ field: "name" });
    }
  });

  it("ຊື່ວ່າງ / ບໍ່ແມ່ນ string / ຍາວເກີນ → 400 field=name", async () => {
    for (const name of ["", "   ", 5, null, "ກ".repeat(101)]) {
      const r = await status(post(JSON.stringify({ code: "BOX-01", name })));
      expect(r.status).toBe(400);
      expect(r.body).toMatchObject({ field: "name" });
    }
    expect((await status(post(JSON.stringify({ code: "BOX-01", name: "ກ".repeat(100) })))).status).toBe(201);
  });

  it("code ຜິດ → 400 field=code; body ບໍ່ແມ່ນ JSON → 400", async () => {
    expect((await status(post(JSON.stringify({ code: "ກ່ອງ1", name: "x" })))).body).toMatchObject({ field: "code" });
    expect((await status(post("ບໍ່ແມ່ນ json"))).status).toBe(400);
    expect((await status(post("[]"))).status).toBe(400);
    expect((await status(post("null"))).status).toBe(400);
  });
});
