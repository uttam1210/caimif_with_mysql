/**
 * Static presentation copy and labels for the public Events & Training page (`/events`).
 * Kept separate from UI components per SRP and OCP.
 */

export const EVENTS_PAGE_HEADER = {
  badge: "EVENTS & CAPACITY BUILDING",
  title: "Events & Training Programs",
  subtitle:
    "Explore upcoming conferences, workshops, symposiums, and hands-on AI, medical imaging, and forensic training programs hosted by CAIMIF at Sharda University.",
};

export const EVENTS_SECTION_CONFIG = {
  id: "events-section",
  badge: "Symposiums & Workshops",
  title: "Events",
  description:
    "Academic seminars, research symposiums, hackathons, and community outreach events organized by CAIMIF.",
  emptyTitle: "No events scheduled right now",
  emptyDescription:
    "New workshops, conferences, and academic events will appear here once published.",
  searchPlaceholder: "Search events by title, venue, or location...",
};

export const TRAINING_SECTION_CONFIG = {
  id: "training-section",
  badge: "Hands-On Learning",
  title: "Training Programs",
  description:
    "Structured certification courses, instrument training sessions, and practical bootcamps in AI, imaging, and forensics.",
  emptyTitle: "No training programs available right now",
  emptyDescription:
    "Upcoming hands-on training cohorts and workshops will appear here once published.",
  searchPlaceholder: "Search training programs by title or topic...",
};
