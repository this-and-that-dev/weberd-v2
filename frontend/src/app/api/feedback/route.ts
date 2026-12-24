import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { toFeedbackListItemView } from "@/features/feedback/feedback-list-item";
import { getCurrentSession } from "@/server/auth/session";
import { createFeedback } from "@/server/feedback/create-feedback";
import { listFeedbackItems } from "@/server/feedback/queries";

export async function GET(request: Request) {
  const session = await getCurrentSession();

  if (!session?.user?.id) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const searchParams = new URL(request.url).searchParams;
  const items = await listFeedbackItems({
    query: searchParams.get("q") ?? undefined,
    severity: searchParams.get("severity") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    type: searchParams.get("type") ?? undefined,
  });

  return NextResponse.json({ items: items.map(toFeedbackListItemView) });
}

export async function POST(request: Request) {
  const session = await getCurrentSession();

  try {
    const formData = await request.formData();
    const feedback = await createFeedback({ formData, user: session?.user ?? null });
    return NextResponse.json(feedback, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues[0]?.message ?? "입력값을 확인하세요." }, { status: 400 });
    }

    return NextResponse.json(
      { message: error instanceof Error ? error.message : "제보 등록에 실패했습니다." },
      { status: 500 },
    );
  }
}
