import { FeedbackSeverity, FeedbackStatus, FeedbackType, type Feedback, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export type FeedbackListFilters = {
  query?: string;
  severity?: string;
  status?: string;
  type?: string;
};

export type FeedbackListItem = Feedback & {
  attachments: {
    id: string;
  }[];
};

export async function listFeedbackItems(filters: FeedbackListFilters = {}): Promise<FeedbackListItem[]> {
  const type = parseFeedbackType(filters.type);
  const status = parseFeedbackStatus(filters.status);
  const severity = parseFeedbackSeverity(filters.severity);
  const where: Prisma.FeedbackWhereInput = {
    ...(type ? { type } : {}),
    ...(status ? { status } : {}),
    ...(severity ? { severity } : {}),
    ...(filters.query
      ? {
          OR: [
            { title: { contains: filters.query, mode: "insensitive" } },
            { description: { contains: filters.query, mode: "insensitive" } },
            { locationDescription: { contains: filters.query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const items = await prisma.feedback.findMany({
    where,
    orderBy: {
      createdAt: "desc",
    },
    take: 100,
  });

  const attachments = await prisma.feedbackAttachment.findMany({
    where: {
      feedbackId: {
        in: items.map((item) => item.id),
      },
    },
    select: {
      feedbackId: true,
      id: true,
    },
  });
  const attachmentsByFeedbackId = new Map<string, { id: string }[]>();

  for (const attachment of attachments) {
    const current = attachmentsByFeedbackId.get(attachment.feedbackId) ?? [];
    current.push({
      id: attachment.id,
    });
    attachmentsByFeedbackId.set(attachment.feedbackId, current);
  }

  return items.map((item) => ({
    ...item,
    attachments: attachmentsByFeedbackId.get(item.id) ?? [],
  }));
}

export async function getFeedbackDetail(feedbackId: string) {
  const feedback = await prisma.feedback.findUnique({
    where: {
      id: feedbackId,
    },
    include: {
      attachments: {
        orderBy: {
          createdAt: "asc",
        },
      },
      reviews: {
        orderBy: {
          round: "asc",
        },
        include: {
          entries: {
            where: {
              deletedAt: null,
            },
            orderBy: {
              createdAt: "asc",
            },
          },
        },
      },
    },
  });

  if (!feedback) {
    return null;
  }

  const [collectedProject, collectedFolder, collectedDiagram, collectedTable] = await Promise.all([
    feedback.projectId
      ? prisma.project.findUnique({
          where: {
            id: feedback.projectId,
          },
          select: {
            id: true,
            name: true,
          },
        })
      : null,
    feedback.folderId
      ? prisma.erdFolder.findFirst({
          where: {
            id: feedback.folderId,
            ...(feedback.projectId ? { projectId: feedback.projectId } : {}),
          },
          select: {
            id: true,
            name: true,
          },
        })
      : null,
    feedback.diagramId
      ? prisma.diagram.findFirst({
          where: {
            id: feedback.diagramId,
            ...(feedback.folderId ? { folderId: feedback.folderId } : {}),
            ...(feedback.projectId ? { projectId: feedback.projectId } : {}),
          },
          select: {
            id: true,
            name: true,
          },
        })
      : null,
    feedback.tableId
      ? prisma.tableNode.findFirst({
          where: {
            id: feedback.tableId,
            ...(feedback.diagramId ? { diagramId: feedback.diagramId } : {}),
            ...(feedback.projectId ? { projectId: feedback.projectId } : {}),
          },
          select: {
            id: true,
            name: true,
          },
        })
      : null,
  ]);

  return {
    ...feedback,
    collectedDiagram,
    collectedFolder,
    collectedProject,
    collectedTable,
  };
}

export function parseFeedbackType(value?: string | null) {
  return Object.values(FeedbackType).includes(value as FeedbackType) ? (value as FeedbackType) : null;
}

export function parseFeedbackStatus(value?: string | null) {
  return Object.values(FeedbackStatus).includes(value as FeedbackStatus) ? (value as FeedbackStatus) : null;
}

export function parseFeedbackSeverity(value?: string | null) {
  return Object.values(FeedbackSeverity).includes(value as FeedbackSeverity) ? (value as FeedbackSeverity) : null;
}
