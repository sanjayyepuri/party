import type { Party } from "@/lib/types";
import { LocalDateTime } from "@/app/components/local-date-time";
import styles from "../parties/twenty-eighth-birthday/invitation.module.css";

export function BirthdayPartyPreview({ party }: { party: Party }) {
  return (
    <div className="absolute inset-0 flex flex-col justify-start gap-5 bg-black px-5 py-6 text-left text-white md:px-6">
      <h3
        className={`break-words text-[clamp(1.2rem,4vw,1.65rem)] leading-[1.2] font-normal tracking-[-0.035em] ${styles.systemTypography}`}
      >
        {party.name}
      </h3>
      <p className="text-xs">
        <LocalDateTime
          dateTime={party.time}
          mode="date"
          className={styles.systemTypography}
        />
      </p>
    </div>
  );
}
