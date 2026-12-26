import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Invitation, InvitationPreview } from "./invitation";
import { fetchPartyBySlug, fetchPartyRsvps } from "@/lib/api-client";
import { auth } from "@/lib/auth";
import type { RsvpWithUser } from "@/lib/types";
import { GuestList } from "../[slug]/guest-list";
import { RsvpForm } from "../[slug]/rsvp-form";

export const metadata: Metadata = {
  title: "New Year’s Eve",
};

const partySlug = "new-years-eve-2026";
export default async function NewYearsEvePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableRefresh: true },
  });
  if (!session) {
    if (process.env.VERCEL_ENV === "preview" &&
        process.env.VERCEL_GIT_COMMIT_REF === "new-years-eve-2026") return <InvitationPreview />;
    redirect("/");
  }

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
    <Invitation
      party={party}
      navigation={
        <Link
          href="/invitations"
          className="mb-6 inline-block text-sm underline underline-offset-4"
        >
          <span aria-hidden="true">← </span>Back to invitations
        </Link>
      }
    >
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
    </Invitation>
  );
}
