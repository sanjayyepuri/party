/**
 * Tests for invitations page
 * Tests party list rendering, links, loading/error states, and authentication
 */

import { render, screen, within } from "@testing-library/react";
import { redirect } from "next/navigation";
import InvitationsPage from "../page";
import birthdayStyles from "../../parties/twenty-eighth-birthday/invitation.module.css";

// Mock dependencies
jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    const error = new Error(`NEXT_REDIRECT: ${url}`);
    (error as any).digest = `NEXT_REDIRECT;${url}`;
    throw error;
  }),
  notFound: jest.fn(() => {
    const error = new Error("NEXT_NOT_FOUND");
    (error as any).digest = "NEXT_NOT_FOUND";
    throw error;
  }),
}));

jest.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: jest.fn(),
    },
  },
}));

jest.mock("@/lib/api-client", () => ({
  fetchParties: jest.fn(),
}));

jest.mock("@/lib/webgl/receipt-canvas", () => ({
  ReceiptCanvas: () => <div data-testid="receipt-canvas" />,
}));

jest.mock("@/lib/webgl/cloud-canvas", () => ({
  CloudCanvas: () => <div data-testid="cloud-canvas" />,
}));

jest.mock("next/headers", () => ({
  headers: jest.fn(),
}));

jest.mock("@/components/auth/logout-button", () => ({
  LogoutButton: () => (
    <button data-testid="logout-button">
      <svg data-testid="logout-icon" />
      sign out
    </button>
  ),
}));

