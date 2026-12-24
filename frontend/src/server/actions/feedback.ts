"use server";

import { FeedbackReviewApprovalStatus, FeedbackStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireUser } from "@/server/auth/session";
import { createFeedback } from "@/server/feedback/create-feedback";
import {
  addFeedbackReviewEntry,
  completeFeedbackReviewStage,
  createNextFeedbackReviewRound,
  deleteFeedbackReviewEntry,
  deletePendingFeedbackReview,
  updateFeedbackReviewEntry,
  updateFeedbackReviewApproval,
  updateFeedbackReviewScopeDocument,
} from "@/server/feedback/reviews";

const updateFeedbackStatusSchema = z.object({
  feedbackId: z.string().min(1),
  status: z.nativeEnum(FeedbackStatus),
});

const createFeedbackReviewSchema = z.object({
  feedbackId: z.string().min(1),
  reviewInstruction: z.string().trim().optional(),
});

const addFeedbackReviewEntrySchema = z.object({
  content: z.string().trim().min(1),
  requestRerun: z.coerce.boolean().default(false),
  reviewId: z.string().min(1),
  stage: z.enum(["REVIEW", "PROGRESS_TEST", "APPLY"]).default("REVIEW"),
});

const deleteFeedbackReviewEntrySchema = z.object({
  entryId: z.string().min(1),
});

const updateFeedbackReviewEntrySchema = z.object({
  content: z.string().trim().min(1),
  entryId: z.string().min(1),
});

const deletePendingFeedbackReviewSchema = z.object({
  reviewId: z.string().min(1),
});

const completeFeedbackReviewStageSchema = z.object({
  completionIntent: z.enum(["NO_CHANGE", "PROGRESS", "PROGRESS_DONE"]),
  reviewId: z.string().min(1),
});

const updateFeedbackReviewScopeSchema = z.object({
  reviewId: z.string().min(1),
  scopeDocumentPath: z.string().trim(),
});

const updateFeedbackReviewApprovalSchema = z.object({
  approvalStatus: z.nativeEnum(FeedbackReviewApprovalStatus),
  finalSummary: z.string().trim().optional(),
  rejectedReason: z.string().trim().optional(),
  reviewId: z.string().min(1),
});

export async function createFeedbackAction(formData: FormData) {
  const user = await requireUser("/");
  return createFeedback({ formData, user });
}

export async function updateFeedbackStatusAction(formData: FormData) {
  await requireUser("/feedback");
  const parsed = updateFeedbackStatusSchema.parse(Object.fromEntries(formData.entries()));
  const now = new Date();
  const existing = assertFeedbackIsEditable(await prisma.feedback.findUnique({
    where: {
      id: parsed.feedbackId,
    },
    select: {
      reviewedAt: true,
      resolvedAt: true,
      status: true,
    },
  }));

  await prisma.feedback.update({
    where: {
      id: parsed.feedbackId,
    },
    data: {
      reviewedAt: existing.reviewedAt ?? (parsed.status === FeedbackStatus.NEW ? null : now),
      resolvedAt: parsed.status === FeedbackStatus.RESOLVED ? now : existing.resolvedAt,
      status: parsed.status,
    },
  });

  revalidatePath("/feedback");
  revalidatePath(`/feedback/${parsed.feedbackId}`);
}

function assertFeedbackIsEditable<T extends { status: FeedbackStatus }>(feedback: T | null): T {
  if (!feedback) {
    throw new Error("제보를 찾을 수 없습니다.");
  }

  if (feedback.status === FeedbackStatus.RESOLVED) {
    throw new Error("처리 완료된 피드백은 수정할 수 없습니다.");
  }

  return feedback;
}

export async function createFeedbackReviewAction(formData: FormData) {
  const user = await requireUser("/feedback");
  const parsed = createFeedbackReviewSchema.parse(Object.fromEntries(formData.entries()));

  await createNextFeedbackReviewRound({
    feedbackId: parsed.feedbackId,
    reviewInstruction: parsed.reviewInstruction,
    userId: user.id,
  });

  revalidatePath(`/feedback/${parsed.feedbackId}`);
}

