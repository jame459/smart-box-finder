"use client";

import { useState, type ReactNode } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ChatGallery } from "./ChatGallery";
import { Mascot } from "@/components/Mascot";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TextField } from "@/components/ui/TextField";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { MascotEye } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import { SLOT_STATUSES } from "@/lib/types";

const T = TEXT.devUi;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[22px] leading-[1.4] font-bold">{title}</h2>
      {children}
    </section>
  );
}

// ສີຕາທັງໝົດ: ທຸກສະຖານະ + happy + neutral
const EYES: MascotEye[] = [...SLOT_STATUSES, "happy", "neutral"];

function eyeLabel(eye: MascotEye): string {
  if (eye === "happy" || eye === "neutral") return TEXT.mascotMood[eye];
  return TEXT.status[eye];
}

export function DevUiClient() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <main className="flex flex-col gap-8 p-4 pb-12">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] leading-[1.4] font-bold">{T.title}</h1>
        <ThemeToggle />
      </div>
      <p className="text-muted-fg">{T.note}</p>

      <Section title={T.buttons}>
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">{T.primary}</Button>
          <Button variant="secondary">{T.secondary}</Button>
          <Button variant="destructive">{T.destructive}</Button>
          <Button
            loading={busy}
            onClick={() => {
              setBusy(true);
              setTimeout(() => setBusy(false), 2000);
            }}
          >
            {busy ? TEXT.common.saving : T.loadingButton}
          </Button>
          <Button disabled>{T.disabled}</Button>
        </div>
      </Section>

      <Section title={T.badges}>
        <div className="flex flex-wrap gap-3">
          {SLOT_STATUSES.map((s) => (
            <StatusBadge key={s} status={s} label={TEXT.status[s]} />
          ))}
        </div>
      </Section>

      <Section title={T.fields}>
        <TextField label={T.fieldLabel} hint={T.fieldHint} defaultValue="BOX-01" />
        <TextField
          label={T.fieldLabel}
          hint={T.fieldHint}
          error={T.fieldError}
          defaultValue="BOX 01"
        />
      </Section>

      <Section title={T.banners}>
        <Banner tone="warn" action={<Button variant="secondary">{TEXT.common.retry}</Button>}>
          {T.bannerStale}
        </Banner>
        <Banner tone="offline">{T.bannerOffline}</Banner>
        <Banner tone="info">{T.bannerInfo}</Banner>
        <Banner tone="ok">{T.bannerOk}</Banner>
      </Section>

      <Section title={T.skeleton}>
        <Skeleton className="h-24 w-full" />
      </Section>

      <Section title={T.mascot}>
        <div className="grid grid-cols-2 gap-3">
          {EYES.map((eye) => (
            <div
              key={eye}
              className="flex items-center gap-3 rounded-card border-2 border-border bg-card p-3"
            >
              <Mascot eye={eye} size="sm" />
              {eye === "happy" || eye === "neutral" ? (
                <span className="text-base font-semibold">{eyeLabel(eye)}</span>
              ) : (
                <StatusBadge status={eye} label={eyeLabel(eye)} />
              )}
            </div>
          ))}
        </div>
        <h3 className="text-base leading-[1.4] font-semibold">{T.mascotSizes}</h3>
        <div className="flex items-end gap-4">
          {(
            [
              ["sm", T.sizeSm],
              ["md", T.sizeMd],
              ["lg", T.sizeLg],
            ] as const
          ).map(([size, label]) => (
            <div key={size} className="flex flex-col items-center gap-2">
              <Mascot eye="happy" size={size} />
              <span className="text-sm font-semibold">{label}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title={T.sheet}>
        <div>
          <Button onClick={() => setSheetOpen(true)}>{T.openSheet}</Button>
        </div>
        <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={T.sheetTitle}>
          <p>{T.sheetBody}</p>
        </Sheet>
      </Section>

      <Section title={T.empty}>
        <EmptyState
          eye="neutral"
          title={T.emptyTitle}
          description={T.emptyDesc}
          action={<Button>{T.emptyAction}</Button>}
        />
      </Section>

      <Section title="Chat (C5)">
        <ChatGallery />
      </Section>
    </main>
  );
}
