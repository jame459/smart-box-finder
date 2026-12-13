"use client";

import { useEffect, useRef } from "react";
import { TEXT } from "@/lib/text";

export type ScannerError = "insecure" | "unsupported" | "denied" | "none" | "failed";

type ScannerProps = {
  facing: "environment" | "user";
  onDetect: (text: string) => void;
  onError: (error: ScannerError) => void;
  onReady: () => void;
};

// ແປງ error ຂອງ getUserMedia ເປັນປະເພດທີ່ເຮົາຮູ້ຈັກ
function classify(e: unknown): ScannerError {
  const name = e instanceof Error ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "none";
  return "failed";
}

// ກ້ອງສະແກນ: ໂຫຼດ @zxing/browser ແບບ dynamic ຕອນເປີດກ້ອງເທົ່ານັ້ນ (ບໍ່ຢູ່ໃນ bundle ຂອງໜ້າອື່ນ)
// component ນີ້ຖືກ mount ສະເພາະເມື່ອເປີດກ້ອງ; ຕອນ unmount ຈະປິດກ້ອງ (ປ່ອຍ track) ສະເໝີ
export function Scanner({ facing, onDetect, onError, onReady }: ScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // ເກັບ callback ລ່າສຸດ ໂດຍບໍ່ເຮັດໃຫ້ effect ເລີ່ມກ້ອງໃໝ່
  const cb = useRef({ onDetect, onError, onReady });
  useEffect(() => {
    cb.current = { onDetect, onError, onReady };
  });

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    const video = videoRef.current;

    async function start() {
      if (!window.isSecureContext) return cb.current.onError("insecure");
      if (!navigator.mediaDevices?.getUserMedia) return cb.current.onError("unsupported");
      if (!video) return;
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (cancelled) return;
        const reader = new BrowserMultiFormatReader();
        let done = false;
        const controls = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: facing } } },
          video,
          (result) => {
            // ອ່ານໄດ້ແລ້ວ ສົ່ງຄັ້ງດຽວ (ກັນອ່ານຊ້ຳຖີ່ໆ)
            if (!result || done || cancelled) return;
            done = true;
            cb.current.onDetect(result.getText());
          },
        );
        if (cancelled) {
          controls.stop();
          return;
        }
        stop = () => controls.stop();
        cb.current.onReady();
      } catch (e) {
        if (!cancelled) cb.current.onError(classify(e));
      }
    }
    void start();

    return () => {
      cancelled = true;
      stop?.();
      // ປ່ອຍ track ຂອງ video ໃຫ້ໝົດ (ໄຟກ້ອງດັບ)
      const stream = video?.srcObject;
      if (stream instanceof MediaStream) stream.getTracks().forEach((t) => t.stop());
      if (video) video.srcObject = null;
    };
  }, [facing]);

  return (
    <video
      ref={videoRef}
      muted
      playsInline
      aria-label={TEXT.scan.cameraLabel}
      className="size-full object-cover"
    />
  );
}
