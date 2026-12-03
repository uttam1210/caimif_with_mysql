import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import CollaborationsTable from "@/components/collaborations/CollaborationsTable";

describe("CollaborationsTable component", () => {
  it("renders collaboration rows and toggles Read more expansion for long content", () => {
    const longContent = "A".repeat(160);

    render(
      <CollaborationsTable
        items={[
          {
            id: "col-1",
            firstParty: "CAIMIF",
            secondParty: "NTU Singapore",
            date: "2026-09-01T00:00:00.000Z",
            leadingPerson: "Dr. Patel",
            type: "International",
            content: longContent,
            createdAt: "2026-09-01T00:00:00.000Z",
            updatedAt: "2026-09-01T00:00:00.000Z",
          },
        ]}
      />
    );

    expect(screen.getByText("NTU Singapore")).toBeInTheDocument();
    expect(screen.getByText("International")).toBeInTheDocument();

    const toggleBtn = screen.getByRole("button", { name: /Read more/i });
    fireEvent.click(toggleBtn);
    expect(screen.getByText(longContent)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Read less/i })).toBeInTheDocument();
  });

  it("displays fallback empty state when loadFailed is true", () => {
    render(<CollaborationsTable items={[]} loadFailed />);
    expect(
      screen.getByText("Collaborations are temporarily unavailable.")
    ).toBeInTheDocument();
  });
});
