import type {
  GalleryDto,
  GalleryImageDto,
} from "@/server/modules/gallery/gallery.types";

/**
 * Data contracts for the public Gallery page component ecosystem.
 */

export interface GalleryAlbumCardProps {
  album: GalleryDto;
}

export interface GalleryPhotoCardProps {
  photo: GalleryImageDto;
  albumTitle: string;
  onSelect?: (photo: GalleryImageDto) => void;
}

export interface GalleryLightboxModalProps {
  isOpen: boolean;
  photo: GalleryImageDto | null;
  albumTitle: string;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
}

export interface GalleryAlbumsDataResult {
  items: GalleryDto[];
  loadFailed: boolean;
}

export interface GalleryAlbumDetailViewProps {
  album: GalleryDto;
}
