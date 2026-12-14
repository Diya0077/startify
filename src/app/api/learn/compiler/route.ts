import { z } from "zod";
import { getAuthenticatedSession } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { executeCodeWithSdk, getCompilerRuntimes } from "@/server/services/code-compiler.service";
import { assertLearnerHasTechnologyCourse } from "@/server/services/lms.service";

const executeSchema = z.object({
  language: z.string().trim().min(1).max(40),
  version: z.string().trim().max(40).optional(),
  code: z.string().min(1, "Source code cannot be empty").max(50000),
  filename: z.string().trim().max(80).optional(),
  stdin: z.string().max(10000).optional(),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      throw new AppError("UNAUTHORIZED", "Please sign in to access the code compiler.", 401);
    }
    await assertLearnerHasTechnologyCourse(session.userId);
    const runtimes = await getCompilerRuntimes();
    return ok({ runtimes }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/learn/compiler", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await getAuthenticatedSession();
    if (!session) {
      throw new AppError("UNAUTHORIZED", "Please sign in to execute code.", 401);
    }
    await assertLearnerHasTechnologyCourse(session.userId);

    const body = await request.json();
    const parsed = executeSchema.parse(body);
    const result = await executeCodeWithSdk(parsed);
    return ok({ result }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/learn/compiler", requestId);
  }
}
