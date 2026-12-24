export const FEEDBACK_ATTACHMENT_MAX_FILES: number;
export const FEEDBACK_ATTACHMENT_MAX_IMAGE_BYTES: number;
export const FEEDBACK_ATTACHMENT_MAX_TOTAL_BYTES: number;

export type FeedbackAttachmentFileLike = {
  name: string;
  size: number;
  type: string;
};

export function validateFeedbackAttachmentFiles(files: FeedbackAttachmentFileLike[]): {
  ok: boolean;
  errors: string[];
};

export function getFeedbackRouteLabel(pathname: string): string;

export function getFeedbackAttachmentCleanupCutoff(input: {
  createdAt: Date;
  resolvedAt: Date | null;
  status: string;
}): Date;
