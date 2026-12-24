import { NextResponse } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { getFeedbackDetail } from "@/server/feedback/queries";
import { isFeedbackAttachmentFileNotFound, readFeedbackAttachmentFile } from "@/server/feedback/storage";

type FeedbackAttachmentRouteContext = {
  params: Promise<{
    attachmentId: string;
    feedbackId: string;
  }>;
};

export async function GET(_request: Request, context: FeedbackAttachmentRouteContext) {
  const session = await getCurrentSession();

  if (!session?.user?.id) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const { attachmentId, feedbackId } = await context.params;
  const feedback = await getFeedbackDetail(feedbackId);
  const attachment = feedback?.attachments.find((item) => item.id === attachmentId);

  if (!feedback || !attachment || attachment.deletedAt) {
    return NextResponse.json({ message: "첨부파일을 찾을 수 없습니다." }, { status: 404 });
  }

  let bytes: Buffer;

  try {
    bytes = await readFeedbackAttachmentFile(attachment.storagePath);
  } catch (error) {
    if (isFeedbackAttachmentFileNotFound(error)) {
      return NextResponse.json({ message: "첨부파일을 찾을 수 없습니다." }, { status: 404 });
    }

    throw error;
  }

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Disposition": `inline; filename="${encodeURIComponent(attachment.originalFileName)}"`,
      "Content-Type": attachment.mimeType,
    },
  });
}
