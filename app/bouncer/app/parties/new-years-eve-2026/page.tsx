import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AddressLink } from "@/app/components/address-link";
import { fetchPartyBySlug, fetchPartyRsvps } from "@/lib/api-client";
import { auth } from "@/lib/auth";
import type { RsvpWithUser } from "@/lib/types";
import { GuestList } from "../[slug]/guest-list";
import { RsvpForm } from "../[slug]/rsvp-form";
import { Fireworks } from "./fireworks";
import styles from "./invitation.module.css";

export const metadata: Metadata = {
  title: "New Year’s Eve",
};

const partySlug = "new-years-eve-2026";
const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

export default async function NewYearsEvePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableRefresh: true },
  });
  if (!session) redirect("/");

  let party;
  try {
    party = await fetchPartyBySlug(partySlug);
  } catch {
    return (
      <p role="alert">The New Year’s Eve invitation is unavailable right now.</p>
    );
  }
  if (!party) notFound();

  let rsvps: RsvpWithUser[] | undefined;
  try {
    rsvps = await fetchPartyRsvps(party.party_id);
  } catch {
    // Keep the invitation visible if the RSVP list cannot be read.
  }
  const ownRsvp = rsvps?.find((rsvp) => rsvp.user_id === session.user.id);

  return (
    <article className={styles.invitation} aria-labelledby="new-year-title">
      <div className={styles.copy}>
        <Link
          href="/invitations"
          className="mb-6 inline-block text-sm underline underline-offset-4"
        >
          <span aria-hidden="true">← </span>Back to invitations
        </Link>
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
          {rsvps ? (
            <>
              <RsvpForm
                partyId={party.party_id}
                initialRsvp={ownRsvp ?? null}
                variant="monochrome"
                copy={{ unknown: "No response yet" }}
              />
              <GuestList
                rsvps={rsvps}
                currentUserId={session.user.id}
                variant="monochrome"
              />
            </>
          ) : (
            <p role="alert">RSVPs and guests are unavailable right now.</p>
          )}
        </section>
      </div>
    </article>
  );
}
