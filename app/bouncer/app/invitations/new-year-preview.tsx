import { Fireworks } from "../parties/new-years-eve-2026/fireworks";
import type { Party } from "@/lib/types";
import styles from "../parties/new-years-eve-2026/invitation.module.css";

export function NewYearPreview({ party }: { party: Party }) {
  return (
    <div className="absolute inset-0 flex flex-col justify-start gap-3 min-[420px]:gap-5 bg-white px-3 py-4 min-[420px]:px-5 min-[420px]:py-6 text-left text-black md:px-6">
      <h3
        className={`break-words text-[clamp(1rem,4.6vw,1.65rem)] leading-[1.2] font-normal tracking-[-0.035em] ${styles.systemTypography}`}
      >
        {party.name}
      </h3>
      <p className="text-xs">
        <time dateTime={party.time} className={styles.systemTypography}>
          {new Date(party.time).toLocaleDateString("en-US", {
            timeZone: "America/New_York",
            dateStyle: "long",
          })}
        </time>
      </p>
      <div className="mt-auto"><Fireworks /></div>
    </div>
  );
}
