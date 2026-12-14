"use client";

import { Save, ScanLine } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Mascot } from "@/components/Mascot";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { TextField } from "@/components/ui/TextField";
import { boxIdErrorText, NAME_MAX_LENGTH } from "@/lib/api/boxes";
import { normalizeBoxId } from "@/lib/boxId";
import { useOnline } from "@/lib/hooks/useOnline";
import { TEXT } from "@/lib/text";
import type { Box } from "@/lib/types";

type Errors = { code?: string; name?: string; form?: string };

const REQUEST_TIMEOUT_MS = 10_000;

// ຊື່ຕ້ອງມີຕົວອັກສອນທີ່ເຫັນໄດ້ (ກົດດຽວກັບ server — server ຍັງກວດຊ້ຳສະເໝີ)
function validateName(name: string): string | undefined {
  const trimmed = name.trim();
  if (trimmed.length === 0) return TEXT.api.nameEmpty;
  if (!/[^\s\p{Cf}\p{Cc}]/u.test(trimmed)) return TEXT.api.nameInvisible;
  if ([...trimmed].length > NAME_MAX_LENGTH) return TEXT.api.nameTooLong;
  return undefined;
}

function validateCode(code: string): string | undefined {
  const checked = normalizeBoxId(code);
  return checked.ok ? undefined : boxIdErrorText(checked.reason);
}

