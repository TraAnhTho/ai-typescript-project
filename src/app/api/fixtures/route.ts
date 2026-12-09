import { errorResponse, invalidInput, readJson, unauthorized } from "@/lib/api-response";
import { FIXTURE_LIMIT_MESSAGE } from "@/lib/catalog";
import { createFixture, listFixtures } from "@/lib/fixtures";
import { getCurrentUser } from "@/lib/session";
import { fixtureInputSchema, toFieldErrors } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return Response.json({ fixtures: await listFixtures(user.id) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const parsed = fixtureInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidInput(toFieldErrors(parsed.error));

  const fixture = await createFixture(user.id, parsed.data);
  if (!fixture) return errorResponse(409, FIXTURE_LIMIT_MESSAGE);
  return Response.json(fixture, { status: 201 });
}
