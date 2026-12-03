/** @jest-environment node */

jest.mock("@/server/modules/gallery/gallery.repository", () => ({
  galleryRepository: {
    findGalleriesPaginated: jest.fn(),
    findGalleryById: jest.fn(),
    createGallery: jest.fn(),
    updateGallery: jest.fn(),
    deleteGallery: jest.fn(),
    findImagesPaginated: jest.fn(),
    findImageById: jest.fn(),
    createImage: jest.fn(),
    updateImage: jest.fn(),
    deleteImage: jest.fn(),
  },
}));

jest.mock("@/server/utils/storage/s3Storage", () => ({
  uploadMulterFileToS3: jest.fn(),
  deleteFromS3: jest.fn(),
  resolveS3ReadUrl: jest.fn(),
}));

import { galleryRepository } from "@/server/modules/gallery/gallery.repository";
import { galleryService } from "@/server/modules/gallery/gallery.service";
import { NotFoundError } from "@/server/utils/errors/AppError";
import {
  deleteFromS3,
  resolveS3ReadUrl,
  uploadMulterFileToS3,
} from "@/server/utils/storage/s3Storage";

const mockRepo = galleryRepository as unknown as {
  [K in keyof typeof galleryRepository]: jest.Mock;
};
const mockUpload = uploadMulterFileToS3 as jest.Mock;
const mockDelete = deleteFromS3 as jest.Mock;
const mockResolveUrl = resolveS3ReadUrl as jest.Mock;

describe("galleryService unit tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("uploads gallery photos under the album S3 prefix and resolves imageUrl", async () => {
    const now = new Date();
    mockRepo.findGalleryById.mockResolvedValueOnce({
      id: "gal-1",
      title: "Convocation",
      description: "2026 album",
      images: [],
      createdAt: now,
      updatedAt: now,
    });
    mockUpload.mockResolvedValueOnce("gallery/gal-1/photo.png");
    mockRepo.createImage.mockResolvedValueOnce({
      id: "img-1",
      galleryId: "gal-1",
      image: "gallery/gal-1/photo.png",
      description: "Opening keynote",
      createdAt: now,
      updatedAt: now,
    });
    mockResolveUrl.mockResolvedValueOnce(
      "https://cdn.example.com/gallery/gal-1/photo.png"
    );

    const dto = await galleryService.createGalleryImage(
      {
        fields: { description: "Opening keynote" },
        files: {
          image: {
            fieldname: "image",
            originalname: "photo.png",
            mimetype: "image/png",
            size: 120,
            buffer: Buffer.from("png"),
          } as Express.Multer.File,
        },
      },
      "gal-1"
    );

    expect(mockUpload).toHaveBeenCalledWith(
      expect.any(Object),
      "gallery/gal-1/"
    );
    expect(dto.imageKey).toBe("gallery/gal-1/photo.png");
    expect(dto.imageUrl).toBe("https://cdn.example.com/gallery/gal-1/photo.png");
  });

  it("deletes all child S3 image objects when deleting a gallery album", async () => {
    const now = new Date();
    mockRepo.findGalleryById.mockResolvedValueOnce({
      id: "gal-1",
      title: "Demo Album",
      description: "Desc",
      images: [
        { id: "i1", image: "gallery/gal-1/a.png" },
        { id: "i2", image: "gallery/gal-1/b.png" },
      ],
      createdAt: now,
      updatedAt: now,
    });

    await galleryService.deleteGallery("gal-1");

    expect(mockRepo.deleteGallery).toHaveBeenCalledWith("gal-1");
    expect(mockDelete).toHaveBeenCalledWith("gallery/gal-1/a.png");
    expect(mockDelete).toHaveBeenCalledWith("gallery/gal-1/b.png");
  });

  it("rejects creating an image for a non-existent gallery album", async () => {
    mockRepo.findGalleryById.mockResolvedValueOnce(null);

    await expect(
      galleryService.createGalleryImage(
        {
          fields: { description: "Caption" },
          files: {
            image: {
              fieldname: "image",
              originalname: "photo.png",
              mimetype: "image/png",
              size: 120,
              buffer: Buffer.from("png"),
            } as Express.Multer.File,
          },
        },
        "missing-album"
      )
    ).rejects.toThrow(NotFoundError);
  });
});