export async function addFeedbackReviewEntryAction(formData: FormData) {
  const user = await requireUser("/feedback");
  const parsed = addFeedbackReviewEntrySchema.safeParse(Object.fromEntries(formData.entries()));

  if (!parsed.success) {
    return;
  }

  await addFeedbackReviewEntry({
    authorName: user.name,
    content: parsed.data.content,
    requestRerun: parsed.data.requestRerun,
    reviewId: parsed.data.reviewId,
    stage: parsed.data.stage,
    userId: user.id,
  });
  const review = await prisma.feedbackReview.findUnique({
    where: {
      id: parsed.data.reviewId,
    },
    select: {
      feedbackId: true,
    },
  });

  if (review) {
    revalidatePath(`/feedback/${review.feedbackId}`);
  }
}

export async function deleteFeedbackReviewEntryAction(formData: FormData) {
  const user = await requireUser("/feedback");
  const parsed = deleteFeedbackReviewEntrySchema.parse(Object.fromEntries(formData.entries()));
  const result = await deleteFeedbackReviewEntry({
    entryId: parsed.entryId,
    userId: user.id,
  });

  revalidatePath(`/feedback/${result.feedbackId}`);
}

export async function updateFeedbackReviewEntryAction(formData: FormData) {
  const user = await requireUser("/feedback");
  const parsed = updateFeedbackReviewEntrySchema.parse(Object.fromEntries(formData.entries()));
  const result = await updateFeedbackReviewEntry({
    content: parsed.content,
    entryId: parsed.entryId,
    userId: user.id,
  });

  revalidatePath(`/feedback/${result.feedbackId}`);
}

export async function deletePendingFeedbackReviewAction(formData: FormData) {
  const user = await requireUser("/feedback");
  const parsed = deletePendingFeedbackReviewSchema.parse(Object.fromEntries(formData.entries()));
  const result = await deletePendingFeedbackReview({
    reviewId: parsed.reviewId,
    userId: user.id,
  });

  revalidatePath(`/feedback/${result.feedbackId}`);
}

export async function completeFeedbackReviewStageAction(formData: FormData) {
  const user = await requireUser("/feedback");
  const parsed = completeFeedbackReviewStageSchema.parse(Object.fromEntries(formData.entries()));
  const result = await completeFeedbackReviewStage({
    completionIntent: parsed.completionIntent,
    reviewId: parsed.reviewId,
    userId: user.id,
  });

  revalidatePath(`/feedback/${result.feedbackId}`);
}

export async function updateFeedbackReviewScopeAction(formData: FormData) {
  const user = await requireUser("/feedback");
  const parsed = updateFeedbackReviewScopeSchema.safeParse(Object.fromEntries(formData.entries()));

  if (!parsed.success) {
    return;
  }

  if (!parsed.data.scopeDocumentPath) {
    const review = await prisma.feedbackReview.findUnique({
      where: {
        id: parsed.data.reviewId,
      },
      select: {
        feedbackId: true,
      },
    });

    if (review) {
      revalidatePath(`/feedback/${review.feedbackId}`);
    }

    return;
  }

  const review = await updateFeedbackReviewScopeDocument({
    reviewId: parsed.data.reviewId,
    scopeDocumentPath: parsed.data.scopeDocumentPath,
    userId: user.id,
  });

  revalidatePath(`/feedback/${review.feedbackId}`);
}

export async function updateFeedbackReviewApprovalAction(formData: FormData) {
  const user = await requireUser("/feedback");
  const parsed = updateFeedbackReviewApprovalSchema.parse(Object.fromEntries(formData.entries()));
  const review = await updateFeedbackReviewApproval({
    approvalStatus: parsed.approvalStatus,
    finalSummary: parsed.finalSummary,
    rejectedReason: parsed.rejectedReason,
    reviewId: parsed.reviewId,
    userId: user.id,
  });

  revalidatePath(`/feedback/${review.feedbackId}`);
}
