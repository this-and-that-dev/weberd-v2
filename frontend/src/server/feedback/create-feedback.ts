import { FeedbackAttachmentKind, FeedbackSeverity, FeedbackType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  cleanupStoredFeedbackFiles,
  commitStoredFeedbackFiles,
  prepareFeedbackFiles,
  readFeedbackFiles,
  type CommittedFeedbackFile,
  type PreparedFeedbackFile,
} from "@/server/feedback/storage";

type FeedbackAuthor = {
  id: string;
  name?: string | null;
};

const feedbackSchema = z.object({
  currentUrl: z.string().trim().max(2048).optional(),
  description: z.string().trim().min(1, "내용을 입력하세요.").max(5000),
  diagramId: z.string().trim().optional(),
  expectedBehavior: z.string().trim().max(3000).optional(),
  folderId: z.string().trim().optional(),
  locationDescription: z.string().trim().max(1000).optional(),
  needsResponse: z.string().optional(),
  pageTitle: z.string().trim().max(200).optional(),
  projectId: z.string().trim().optional(),
  reproductionSteps: z.string().trim().max(3000).optional(),
  routeLabel: z.string().trim().max(100).optional(),
  severity: z.nativeEnum(FeedbackSeverity),
  tableId: z.string().trim().optional(),
  title: z.string().trim().min(1, "제목을 입력하세요.").max(120),
  type: z.nativeEnum(FeedbackType),
  userAgent: z.string().trim().max(1000).optional(),
});

function optionalString(value: string | undefined) {
  return value && value.length > 0 ? value : null;
}

export async function createFeedback({ formData, user }: { formData: FormData; user: FeedbackAuthor | null }) {
  const parsed = feedbackSchema.parse(Object.fromEntries(formData.entries()));
  const uploadedFiles = readFeedbackFiles(formData);
  let preparedFiles: PreparedFeedbackFile[] = [];
  let committedFiles: CommittedFeedbackFile[] = [];

  try {
    preparedFiles = await prepareFeedbackFiles(uploadedFiles);
    committedFiles = await commitStoredFeedbackFiles(preparedFiles);

    const feedback = await prisma.feedback.create({
      data: {
        authorId: user?.id ?? null,
        authorNameSnapshot: user?.name ?? "비회원 사용자",
        currentUrl: optionalString(parsed.currentUrl),
        description: parsed.description,
        diagramId: optionalString(parsed.diagramId),
        expectedBehavior: optionalString(parsed.expectedBehavior),
        folderId: optionalString(parsed.folderId),
        locationDescription: optionalString(parsed.locationDescription),
        needsResponse: parsed.needsResponse === "on",
        pageTitle: optionalString(parsed.pageTitle),
        projectId: optionalString(parsed.projectId),
        reproductionSteps: optionalString(parsed.reproductionSteps),
        routeLabel: optionalString(parsed.routeLabel),
        severity: parsed.severity,
        tableId: optionalString(parsed.tableId),
        title: parsed.title,
        type: parsed.type,
        userAgent: optionalString(parsed.userAgent),
        attachments: {
          create: committedFiles.map((file) => ({
            fileKind: FeedbackAttachmentKind.IMAGE,
            fileSize: file.fileSize,
            mimeType: file.mimeType,
            originalFileName: file.originalFileName,
            storagePath: file.finalRelativePath,
            storedFileName: file.storedFileName,
          })),
        },
      },
      select: {
        id: true,
      },
    });

    revalidatePath("/feedback");
    return {
      id: feedback.id,
      ok: true,
    };
  } catch (error) {
    await cleanupStoredFeedbackFiles(committedFiles.length > 0 ? committedFiles : preparedFiles);
    throw error;
  }
}
