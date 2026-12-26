import Link from "next/link";
import type { Party } from "@/lib/types";
import { ReceiptCanvas } from "@/lib/webgl/receipt-canvas";
import { CloudCanvas } from "@/lib/webgl/cloud-canvas";
import { LocalDateTime } from "@/app/components/local-date-time";
import { SimplePartyPreview } from "./simple-party-preview";
import { FallPartyPreview } from "./fall-party-preview";
import { NewYearPreview } from "./new-year-preview";
import { BirthdayPartyPreview } from "./birthday-party-preview";

interface PartyCardProps {
  party: Party;
}

export function PartyCard({ party }: PartyCardProps) {
  const hasReceiptPreview =
    party.slug === "housewarming-2024" || party.slug === "launch-party-2026";
  const hasCloudPreview = party.slug === "whats-the-move-2026";
  const hasSimplePreview = party.slug === "keep-it-simple-stupid-2026";
  const hasFallPreview = party.slug === "time-to-fall-2026";
  const hasBirthdayPreview = party.slug === "twenty-eighth-birthday";
  const hasNewYearPreview = party.slug === "new-years-eve-2026";
  const hasCustomPreview =
    hasSimplePreview || hasFallPreview || hasBirthdayPreview || hasNewYearPreview;

  return (
    <div className="group w-[min(240px,calc(50%_-_0.5rem))] md:w-[min(240px,calc(50%_-_0.75rem))] flex-shrink-0">
      <Link href={`/parties/${party.slug}`} className="block" prefetch={true}>
        <div className="relative w-full backdrop-blur-md rounded-lg p-4 md:p-6 border-2 border-black transition-all duration-300 group-hover:border-black cursor-pointer flex flex-col overflow-hidden aspect-[3/4]">
          {/* Canvas preview for receipt-style invites */}
          {hasReceiptPreview && (
            <div className="absolute inset-0 rounded-lg overflow-hidden z-0 backdrop-blur-sm">
              <ReceiptCanvas
                className="w-full h-full"
                pixelSize={8.0}
                scale={0.5}
              />
            </div>
          )}
          {hasCloudPreview && (
            <div className="absolute inset-0 rounded-lg overflow-hidden z-0">
              <CloudCanvas className="h-full w-full" compact />
            </div>
          )}
          {hasSimplePreview && <SimplePartyPreview party={party} />}
          {hasFallPreview && <FallPartyPreview party={party} />}
          {hasBirthdayPreview && <BirthdayPartyPreview party={party} />}
          {hasNewYearPreview && <NewYearPreview party={party} />}

          {/* Content */}
          <div
            className={`relative z-10 flex h-full flex-col justify-start ${
              hasCustomPreview ? "invisible" : ""
            }`}
            aria-hidden={hasCustomPreview}
          >
            <h3
              className={`text-xl font-semibold mb-4 transition-colors text-left line-clamp-3 ${
                hasSimplePreview
                  ? "text-black"
                  : "text-black/90 group-hover:text-black"
              }`}
            >
              {party.name}
            </h3>
            <p
              className={`text-sm text-left leading-relaxed ${
                hasSimplePreview ? "text-black" : "text-black/70"
              }`}
            >
              <LocalDateTime dateTime={party.time} mode="date" />
            </p>
          </div>
        </div>
      </Link>
    </div>
  );
}
