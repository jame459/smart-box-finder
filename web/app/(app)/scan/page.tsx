import type { Metadata } from "next";
import { TEXT } from "@/lib/text";
import { ScanView } from "@/components/ScanView";

export const metadata: Metadata = { title: TEXT.nav.scan };

// ໜ້າສະແກນ (/scan)
export default function ScanPage() {
  return <ScanView />;
}
