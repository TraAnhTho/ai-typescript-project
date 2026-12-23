import {
  errorResponse,
  invalidInput,
  notFoundResponse,
  readJson,
  unauthorized,
} from "@/lib/api-response";
import { FIXTURE_IN_USE_DELETE_MESSAGE } from "@/lib/catalog";
import { deleteFixture, updateFixture } from "@/lib/fixtures";
import { getCurrentUser } from "@/lib/session";
import { fixtureInputSchema, parseId, toFieldErrors } from "@/lib/validation";

type Context = RouteContext<"/api/fixtures/[id]">;

// 入力の検査は、登録（POST）と同じ。そのあとで、保存した陳列計画で使われているかを確かめる。
export async function PATCH(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (id === null) return notFoundResponse();

  const parsed = fixtureInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidInput(toFieldErrors(parsed.error));

  const result = await updateFixture(user.id, id, parsed.data);
  if (result.status === "not_found") return notFoundResponse();
  if (result.status === "in_use") return errorResponse(409, result.message);
  return Response.json(result.fixture);
}

export async function DELETE(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (id === null) return notFoundResponse();

  const result = await deleteFixture(user.id, id);
  if (result === "not_found") return notFoundResponse();
  if (result === "in_use") return errorResponse(409, FIXTURE_IN_USE_DELETE_MESSAGE);
  return new Response(null, { status: 204 });
}