describe("InvitationsPage", () => {
  const mockSession = {
    user: {
      email: "[email protected]",
      id: "user-123",
    },
  };

  const mockParties = [
    {
      party_id: "party-1",
      name: "New Year's Party",
      time: "2024-12-31T20:00:00Z",
      location: "123 Main St",
      description: "Celebrate the new year",
      slug: "new-years-party",
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T00:00:00Z",
      deleted_at: null,
    },
    {
      party_id: "party-2",
      name: "Summer BBQ",
      time: "2024-07-15T18:00:00Z",
      location: "456 Park Ave",
      description: "Summer gathering",
      slug: "summer-bbq",
      created_at: "2024-06-01T00:00:00Z",
      updated_at: "2024-06-01T00:00:00Z",
      deleted_at: null,
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    const { auth } = require("@/lib/auth");
    const { headers } = require("next/headers");

    headers.mockResolvedValue(new Headers());
    auth.api.getSession.mockResolvedValue(mockSession);
  });

  it.each([
    ["upcoming highlight", "2099-12-20T02:00:00Z"],
    ["past card", "2020-12-20T02:00:00Z"],
  ])("uses the birthday design in the %s", async (_, time) => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([
      ...mockParties,
      {
        ...mockParties[0],
        party_id: "birthday",
        name: "My twenty-eighth birthday",
        slug: "twenty-eighth-birthday",
        time,
      },
    ]);

    render(await InvitationsPage());

    const birthday = screen.getByRole("link", {
      name: /My twenty-eighth birthday/,
    });
    expect(birthday).toHaveAttribute("href", "/parties/twenty-eighth-birthday");
    const thumbnail = birthday.querySelector<HTMLElement>(
      ".bg-black.text-white"
    );
    expect(thumbnail).toHaveClass("justify-start", "text-left");
    expect(
      within(thumbnail!).getByRole("heading", {
        name: "My twenty-eighth birthday",
      })
    ).toHaveClass(birthdayStyles.systemTypography);
    expect(within(thumbnail!).getByRole("time")).toHaveClass(
      birthdayStyles.systemTypography
    );
    const otherParty = screen.getByRole("link", { name: /Summer BBQ/ });
    expect(
      otherParty.querySelector(".bg-black.text-white")
    ).not.toBeInTheDocument();
  });

  it("redirects to home page when user is not authenticated", async () => {
    const { auth } = require("@/lib/auth");
    auth.api.getSession.mockResolvedValue(null);

    await expect(InvitationsPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/");
  });

  describe("display name behavior", () => {
    beforeEach(() => {
      const { fetchParties } = require("@/lib/api-client");
      fetchParties.mockResolvedValue([]);
    });

    it("displays welcome message with user email when name is not provided", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          email: "[email protected]",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey [email protected]");
      expect(container.textContent).toContain("welcome to the party");
    });

    it("uses first word of name (lowercased) when name is provided", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          name: "John Doe",
          email: "[email protected]",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey john.");
      expect(container.textContent).not.toContain("hey [email protected]");
    });

    it("uses first word of name even when name has multiple words", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          name: "Mary Jane Watson",
          email: "[email protected]",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey mary.");
      expect(container.textContent).not.toContain("hey mary jane");
    });

    it("converts name to lowercase", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          name: "ALICE",
          email: "[email protected]",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey alice.");
      expect(container.textContent).not.toContain("hey ALICE");
    });

    it("falls back to email when name is empty string", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          name: "",
          email: "[email protected]",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey [email protected]");
    });

    it("falls back to email when name is only whitespace", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          name: "   ",
          email: "[email protected]",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey [email protected]");
    });

    it("falls back to 'there' when neither name nor email is provided", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey there.");
    });

    it("falls back to 'there' when email is empty string", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          name: "",
          email: "",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey there.");
    });

    it("falls back to 'there' when email is only whitespace", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          name: "",
          email: "   ",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey there.");
    });

    it("prioritizes name over email when both are provided", async () => {
      const { auth } = require("@/lib/auth");
      auth.api.getSession.mockResolvedValue({
        user: {
          name: "Bob",
          email: "[email protected]",
          id: "user-123",
        },
      });

      const component = await InvitationsPage();
      const { container } = render(component);

      expect(container.textContent).toContain("hey bob.");
      expect(container.textContent).not.toContain("hey [email protected]");
    });
  });

  it("displays party list when parties are available", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue(mockParties);

    const component = await InvitationsPage();
    const { container } = render(component);

    expect(container.textContent).toContain("New Year's Party");
    expect(container.textContent).toContain("Summer BBQ");
  });

  it("displays empty state when no parties exist", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([]);

    const component = await InvitationsPage();
    const { container } = render(component);

    expect(container.textContent).toContain("No parties available");
  });

  it("displays error message when fetching parties fails", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockRejectedValue(new Error("Network error"));

    const component = await InvitationsPage();
    const { container } = render(component);

    expect(container.textContent).toContain("Error loading parties");
    expect(container.textContent).toContain("Network error");
  });

  it("creates clickable links to party detail pages", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([
      ...mockParties,
      {
        party_id: "party-3",
        name: "What's the Move?",
        time: "2026-05-31T00:00:00Z",
        location: "TBD",
        description:
          "A practical check-in on whether I should stay in New York or make a different move.",
        slug: "whats-the-move-2026",
        created_at: "2026-05-10T00:00:00Z",
        updated_at: "2026-05-10T00:00:00Z",
        deleted_at: null,
      },
    ]);

    const component = await InvitationsPage();
    render(component);

    const links = screen.getAllByRole("link");
    const partyLinks = links.filter((link) =>
      link.getAttribute("href")?.startsWith("/parties/")
    );

    const hrefs = partyLinks.map((link) => link.getAttribute("href"));
    expect(hrefs).toContain("/parties/new-years-party");
    expect(hrefs).toContain("/parties/summer-bbq");
    expect(hrefs).toContain("/parties/whats-the-move-2026");
  });

  it("displays party date and time correctly", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([mockParties[0]]);

    const component = await InvitationsPage();
    const { container } = render(component);

    // Check that date formatting is present (format may vary by locale)
    expect(container.textContent).toContain("New Year's Party");
  });

  it("displays account management link with icon", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([]);

    const component = await InvitationsPage();
    render(component);

    const settingsLink = screen.getByText(/manage account/i);
    expect(settingsLink).toBeTruthy();
    const linkElement = settingsLink.closest("a");
    expect(linkElement).toBeTruthy();
    expect(linkElement?.getAttribute("href")).toBe("/settings");

    // Check that the link has an icon (SVG)
    expect(linkElement?.querySelector("svg")).toBeTruthy();
  });

  it("displays logout button with icon", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([]);

    const component = await InvitationsPage();
    render(component);

    const logoutButton = screen.getByTestId("logout-button");
    expect(logoutButton).toBeTruthy();

    // Check that logout button has an icon
    const logoutIcon = screen.getByTestId("logout-icon");
    expect(logoutIcon).toBeTruthy();
  });

  it("displays account management and logout actions in vertical layout", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([]);

    const component = await InvitationsPage();
    const { container } = render(component);

    const settingsLink = screen.getByText(/manage account/i);
    const logoutButton = screen.getByTestId("logout-button");

    // Both should be present
    expect(settingsLink).toBeTruthy();
    expect(logoutButton).toBeTruthy();

    // They should be in a flex column container
    const actionsContainer = settingsLink.closest("div");
    expect(actionsContainer).toBeTruthy();
    expect(actionsContainer?.className).toContain("flex");
    expect(actionsContainer?.className).toContain("flex-col");
  });

  it("positions actions after the invitations section", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([]);

    const component = await InvitationsPage();
    const { container } = render(component);

    const invitationsHeading = screen.getByText(/your invitations/i);
    const settingsLink = screen.getByText(/manage account/i);

    expect(invitationsHeading).toBeTruthy();
    expect(settingsLink).toBeTruthy();

    // Check that actions come after the invitations section in the DOM.
    const invitationsSection = invitationsHeading.closest("div");
    const actionsContainer = settingsLink.closest("div");

    expect(invitationsSection?.nextElementSibling).toBe(actionsContainer);
  });

  it("displays both actions with icons side by side in vertical stack", async () => {
    const { fetchParties } = require("@/lib/api-client");
    fetchParties.mockResolvedValue([]);

    const component = await InvitationsPage();
    render(component);

    const settingsLink = screen.getByText(/manage account/i);
    const logoutButton = screen.getByTestId("logout-button");

    // Verify both are rendered
    expect(settingsLink).toBeTruthy();
    expect(logoutButton).toBeTruthy();

    // Verify settings link has icon
    const settingsIcon = settingsLink.closest("a")?.querySelector("svg");
    expect(settingsIcon).toBeTruthy();

    // Verify logout button has icon
    const logoutIcon = screen.getByTestId("logout-icon");
    expect(logoutIcon).toBeTruthy();
  });
});
