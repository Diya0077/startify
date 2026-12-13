import type { NextRequest } from "next/server";
import { connectDB } from "@/server/db/mongoose";
import { Business, Website } from "@/server/models";
import { handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const name = request.nextUrl.searchParams.get("name")?.trim() ?? "";
    const slug = request.nextUrl.searchParams.get("slug")?.trim().toLowerCase() ?? "";

    await connectDB();

    const [existingName, existingBusinessSlug, existingWebsiteSlug] = await Promise.all([
      name.length >= 2
        ? Business.findOne({ name: { $regex: `^${escapeRegex(name)}$`, $options: "i" } })
            .select("_id")
            .lean()
        : Promise.resolve(null),
      slug.length >= 2
        ? Business.findOne({ slug }).select("_id").lean()
        : Promise.resolve(null),
      slug.length >= 2
        ? Website.findOne({ slug }).select("_id").lean()
        : Promise.resolve(null),
    ]);

    return ok(
      {
        nameAvailable: !existingName,
        slugAvailable: !existingBusinessSlug && !existingWebsiteSlug,
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/workspaces/check-availability", requestId);
  }
}
