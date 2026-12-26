import type { ReactNode } from "react";
import type { Party } from "@/lib/types";
import { AddressLink } from "@/app/components/address-link";
import { Fireworks } from "./fireworks";
import styles from "./invitation.module.css";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

type Details = Pick<Party, "name" | "description" | "location" | "time">;

export function Invitation({ party, navigation, children }: {
  party: Details;
  navigation?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className={styles.invitation} aria-labelledby="new-year-title">
      <div className={styles.copy}>
        {navigation}
        <Fireworks />
        <h1 id="new-year-title">{party.name}</h1>
        <p className={styles.description}>{party.description}</p>

        <div className={styles.details}>
          <p>
            <time dateTime={party.time}>
              {dateFormat.format(new Date(party.time))}
            </time>
          </p>
          <p>
            {party.location === "To be announced" ? "Location to be announced" : (
              <AddressLink location={party.location} />
            )}
          </p>
        </div>

        <section className={styles.response} aria-labelledby="new-year-rsvp">
          <h2 id="new-year-rsvp">RSVP</h2>
          {children}
        </section>
      </div>
    </article>
  );
}

// Only use draft copy here. Never send real guest or venue data to this view.
export function InvitationPreview() {
  return (
    <Invitation party={{
      name: "New Year’s Eve",
      description: "Come count down the last ten seconds of 2026 with me.",
      location: "To be announced",
      time: "2027-01-01T02:00:00Z",
    }}>
      <p>RSVPs are closed in this preview.</p>
    </Invitation>
  );
}
