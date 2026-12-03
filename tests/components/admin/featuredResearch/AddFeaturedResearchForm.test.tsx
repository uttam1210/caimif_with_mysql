import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AddFeaturedResearchForm from "@/components/admin/dashboard/featuredResearch/AddFeaturedResearchForm";

describe("AddFeaturedResearchForm admin component", () => {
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

  it("submits featured research cleanly when description is left blank", async () => {
    const onSubmitFeaturedResearch = jest
      .fn()
      .mockResolvedValueOnce({ id: "fr-99" });

    render(
      <AddFeaturedResearchForm
        onSubmitFeaturedResearch={onSubmitFeaturedResearch}
      />
    );

    const descInput = screen.getByLabelText("Description");
    expect(descInput).not.toBeRequired();

    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: "Spectral Methods" },
    });
    fireEvent.change(screen.getByLabelText(/Author Name/i), {
      target: { value: "Abhinav Singh" },
    });

    const imageInput = document.getElementById(
      "featured-research-image"
    ) as HTMLInputElement;
    const mockFile = new File(["webpdata"], "AbhinavPoster.webp", {
      type: "image/webp",
    });
    fireEvent.change(imageInput, { target: { files: [mockFile] } });

    fireEvent.click(
      screen.getByRole("button", { name: "Add Featured Research" })
    );

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Featured research added successfully."
      )
    );

    expect(onSubmitFeaturedResearch).toHaveBeenCalledTimes(1);
    const payload = onSubmitFeaturedResearch.mock.calls[0][0] as FormData;
    expect(payload.get("title")).toBe("Spectral Methods");
    expect(payload.get("authorName")).toBe("Abhinav Singh");
    expect(payload.get("description")).toBeNull();
    expect(payload.get("image")).toBe(mockFile);
  });
});
