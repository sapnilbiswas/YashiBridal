import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "better-auth/crypto";
import { prisma, AdminRole } from "@repo/database";
import { recordAuditLog } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

const createAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(12, "Password must be at least 12 characters"),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "CATALOG_MANAGER", "CAMPAIGN_MANAGER", "ANALYST"]),
});

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN"], async () => {
    const items = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ items });
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN"], async (actor) => {
    const data = createAdminUserSchema.parse(await req.json());
    const email = data.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: { code: "CONFLICT", message: "An administrator with this email already exists." } },
        { status: 409 }
      );
    }

    const hashedPassword = await hashPassword(data.password);
    const created = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          name: data.name,
          email,
          emailVerified: true,
          role: data.role as AdminRole,
          isActive: true,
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
      await tx.account.create({
        data: {
          accountId: u.id,
          providerId: "credential",
          userId: u.id,
          password: hashedPassword,
        },
      });
      return u;
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "ADMIN_USER_CREATED",
      resourceType: "User",
      resourceId: created.id,
      metadata: { email: created.email, role: created.role },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  });
}
