import { errorResponse, invalidInput, readJson, unauthorized } from "@/lib/api-response";
import { PRODUCT_LIMIT_MESSAGE } from "@/lib/catalog";
import { createProduct, listProducts } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import { productInputSchema, toFieldErrors } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return Response.json({ products: await listProducts(user.id) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const parsed = productInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidInput(toFieldErrors(parsed.error));

  const product = await createProduct(user.id, parsed.data);
  if (!product) return errorResponse(409, PRODUCT_LIMIT_MESSAGE);
  return Response.json(product, { status: 201 });
}
