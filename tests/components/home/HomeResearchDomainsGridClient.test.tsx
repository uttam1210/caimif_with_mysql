import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import HomeResearchDomainsGridClient from "@/components/home/researchDomain/HomeResearchDomainsGridClient";

describe("HomeResearchDomainsGridClient component", () => {
  it("opens a modal with Title, Crux (shortDescription), and Description when a card is clicked", () => {
    render(
      <HomeResearchDomainsGridClient
        items={[
          {
            id: "dom-1",
            title: "Dental Radiology",
            shortDescription: "AI-driven dental imaging summary.",
            description: "Full description of dental radiology research at CAIMIF.",
            imageUrl: "https://cdn.example.com/dental.jpg",
          },
        ]}
      />
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Dental Radiology/i }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("DOMAIN TITLE")).toBeInTheDocument();
    expect(within(dialog).getByText("CRUX OF THE DOMAIN")).toBeInTheDocument();
    expect(within(dialog).getByText("DESCRIPTION")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Dental Radiology").length).toBeGreaterThanOrEqual(1);
    expect(
      within(dialog).getByText("AI-driven dental imaging summary.")
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Full description of dental radiology research at CAIMIF.")
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText("SHORT DESCRIPTION")
    ).not.toBeInTheDocument();

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Close details modal" })
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
