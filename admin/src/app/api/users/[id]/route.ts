import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma, AdminRole } from "@repo/database";
import { recordAuditLog } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

const updateAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "CATALOG_MANAGER", "CAMPAIGN_MANAGER", "ANALYST"]).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN"], async (actor) => {
    const { id } = await params;
    const data = updateAdminUserSchema.parse(await req.json());

    if (id === actor.id && (data.isActive === false || (data.role && data.role !== "SUPER_ADMIN"))) {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "You cannot deactivate or demote your own SUPER_ADMIN account.",
          },
        },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.role !== undefined ? { role: data.role as AdminRole } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "ADMIN_USER_UPDATED",
      resourceType: "User",
      resourceId: updated.id,
      metadata: { role: updated.role, isActive: updated.isActive },
    });

    return NextResponse.json({ item: updated });
  });
}
