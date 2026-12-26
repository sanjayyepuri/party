import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fetchPartyBySlug, fetchPartyRsvps } from "@/lib/api-client";
import { fetchRsvpClient, updateRsvpClient } from "@/lib/api-client-client";
import type { Party, RsvpWithUser } from "@/lib/types";
import NewYearsEvePage from "../page";

jest.mock("next/headers", () => ({ headers: async () => new Headers() }));
jest.mock("@/lib/auth", () => ({ auth: { api: { getSession: jest.fn() } } }));
jest.mock("@/lib/api-client", () => ({
  fetchPartyBySlug: jest.fn(),
  fetchPartyRsvps: jest.fn(),
}));
jest.mock("@/lib/api-client-client", () => ({
  fetchRsvpClient: jest.fn(),
  updateRsvpClient: jest.fn(),
}));

const { getSession } = jest.requireMock<{
  auth: { api: { getSession: jest.Mock } };
}>("@/lib/auth").auth.api;

const party: Party = {
  party_id: "birthday-test",
  slug: "new-years-eve-2026",
  name: "New Year’s Eve",
  description: "Happy New Year.\nPlease come.",
  location: "Test address from the database",
  time: "2027-01-01T02:00:00Z",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  deleted_at: null,
};
const guest: RsvpWithUser = {
  rsvp_id: "guest-rsvp",
  party_id: party.party_id,
  user_id: "another-guest",
  user_name: "Database guest",
  status: "accepted",
  created_at: party.created_at,
  updated_at: party.updated_at,
  deleted_at: null,
};

beforeEach(() => {
  jest.resetAllMocks();
  getSession.mockResolvedValue({
    user: { id: "viewer" },
  });
  jest.mocked(fetchPartyBySlug).mockResolvedValue(party);
  jest.mocked(fetchPartyRsvps).mockResolvedValue([guest]);
});

it("links back to the invitation list", async () => {
  render(await NewYearsEvePage());

  expect(
    screen.getByRole("link", { name: "Back to invitations" })
  ).toHaveAttribute("href", "/invitations");
});

it("uses the updated address and description without adding a venue", async () => {
  const updatedParty = {
    ...party,
    location: "60 Duffield Street, Apt. 7M, Brooklyn, NY 11201",
    description:
      "Start at my place at 9 PM. We'll head to Augurs Well afterwards.",
  };
  jest.mocked(fetchPartyBySlug).mockResolvedValue(updatedParty);

  render(await NewYearsEvePage());

  expect(screen.getByText(updatedParty.description)).toBeInTheDocument();
  expect(screen.getAllByText(/Augurs Well/)).toHaveLength(1);
  expect(
    screen.getByRole("button", { name: updatedParty.location })
  ).toBeInTheDocument();
});

it("uses authenticated party data and creates an RSVP only on response", async () => {
  render(await NewYearsEvePage());
  expect(fetchPartyBySlug).toHaveBeenCalledWith("new-years-eve-2026");
  expect(fetchPartyRsvps).toHaveBeenCalledWith(party.party_id);
  expect(screen.getByRole("heading", { name: party.name })).toBeInTheDocument();
  expect(
    screen.getByText(/Happy New Year.*Please come/)
  ).toBeInTheDocument();
  expect(screen.getByText(/December 31.*9:00 PM EST/)).toBeInTheDocument();
  expect(document.querySelectorAll("pre")).toHaveLength(3);
  expect(screen.getByText(guest.user_name!)).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: party.location }));
  expect(screen.getByRole("menuitem", { name: /Google Maps/ })).toHaveAttribute(
    "href",
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(party.location)}`
  );
  expect(fetchRsvpClient).not.toHaveBeenCalled();
  expect(updateRsvpClient).not.toHaveBeenCalled();

  const ownRsvp = {
    ...guest,
    rsvp_id: "own-rsvp",
    user_id: "viewer",
    status: "pending",
  };
  jest.mocked(fetchRsvpClient).mockResolvedValue(ownRsvp);
  jest
    .mocked(updateRsvpClient)
    .mockResolvedValue({ ...ownRsvp, status: "accepted" });
  const going = screen.getByRole("button", { name: "Going" });
  await userEvent.click(going);
  expect(fetchRsvpClient).toHaveBeenCalledWith(party.party_id);
  expect(updateRsvpClient).toHaveBeenCalledWith({
    rsvp_id: ownRsvp.rsvp_id,
    status: "accepted",
  });
  expect(going).toBeDisabled();
});

it("redirects signed-out visitors before loading party data", async () => {
  getSession.mockResolvedValue(null);
  await expect(NewYearsEvePage()).rejects.toThrow("NEXT_REDIRECT");
  expect(fetchPartyBySlug).not.toHaveBeenCalled();
});

it("returns 404 for a missing party", async () => {
  jest.mocked(fetchPartyBySlug).mockResolvedValue(null);
  await expect(NewYearsEvePage()).rejects.toThrow(
    "NEXT_HTTP_ERROR_FALLBACK;404"
  );
  expect(fetchPartyRsvps).not.toHaveBeenCalled();
});

it("reports a failed guest read without creating an RSVP", async () => {
  jest.mocked(fetchPartyRsvps).mockRejectedValue(new Error("API unavailable"));
  render(await NewYearsEvePage());
  expect(screen.getByRole("alert")).toHaveTextContent(
    "RSVPs and guests are unavailable"
  );
  expect(fetchRsvpClient).not.toHaveBeenCalled();
});

it("shows only draft copy to signed-out preview visitors", async () => {
  const env = jest.replaceProperty(process, "env", {
    ...process.env,
    VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "new-years-eve-2026",
  });
  try {
    getSession.mockResolvedValue(null);
    render(await NewYearsEvePage());
    expect(screen.getByText("New Year’s Eve")).toBeInTheDocument();
    expect(screen.getByText(/RSVPs are closed/)).toBeInTheDocument();
    expect(fetchPartyBySlug).not.toHaveBeenCalled();
    expect(fetchPartyRsvps).not.toHaveBeenCalled();
  } finally {
    env.restore();
  }
});
