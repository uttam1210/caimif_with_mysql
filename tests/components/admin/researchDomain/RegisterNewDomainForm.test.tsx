import React from "react";
import { render, screen } from "@testing-library/react";
import RegisterNewDomainForm from "@/components/admin/dashboard/researchDomain/RegisterNewDomainForm";
import { INITIAL_DOMAIN_FIELDS } from "@/components/admin/dashboard/researchDomain/researchDomainFields.data";

describe("RegisterNewDomainForm system field labels", () => {
  it("uses 'Crux of the Domain' and 'Description' labels instead of 'Short Description' and 'Full Description'", () => {
    const labels = INITIAL_DOMAIN_FIELDS.map((field) => field.label);
    expect(labels).toContain("Crux of the Domain");
    expect(labels).toContain("Description");
    expect(labels).not.toContain("Short Description");
    expect(labels).not.toContain("Full Description");

    render(<RegisterNewDomainForm />);

    expect(screen.getByText("Crux of the Domain")).toBeInTheDocument();
    expect(screen.getByText("Description")).toBeInTheDocument();
    expect(screen.queryByText("Short Description")).not.toBeInTheDocument();
    expect(screen.queryByText("Full Description")).not.toBeInTheDocument();
  });
});
