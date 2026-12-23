import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";
import { extractQuestionsFromDocument } from "@/lib/documents/question-extractor";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (isConsentBlocked(user)) {
    return NextResponse.json(
      { error: "Parental consent must be verified first." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  try {
    const result = await extractQuestionsFromDocument(id, user.id);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Extraction failed" },
      { status: 400 }
    );
  }
}
