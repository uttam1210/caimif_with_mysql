import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import GalleryAlbumDetailView from "@/components/gallery/GalleryAlbumDetailView";
import type { GalleryDto } from "@/server/modules/gallery/gallery.types";

const SAMPLE_ALBUM: GalleryDto = {
  id: "alb-1",
  title: "CAIMIF Annual Symposium",
  description: "Photos from the 2026 research symposium.",
  imageCount: 2,
  images: [
    {
      id: "img-1",
      imageKey: "gallery/alb-1/one.jpg",
      imageUrl: "https://cdn.example.com/gallery/alb-1/one.jpg",
      description: "Opening keynote session",
      galleryId: "alb-1",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
    {
      id: "img-2",
      imageKey: "gallery/alb-1/two.jpg",
      imageUrl: "https://cdn.example.com/gallery/alb-1/two.jpg",
      description: "Robotics lab demonstration",
      galleryId: "alb-1",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
  ],
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("GalleryAlbumDetailView lightbox component", () => {
  it("opens enlarged modal when clicking a photo, supports next/prev navigation, and closes on Escape", () => {
    render(<GalleryAlbumDetailView album={SAMPLE_ALBUM} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Enlarge image: Opening keynote session",
      })
    );

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("1 / 2")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("img", { name: "Opening keynote session" })
    ).toHaveAttribute("src", "https://cdn.example.com/gallery/alb-1/one.jpg");

    fireEvent.click(within(dialog).getByRole("button", { name: "Next image" }));
    expect(within(dialog).getByText("2 / 2")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("img", { name: "Robotics lab demonstration" })
    ).toHaveAttribute("src", "https://cdn.example.com/gallery/alb-1/two.jpg");

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Previous image" })
    );
    expect(within(dialog).getByText("1 / 2")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes enlarged modal when clicking the close button", () => {
    render(<GalleryAlbumDetailView album={SAMPLE_ALBUM} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Enlarge image: Robotics lab demonstration",
      })
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Close enlarged image" })
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
