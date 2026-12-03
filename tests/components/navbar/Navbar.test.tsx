jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

import React from "react";
import { render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import Navbar from "@/components/navbar/Navbar";

const mockUsePathname = usePathname as jest.Mock;

describe("Navbar component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders public navigation links on standard pages", () => {
    mockUsePathname.mockReturnValue("/research");
    render(<Navbar />);

    expect(screen.getAllByText("Research").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Events").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Contact Us").length).toBeGreaterThan(0);
  });

  it("hides the public navbar on /admin routes", () => {
    mockUsePathname.mockReturnValue("/admin/dashboard");
    const { container } = render(<Navbar />);
    expect(container).toBeEmptyDOMElement();
  });
});
