import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import EventsGridClient from "@/components/events/EventsGridClient";
import type { EventItem } from "@/components/events/types";

const SAMPLE_EVENTS: EventItem[] = [
  {
    id: 1,
    title: "AI & Robotics Summit",
    shortDescription: "Flagship interdisciplinary research symposium.",
    description: "Detailed agenda for the AI & Robotics Summit.",
    startDate: "2026-11-24T09:00:00.000Z",
    endDate: "2026-11-26T17:00:00.000Z",
    location: "Greater Noida",
    venue: "Block 7 Auditorium",
    isRegistrationOpen: true,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  {
    id: 2,
    title: "Additive Manufacturing Conclave",
    shortDescription: "Past industry-academia meetup.",
    description: "Summary of additive manufacturing track.",
    startDate: "2026-10-10T09:00:00.000Z",
    endDate: "2026-10-10T17:00:00.000Z",
    location: "Sharda Campus",
    venue: "CAIMIF Lab",
    isRegistrationOpen: false,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  },
];

describe("EventsGridClient UI component", () => {
  it("renders event cards and filters by registration status and search query", () => {
    render(<EventsGridClient items={SAMPLE_EVENTS} loadFailed={false} />);

    expect(screen.getByText("AI & Robotics Summit")).toBeInTheDocument();
    expect(
      screen.getByText("Additive Manufacturing Conclave")
    ).toBeInTheDocument();

    // Filter to closed events only
    fireEvent.click(screen.getByRole("button", { name: "Closed" }));
    expect(screen.queryByText("AI & Robotics Summit")).not.toBeInTheDocument();
    expect(
      screen.getByText("Additive Manufacturing Conclave")
    ).toBeInTheDocument();

    // Reset filter to All and search by venue/title
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    const searchInput = screen.getByPlaceholderText(
      /Search events by title, venue, or location/i
    );
    fireEvent.change(searchInput, { target: { value: "Robotics" } });

    expect(screen.getByText("AI & Robotics Summit")).toBeInTheDocument();
    expect(
      screen.queryByText("Additive Manufacturing Conclave")
    ).not.toBeInTheDocument();
  });

  it("opens the detail modal when View Details is clicked", () => {
    render(<EventsGridClient items={[SAMPLE_EVENTS[0]]} loadFailed={false} />);

    fireEvent.click(screen.getByRole("button", { name: /View Details/i }));
    expect(
      screen.getByText("Detailed agenda for the AI & Robotics Summit.")
    ).toBeInTheDocument();
  });
});
