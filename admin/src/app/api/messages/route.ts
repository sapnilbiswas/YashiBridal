import { NextRequest, NextResponse } from "next/server";
import { getConversationMessages, listConversations } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const conversationId = req.nextUrl.searchParams.get("conversationId");
    if (conversationId) {
      const conversation = await getConversationMessages(conversationId);
      if (!conversation) {
        return NextResponse.json(
          { error: { code: "NOT_FOUND", message: "Conversation not found" } },
          { status: 404 }
        );
      }
      return NextResponse.json({ conversation });
    }

    const search = req.nextUrl.searchParams.get("search") ?? undefined;
    const items = await listConversations(search);
    return NextResponse.json({ items });
  });
}
