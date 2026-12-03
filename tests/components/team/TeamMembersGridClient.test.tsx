import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TeamMembersGridClient from "@/components/team/TeamMembersGridClient";
import type { TeamDto } from "@/server/modules/team/team.types";

const SAMPLE_MEMBERS: TeamDto[] = [
  {
    id: "t1",
    category: "HEAD",
    name: "Prof. Arvind Mehta",
    designation: "Center Head",
    about: "Leads interdisciplinary research.",
    school: "SET",
    department: "ECE",
    email: "arvind@sharda.ac.in",
    qualification: "Ph.D.",
    specializations: ["VLSI"],
    certifications: [],
    areaOfInterest: "Embedded AI",
    linkedinUrl: "https://www.linkedin.com/in/arvind-mehta",
    shardaProfileUrl: null,
    otherUrl: null,
    imageKey: "team/arvind.jpg",
    imageUrl: "https://cdn.example.com/team/arvind.jpg",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "t2",
    category: "PHD_SCHOLAR",
    name: "Neha Kapoor",
    designation: "Senior Research Fellow",
    about: "Working on additive manufacturing.",
    school: "SET",
    department: "ME",
    email: "neha@sharda.ac.in",
    qualification: "M.Tech",
    specializations: ["3D Printing"],
    certifications: [],
    areaOfInterest: "Smart Materials",
    linkedinUrl: null,
    shardaProfileUrl: null,
    otherUrl: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

describe("TeamMembersGridClient component", () => {
  it("renders team members grouped by category and filters by selected pill", () => {
    render(<TeamMembersGridClient items={SAMPLE_MEMBERS} loadFailed={false} />);

    expect(screen.getByText("Prof. Arvind Mehta")).toBeInTheDocument();
    expect(screen.getByText("Neha Kapoor")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "PhD Scholar" }));
    expect(screen.queryByText("Prof. Arvind Mehta")).not.toBeInTheDocument();
    expect(screen.getByText("Neha Kapoor")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Alumni" }));
    expect(
      screen.getByText(/No members found in the Alumni category\./i)
    ).toBeInTheDocument();
  });

  it("shows empty directory fallback when loadFailed is true", () => {
    render(<TeamMembersGridClient items={[]} loadFailed />);
    expect(
      screen.getByText("Team directory is temporarily unavailable.")
    ).toBeInTheDocument();
  });

  it("renders a text-only LinkedIn button below Share when linkedinUrl is set", () => {
    render(<TeamMembersGridClient items={SAMPLE_MEMBERS} loadFailed={false} />);

    const linkedinLinks = screen.getAllByRole("link", {
      name: /LinkedIn profile/i,
    });
    expect(linkedinLinks).toHaveLength(1);
    expect(linkedinLinks[0]).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/arvind-mehta"
    );
    expect(linkedinLinks[0]).toHaveAttribute("target", "_blank");
    expect(linkedinLinks[0]).toHaveTextContent("LinkedIn");
    expect(linkedinLinks[0].querySelector("svg")).toBeNull();
  });
});
