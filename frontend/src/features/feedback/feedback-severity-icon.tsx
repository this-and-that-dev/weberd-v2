import type { FeedbackSeverity } from "@prisma/client";
import { Circle, CircleAlert, Siren, TriangleAlert, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { feedbackSeverityIconNames, feedbackSeverityLabels } from "@/features/feedback/feedback-format";

const icons = {
  Circle,
  CircleAlert,
  Siren,
  TriangleAlert,
} satisfies Record<string, LucideIcon>;

const badgeToneBySeverity = {
  HIGH: "orange",
  LOW: "slate",
  MEDIUM: "blue",
  URGENT: "red",
} as const satisfies Record<FeedbackSeverity, "blue" | "orange" | "red" | "slate">;

const severityIconClassNameBySeverity = {
  HIGH: "text-orange-600",
  LOW: "text-slate-500",
  MEDIUM: "text-blue-600",
  URGENT: "text-red-600",
} as const satisfies Record<FeedbackSeverity, string>;

export function FeedbackSeverityIcon({
  severity,
  size = 15,
}: {
  severity: FeedbackSeverity;
  size?: number;
}) {
  const Icon = icons[feedbackSeverityIconNames[severity]];

  return <Icon aria-hidden className={severityIconClassNameBySeverity[severity]} size={size} />;
}

export function FeedbackSeverityBadge({ severity }: { severity: FeedbackSeverity }) {
  return (
    <Badge className="w-fit gap-1 px-2" tone={badgeToneBySeverity[severity]}>
      <FeedbackSeverityIcon severity={severity} size={13} />
      {feedbackSeverityLabels[severity]}
    </Badge>
  );
}
