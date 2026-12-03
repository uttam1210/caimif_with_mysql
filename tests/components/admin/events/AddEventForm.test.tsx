import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AddEventForm from "@/components/admin/dashboard/events/AddEventForm";

describe("AddEventForm admin component", () => {
  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  beforeEach(() => {
    URL.createObjectURL = jest.fn(() => "blob:mock-preview");
    URL.revokeObjectURL = jest.fn();
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
    jest.clearAllMocks();
  });

  it("displays 20 MB upload hint and validates required event fields before submission", () => {
    render(<AddEventForm onSubmitEvent={jest.fn()} />);

    expect(screen.getByText(/max 20 MB/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add Event" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please enter the event title."
    );
  });

  it("packages fields and uploaded image into FormData on valid submission", async () => {
    const onSubmitEvent = jest.fn().mockResolvedValueOnce({ id: 77 });
    const onSuccess = jest.fn();

    render(<AddEventForm onSubmitEvent={onSubmitEvent} onSuccess={onSuccess} />);

    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: "Semiconductor Symposium" },
    });
    fireEvent.change(screen.getByLabelText(/^Description/i), {
      target: { value: "Detailed technical track for VLSI design." },
    });
    fireEvent.change(screen.getByLabelText(/Start Date/i), {
      target: { value: "2026-12-20T09:30" },
    });
    fireEvent.change(screen.getByLabelText(/End Date/i), {
      target: { value: "2026-12-21T17:00" },
    });

    const imageInput = document.getElementById("event-image") as HTMLInputElement;
    const mockFile = new File(["pngdata"], "event-cover.png", {
      type: "image/png",
    });
    fireEvent.change(imageInput, { target: { files: [mockFile] } });

    fireEvent.click(screen.getByRole("button", { name: "Add Event" }));

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Event added successfully."
      )
    );

    expect(onSubmitEvent).toHaveBeenCalledTimes(1);
    const submittedFormData = onSubmitEvent.mock.calls[0][0] as FormData;
    expect(submittedFormData.get("title")).toBe("Semiconductor Symposium");
    expect(submittedFormData.get("description")).toBe(
      "Detailed technical track for VLSI design."
    );
    expect(submittedFormData.get("image")).toBe(mockFile);
    expect(onSuccess).toHaveBeenCalledWith({ id: 77 });
  });
});
