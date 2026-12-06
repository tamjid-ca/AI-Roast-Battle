import { handleApiError, ok } from "@/lib/api-response";
import { requireActiveSession } from "@/lib/auth-guards";
import { castVote } from "@/services/vote.service";
import { castVoteSchema } from "@/validators/voting";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession();
    const body: unknown = await request.json();
    const input = castVoteSchema.parse(body);
    const result = await castVote(session.userId, input);
    return ok(result, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
