import React from "react";
import { render, screen } from "@testing-library/react";
import GalleryAlbumCard from "@/components/gallery/GalleryAlbumCard";
import type { GalleryDto } from "@/server/modules/gallery/gallery.types";

describe("GalleryAlbumCard component", () => {
  it("renders cover image, photo count badge, and album detail route link", () => {
    const album: GalleryDto = {
      id: "alb-1",
      title: "Robotics Expo 2026",
      description: "Highlights from annual robotics showcase.",
      imageCount: 2,
      images: [
        {
          id: "img-1",
          imageKey: "gallery/alb-1/cover.png",
          imageUrl: "https://cdn.example.com/gallery/alb-1/cover.png",
          description: "Keynote",
          galleryId: "alb-1",
          createdAt: "2026-11-01T00:00:00.000Z",
          updatedAt: "2026-11-01T00:00:00.000Z",
        },
      ],
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
    };

    render(<GalleryAlbumCard album={album} />);

    const link = screen.getByRole("link", { name: /Robotics Expo 2026/i });
    expect(link).toHaveAttribute("href", "/gallery/alb-1");
    expect(screen.getByText("2 Photos")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Robotics Expo 2026" })).toHaveAttribute(
      "src",
      "https://cdn.example.com/gallery/alb-1/cover.png"
    );
  });
});