// ຟອມລົງທະບຽນກ່ອງ: ກວດທັນທີ, ກົດບັນທຶກຊ້ຳບໍ່ໄດ້, ຜິດພາດບໍ່ລ້າງຂໍ້ມູນທີ່ພິມ
// (ຈຳນວນ/ຂະໜາດ ລໍຄຳຕອບ Q4 — ຍັງບໍ່ມີ field)
export function BoxForm({ initialCode, initialName = "" }: { initialCode: string; initialName?: string }) {
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState(initialName);
  const [errors, setErrors] = useState<Errors>({});
  // ຖ້າຜູ້ໃຊ້ເປີດໜ້າດ້ວຍ ?code= ທີ່ຜິດ ໃຫ້ບອກທັນທີ
  const [touched, setTouched] = useState<{ code: boolean; name: boolean }>({
    code: initialCode.length > 0,
    name: false,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Box | null>(null);
  const [duplicate, setDuplicate] = useState<Box | null>(null);
  const savingRef = useRef(false);
  const online = useOnline();
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // ເຄີຍກົດບັນທຶກແລ້ວບໍ — ຊ່ອງລະຫັດທີ່ຍັງວ່າງຈຶ່ງຈະສະແດງ "ກະລຸນາໃສ່ລະຫັດກ່ອງ" (ກ່ອນກົດບໍ່ຂຶ້ນເຕືອນຕອນຍັງບໍ່ໄດ້ພິມ)
  const [submitAttempted, setSubmitAttempted] = useState(false);
  // ເພີ່ມຄ່ານີ້ເພື່ອສັ່ງໃຫ້ຍ້າຍ focus ໄປຊ່ອງຜິດຊ່ອງທຳອິດ (ຫຼັງ error ຖືກ render ແລ້ວ)
  const [focusNonce, setFocusNonce] = useState(0);

  function focusFirstInvalid() {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  useEffect(() => {
    if (focusNonce > 0) focusFirstInvalid();
  }, [focusNonce]);

  // ເຂົ້າໜ້າດ້ວຍ ?code= : ລະຫັດຖືກ → focus ຊ່ອງຊື່ (ສິ່ງຕໍ່ໄປທີ່ຕ້ອງພິມ); ລະຫັດຜິດ → focus ຊ່ອງລະຫັດ
  useEffect(() => {
    if (!initialCode) return;
    if (validateCode(initialCode)) focusFirstInvalid();
    else nameRef.current?.focus();
  }, [initialCode]);

  // ຂໍ້ຄວາມຜິດພາດທີ່ສະແດງ: ຜິດຈາກ server ຫຼື ຜິດຈາກການກວດທັນທີ (ຫຼັງແຕະຊ່ອງນັ້ນແລ້ວ ຫຼື ຫຼັງກົດບັນທຶກ)
  const codeError =
    errors.code ??
    (code.length > 0
      ? touched.code
        ? validateCode(code)
        : undefined
      : submitAttempted
        ? validateCode(code)
        : undefined);
  const nameError = errors.name ?? (touched.name ? validateName(name) : undefined);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (savingRef.current) return; // ກັນກົດຊ້ຳ
    if (!online) return; // ອອບລາຍ: ປຸ່ມຖືກປິດຢູ່ແລ້ວ (ກັນກົດ Enter ໃນຊ່ອງ)
    const clientErrors: Errors = { code: validateCode(code), name: validateName(name) };
    if (clientErrors.code || clientErrors.name) {
      setSubmitAttempted(true);
      setTouched({ code: true, name: true });
      setErrors({});
      setFocusNonce((n) => n + 1); // ຍ້າຍ focus ໄປຊ່ອງທຳອິດທີ່ຜິດ
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setErrors({});
    setDuplicate(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch("/api/boxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim(), name: name.trim() }),
        signal: controller.signal,
      });
      const body = (await res.json().catch(() => ({}))) as {
        box?: Box;
        error?: string;
        field?: string;
      };
      if (res.status === 201 && body.box) {
        setSaved(body.box);
      } else if (res.status === 409 && body.box) {
        setDuplicate(body.box);
        setErrors({ code: TEXT.register.duplicateTitle });
        setFocusNonce((n) => n + 1);
      } else if (res.status === 400 && (body.field === "code" || body.field === "name")) {
        setErrors({ [body.field]: body.error ?? TEXT.api.serverError });
        setFocusNonce((n) => n + 1);
      } else {
        setErrors({ form: body.error ?? TEXT.api.serverError });
      }
    } catch (err) {
      const timeout = err instanceof DOMException && err.name === "AbortError";
      setErrors({ form: timeout ? TEXT.register.timeoutError : TEXT.register.networkError });
    } finally {
      clearTimeout(timer);
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <main className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 p-4">
        <div className="my-auto flex flex-col items-center gap-3 text-center">
          <Mascot eye="happy" size="lg" />
          <h2 className="text-[22px] leading-[1.4] font-bold">{TEXT.register.saved}</h2>
          <div
            role="status"
            className="w-full rounded-card border-2 border-border bg-card p-4 text-left"
          >
            <p className="sb-code text-muted-fg">{saved.code}</p>
            <p className="wrap-break-word">{saved.name}</p>
          </div>
          {/* ຂໍ້ມູນທົ່ວໄປ ບໍ່ແມ່ນຄຳເຕືອນ → ໂທນ info */}
          <Banner tone="info">{TEXT.register.boardNote}</Banner>
          <LinkButton
            href={`/boxes/${encodeURIComponent(saved.code)}`}
            variant="secondary"
            className="w-full"
          >
            {TEXT.register.viewBox}
          </LinkButton>
        </div>
        <LinkButton href="/scan" className="w-full">
          <ScanLine aria-hidden="true" className="size-5" />
          {TEXT.register.scanNext}
        </LinkButton>
      </main>
    );
  }

  return (
    <main className="p-4">
      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        aria-busy={saving || undefined}
        className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4"
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <TextField
              label={TEXT.register.codeLabel}
              hint={TEXT.register.codeHint}
              error={codeError}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setErrors((s) => ({ ...s, code: undefined, form: undefined }));
                setDuplicate(null);
              }}
              onBlur={() => setTouched((t) => ({ ...t, code: true }))}
              className="sb-code w-full"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </div>
          {/* ປຸ່ມໄປສະແກນ (ຢູ່ແຖວດຽວກັບຊ່ອງ; ເຫັນໄດ້ສະເໝີ ບໍ່ຂຶ້ນກັບຂໍ້ຄວາມ hint) */}
          <Link
            href="/scan"
            aria-label={TEXT.register.scanCode}
            className="sb-press mt-8 inline-flex size-12 shrink-0 items-center justify-center rounded-button border-2 border-border bg-card text-fg"
          >
            <ScanLine aria-hidden="true" className="size-6" />
          </Link>
        </div>

        {duplicate ? (
          <Banner
            tone="warn"
            urgent
            action={
              <LinkButton
                href={`/boxes/${encodeURIComponent(duplicate.code)}`}
                variant="secondary"
              >
                {TEXT.register.duplicateLink}
              </LinkButton>
            }
          >
            {/* ຫົວຂໍ້ "ລະຫັດນີ້ລົງທະບຽນແລ້ວ" ຢູ່ໃຕ້ຊ່ອງແລ້ວ — banner ບອກສະເພາະກ່ອງເດີມ ບໍ່ໃຫ້ຊ້ຳ */}
            {TEXT.register.duplicateExisting}: {duplicate.name} ({duplicate.code})
          </Banner>
        ) : null}

        <TextField
          label={TEXT.register.nameLabel}
          hint={TEXT.register.nameHint}
          error={nameError}
          ref={nameRef}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setErrors((s) => ({ ...s, name: undefined, form: undefined }));
          }}
          onBlur={() => setTouched((t) => ({ ...t, name: true }))}
          autoComplete="off"
          required
        />

        {errors.form ? <Banner tone="warn" urgent>{errors.form}</Banner> : null}

        {/* ອອບລາຍ: ປິດປຸ່ມບັນທຶກ + ບອກເຫດຜົນ (ຂໍ້ມູນທີ່ພິມບໍ່ຫາຍ) */}
        {!online ? (
          <div id="save-offline-reason">
            <Banner tone="offline">{TEXT.offline.saveDisabled}</Banner>
          </div>
        ) : null}

        {/* ປຸ່ມບັນທຶກຢູ່ເຄິ່ງລຸ່ມຂອງຈໍ */}
        <Button
          type="submit"
          loading={saving}
          disabled={!online}
          aria-describedby={!online ? "save-offline-reason" : undefined}
          className="mt-auto w-full"
        >
          {saving ? (
            TEXT.common.saving
          ) : (
            <>
              <Save aria-hidden="true" className="size-5" />
              {TEXT.register.save}
            </>
          )}
        </Button>
      </form>
    </main>
  );
}
