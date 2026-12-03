import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import SearchBar from "@/components/common/SearchBar";

describe("SearchBar component", () => {
  it("renders search input and emits typed queries to onChange", () => {
    const handleChange = jest.fn();
    render(
      <SearchBar
        value=""
        onChange={handleChange}
        placeholder="Search research..."
        ariaLabel="Search research"
      />
    );

    const input = screen.getByRole("searchbox", { name: "Search research" });
    expect(input).toHaveAttribute("placeholder", "Search research...");

    fireEvent.change(input, { target: { value: "Quantum" } });
    expect(handleChange).toHaveBeenCalledWith("Quantum");
  });
});
