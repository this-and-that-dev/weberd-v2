import type { FeedbackType } from "@prisma/client";
import { Bug, Lightbulb, MessageSquare, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { feedbackTypeIconNames, feedbackTypeLabels } from "@/features/feedback/feedback-format";

const icons = {
  Bug,
  Lightbulb,
  MessageSquare,
} satisfies Record<string, LucideIcon>;

const badgeToneByType = {
  BUG: "red",
  FEATURE_REQUEST: "blue",
  OTHER: "slate",
} as const satisfies Record<FeedbackType, "blue" | "red" | "slate">;

export function FeedbackTypeIcon({ size = 13, type }: { size?: number; type: FeedbackType }) {
  const Icon = icons[feedbackTypeIconNames[type]];

  return <Icon aria-hidden size={size} />;
}

export function FeedbackTypeBadge({ type }: { type: FeedbackType }) {
  return (
    <Badge className="gap-1.5" tone={badgeToneByType[type]}>
      <FeedbackTypeIcon type={type} />
      {feedbackTypeLabels[type]}
    </Badge>
  );
}
