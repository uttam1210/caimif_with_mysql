import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import ResearchDomainsGridClient from "@/components/research/ResearchDomainsGridClient";

describe("ResearchDomainsGridClient component", () => {
  it("renders research domain cards with images and opens detail modal on click", () => {
    render(
      <ResearchDomainsGridClient
        items={[
          {
            id: "dom-1",
            title: "Autonomous Mobility",
            shortDescription: "Self-driving perception lab",
            description: "Full description for autonomous mobility domain.",
            imageUrl: "https://cdn.example.com/domain.png",
            customFields: [{ label: "Lead", value: "Dr. Kulkarni" }],
          },
        ]}
      />
    );

    const img = screen.getByRole("img", { name: "Autonomous Mobility" });
    expect(img).toHaveAttribute("src", "https://cdn.example.com/domain.png");

    fireEvent.click(screen.getByText("Autonomous Mobility"));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("DOMAIN TITLE")).toBeInTheDocument();
    expect(within(dialog).getByText("CRUX OF THE DOMAIN")).toBeInTheDocument();
    expect(
      within(dialog).queryByText("SHORT DESCRIPTION")
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByText("Full description for autonomous mobility domain.")
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Dr. Kulkarni")).toBeInTheDocument();
  });
});
