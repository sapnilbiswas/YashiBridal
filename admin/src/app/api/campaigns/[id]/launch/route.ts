import { NextRequest, NextResponse } from "next/server";
import { launchCampaign } from "@repo/services";
import { invokeLambdaAsync } from "@repo/integrations";
import { runWorkerCycle } from "@repo/campaign-worker";
import { launchCampaignSchema } from "@repo/validators";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const { id } = await params;
    const body = launchCampaignSchema.parse(await req.json());
    const idempotencyKey = req.headers.get("x-idempotency-key") ?? undefined;
    const campaign = await launchCampaign(
      id,
      { dryRun: body.dryRun, idempotencyKey },
      user
    );

    if (!body.dryRun && campaign.status === "RUNNING") {
      const lambdaName = process.env.CAMPAIGN_WORKER_LAMBDA_NAME?.trim();
      if (lambdaName) {
        await invokeLambdaAsync({
          functionName: lambdaName,
          payload: {
            source: "admin-launch",
            campaignId: id,
            chainDepth: 0,
          },
        });
      } else if (process.env.NODE_ENV !== "production") {
        // Local development fallback when running without deployed AWS Lambda
        void runWorkerCycle({
          batchSize: Number(process.env.CAMPAIGN_BATCH_SIZE || 100),
          concurrency: Number(process.env.CAMPAIGN_CONCURRENCY || 5),
          maxBatchesPerInvocation: 5,
        }).catch(() => undefined);
      }
    }

    return NextResponse.json({ item: campaign });
  });
}
