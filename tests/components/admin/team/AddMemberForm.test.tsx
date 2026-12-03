import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AddMemberForm from "@/components/admin/dashboard/team/AddMemberForm";
import type { TeamMemberRecord } from "@/components/admin/dashboard/team/types";

describe("AddMemberForm component", () => {
  it("submits linkedinUrl, shardaProfileUrl, and otherUrl in FormData", async () => {
    const mockSubmit = jest.fn<Promise<TeamMemberRecord>, [FormData]>(
      async () => ({
        id: "tm-1",
        category: "PROFESSOR",
        name: "Dr. Ananya Rao",
        designation: null,
        about: null,
        school: null,
        department: null,
        email: null,
        qualification: null,
        specializations: [],
        certifications: [],
        areaOfInterest: null,
        linkedinUrl: "https://www.linkedin.com/in/ananya-rao",
        shardaProfileUrl: "https://www.sharda.ac.in/faculty/ananya-rao",
        otherUrl: "https://scholar.google.com/citations?user=ananya",
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-02T00:00:00.000Z",
      })
    );

    render(<AddMemberForm onSubmitMember={mockSubmit} />);

    fireEvent.change(screen.getByLabelText(/Name/i), {
      target: { value: "Dr. Ananya Rao" },
    });
    fireEvent.change(screen.getByLabelText(/LinkedIn URL/i), {
      target: { value: "https://www.linkedin.com/in/ananya-rao" },
    });
    fireEvent.change(screen.getByLabelText(/Sharda Profile URL/i), {
      target: { value: "https://www.sharda.ac.in/faculty/ananya-rao" },
    });
    fireEvent.change(screen.getByLabelText(/Other URL/i), {
      target: { value: "https://scholar.google.com/citations?user=ananya" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Add Member" }));

    await waitFor(() => {
      expect(mockSubmit).toHaveBeenCalledTimes(1);
    });

    const submittedPayload = mockSubmit.mock.calls[0][0];
    expect(submittedPayload.get("name")).toBe("Dr. Ananya Rao");
    expect(submittedPayload.get("linkedinUrl")).toBe(
      "https://www.linkedin.com/in/ananya-rao"
    );
    expect(submittedPayload.get("shardaProfileUrl")).toBe(
      "https://www.sharda.ac.in/faculty/ananya-rao"
    );
    expect(submittedPayload.get("otherUrl")).toBe(
      "https://scholar.google.com/citations?user=ananya"
    );
  });
});
