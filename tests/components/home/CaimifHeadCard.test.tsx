import React from "react";
import { render, screen } from "@testing-library/react";
import CaimifHeadCard from "@/components/home/messageFromCaimifHead/CaimifHeadCard";

describe("CaimifHeadCard component", () => {
  it("renders the enlarged circular Head portrait with only name, title, and subtitle", () => {
    render(<CaimifHeadCard />);

    const img = screen.getByRole("img", { name: "Dr. Ashok Kumar" });
    expect(img).toHaveAttribute(
      "src",
      expect.stringContaining("caimif-head.webp")
    );
    expect(screen.getByText("Dr. Ashok Kumar")).toBeInTheDocument();
    expect(screen.getByText("HEAD CAIMIF")).toBeInTheDocument();
    expect(screen.getByText("Professor and Head Physics")).toBeInTheDocument();
    expect(
      screen.queryByText(/dean\.research@sharda\.ac\.in/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Room 301/i)).not.toBeInTheDocument();
  });
});
