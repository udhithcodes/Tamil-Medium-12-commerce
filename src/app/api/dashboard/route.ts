import { NextResponse } from "next/server";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";
import { getStudentAnalytics } from "@/lib/analytics/student-analytics";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const analytics = await getStudentAnalytics(user.id);
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      profile: user.profile,
      consentBlocked: isConsentBlocked(user),
    },
    analytics,
  });
}
