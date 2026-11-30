/**
 * Domain types for `/events` components synchronized directly with
 * `prisma/models/events.prisma` (`EventDto`) and `prisma/models/training.prisma` (`TrainingDto`).
 */

export interface EventItem {
  id: number;
  title: string;
  shortDescription: string | null;
  description: string;
  imageKey?: string;
  imageUrl?: string;
  startDate: string;
  endDate: string;
  location: string | null;
  venue: string | null;
  isRegistrationOpen: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrainingItem {
  id: number;
  title: string;
  shortDescription: string | null;
  description: string;
  imageKey?: string;
  imageUrl?: string;
  startDate: string;
  endDate: string;
  isRegistrationOpen: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RegistrationFilter = "all" | "open" | "closed";

export interface EventCardProps {
  event: EventItem;
}

export interface TrainingCardProps {
  training: TrainingItem;
}

export interface ProgramDetailModalProps {
  isOpen: boolean;
  categoryLabel: string;
  title: string;
  shortDescription: string | null;
  description: string;
  imageUrl?: string;
  startDate: string;
  endDate: string;
  isRegistrationOpen: boolean;
  location?: string | null;
  venue?: string | null;
  onClose: () => void;
}
