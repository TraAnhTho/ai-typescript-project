import { invalidInput, notFoundResponse, readJson, unauthorized } from "@/lib/api-response";
import { deleteProduct, updateProduct } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import { parseId, productInputSchema, toFieldErrors } from "@/lib/validation";

type Context = RouteContext<"/api/products/[id]">;

// 直せるのは name、kind、color、season、note だけ。イラスト番号は、アプリが決める。
export async function PATCH(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (id === null) return notFoundResponse();

  const parsed = productInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidInput(toFieldErrors(parsed.error));

  const product = await updateProduct(user.id, id, parsed.data);
  if (!product) return notFoundResponse();
  return Response.json(product);
}

export async function DELETE(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (id === null) return notFoundResponse();

  const deleted = await deleteProduct(user.id, id);
  if (!deleted) return notFoundResponse();
  return new Response(null, { status: 204 });
}
