import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import TeamMemberProfileView from "@/components/team/TeamMemberProfileView";
import type { TeamDto } from "@/server/modules/team/team.types";

const BASE_MEMBER: TeamDto = {
  id: "tm-profile-1",
  category: "PROFESSOR",
  name: "Dr. Sunita Sharma",
  designation: "Assistant Professor",
  about: "Biotechnology and enzymology researcher.",
  school: "School of Engineering and Technology",
  department: "Department of Biotechnology",
  email: "sunita.sharma@sharda.ac.in",
  qualification: "Ph.D. Biology",
  specializations: ["Enzymology"],
  certifications: [],
  areaOfInterest: "Glycobiology",
  linkedinUrl: "https://www.linkedin.com/in/sunita-sharma",
  shardaProfileUrl: "https://www.sharda.ac.in/faculty/sunita-sharma",
  otherUrl: "https://scholar.google.com/citations?user=sunita",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("TeamMemberProfileView component", () => {
  it("renders the Links attribute with clickable external links and hides category badge", () => {
    render(<TeamMemberProfileView member={BASE_MEMBER} />);

    expect(screen.queryByText("Professor")).not.toBeInTheDocument();
    expect(screen.getByText("Links")).toBeInTheDocument();

    const linkedinLink = screen.getByRole("link", { name: /LinkedIn/i });
    expect(linkedinLink).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/sunita-sharma"
    );
    expect(linkedinLink).toHaveAttribute("target", "_blank");
    expect(linkedinLink).toHaveAttribute("rel", "noopener noreferrer");

    expect(
      screen.getByRole("link", { name: /Sharda Profile/i })
    ).toHaveAttribute("href", "https://www.sharda.ac.in/faculty/sunita-sharma");
    expect(screen.getByRole("link", { name: /Other Link/i })).toHaveAttribute(
      "href",
      "https://scholar.google.com/citations?user=sunita"
    );
  });

  it("omits the Links attribute when no valid social/profile URLs exist", () => {
    render(
      <TeamMemberProfileView
        member={{
          ...BASE_MEMBER,
          linkedinUrl: null,
          shardaProfileUrl: null,
          otherUrl: "javascript:alert(1)",
        }}
      />
    );

    expect(screen.queryByText("Links")).not.toBeInTheDocument();
  });

  it("renders a Share button that copies the profile URL when clicked", async () => {
    const writeTextMock = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    render(<TeamMemberProfileView member={BASE_MEMBER} />);

    const shareButton = screen.getByRole("button", {
      name: /Share Dr\. Sunita Sharma's profile/i,
    });
    fireEvent.click(shareButton);

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        expect.stringContaining("/team/tm-profile-1")
      );
    });
  });
});
