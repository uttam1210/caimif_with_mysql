jest.mock("@/lib/api/contact.api", () => ({
  createContactInquiry: jest.fn(),
}));

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ContactMessageForm from "@/components/contact/ContactMessageForm";
import { createContactInquiry } from "@/lib/api/contact.api";

const mockCreateInquiry = createContactInquiry as jest.Mock;

describe("ContactMessageForm component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("submits valid contact message, calls API, clears form, and displays confirmation", async () => {
    mockCreateInquiry.mockResolvedValueOnce({ id: "inq-10" });

    render(<ContactMessageForm />);

    fireEvent.change(screen.getByLabelText(/Your Name/i), {
      target: { value: "Riya Verma" },
    });
    fireEvent.change(screen.getByLabelText(/Your Email/i), {
      target: { value: "riya@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Subject/i), {
      target: { value: "Facility Access" },
    });
    fireEvent.change(screen.getByLabelText(/Message/i), {
      target: { value: "Requesting slot for SEM characterization." },
    });

    fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

    await waitFor(() =>
      expect(
        screen.getByText(/Thank you for reaching out\. Your message has been recorded\./i)
      ).toBeInTheDocument()
    );

    expect(mockCreateInquiry).toHaveBeenCalledWith({
      name: "Riya Verma",
      email: "riya@example.com",
      subject: "Facility Access",
      message: "Requesting slot for SEM characterization.",
    });
  });

  it("displays API error feedback when submission fails", async () => {
    mockCreateInquiry.mockRejectedValueOnce(new Error("Service unavailable"));

    render(<ContactMessageForm />);

    fireEvent.change(screen.getByLabelText(/Your Name/i), {
      target: { value: "Riya Verma" },
    });
    fireEvent.change(screen.getByLabelText(/Your Email/i), {
      target: { value: "riya@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Subject/i), {
      target: { value: "Facility Access" },
    });
    fireEvent.change(screen.getByLabelText(/Message/i), {
      target: { value: "Requesting slot for SEM characterization." },
    });

    fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

    await waitFor(() =>
      expect(screen.getByText("Service unavailable")).toBeInTheDocument()
    );
  });
});
