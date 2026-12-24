import type { FeedbackSeverity, FeedbackStatus, FeedbackType } from "@prisma/client";
import type { FeedbackListItem } from "@/server/feedback/queries";

export type FeedbackListItemView = {
  attachments: {
    id: string;
  }[];
  authorNameSnapshot: string;
  createdAt: string;
  currentUrl: string | null;
  id: string;
  locationDescription: string | null;
  routeLabel: string | null;
  severity: FeedbackSeverity;
  status: FeedbackStatus;
  title: string;
  type: FeedbackType;
};

export function toFeedbackListItemView(item: FeedbackListItem): FeedbackListItemView {
  return {
    attachments: item.attachments,
    authorNameSnapshot: item.authorNameSnapshot,
    createdAt: item.createdAt.toISOString(),
    currentUrl: item.currentUrl,
    id: item.id,
    locationDescription: item.locationDescription,
    routeLabel: item.routeLabel,
    severity: item.severity,
    status: item.status,
    title: item.title,
    type: item.type,
  };
}
