import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ResearchOutputsTabs from "@/components/research/ResearchOutputsTabs";
import type { ResearchOutputsPayload } from "@/components/research/types";

const SAMPLE_OUTPUTS: ResearchOutputsPayload = {
  loadFailed: false,
  journals: [
    {
      id: "j-1",
      year: 2026,
      domain: "Smart Grids",
      title: "Predictive Load Balancing",
      authorFromCaimif: "Dr. Sharma",
      otherAuthors: null,
      journalName: "IEEE Transactions",
      publisher: "IEEE",
      indexing: "SCI",
      quartile: "Q1",
      weblink: "https://ieeexplore.ieee.org/123",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  conferences: [],
  patents: [
    {
      id: "p-11",
      year: 2025,
      domain: "Robotics",
      title: "Compliant Gripper Mechanism",
      status: "GRANTED",
      nameOfInventors: "Dr. Verma",
      patentAgency: "IPO",
      country: "India",
      grantNumber: "IN-550112",
      createdAt: "2025-05-01T00:00:00.000Z",
      updatedAt: "2025-05-01T00:00:00.000Z",
    },
  ],
  books: [],
  bookChapters: [],
};

describe("ResearchOutputsTabs component", () => {
  it("switches across publication tabs and renders empty state when a category has no records", () => {
    render(<ResearchOutputsTabs outputs={SAMPLE_OUTPUTS} />);

    expect(screen.getByText("Predictive Load Balancing")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Patents/i }));
    expect(screen.getByText("Compliant Gripper Mechanism")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Conference Papers/i }));
    expect(
      screen.getByText("No conference papers have been added yet.")
    ).toBeInTheDocument();
  });
});
