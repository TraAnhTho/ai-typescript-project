import { CreateButton } from "@/components/create-button";
import { EmptyState } from "@/components/empty-state";
import { ProductIllustration } from "@/components/product-illustration";
import { ProductList } from "@/components/product-list";
import { PageHeader } from "@/components/ui/page-header";
import { listProducts } from "@/lib/products";
import { requireUser } from "@/lib/session";

export default async function ProductsPage() {
  const user = await requireUser();
  const products = await listProducts(user.id);

  return (
    <>
      <PageHeader
        title="商品一覧"
        actions={products.length > 0 ? <CreateButton target="product" /> : undefined}
      />
      {products.length === 0 ? (
        <EmptyState
          illustration={
            <ProductIllustration kind="gift_box" color="cream" illustrationNo={1} size={56} />
          }
          message="まだ商品がありません。最初の商品を登録しましょう。"
        >
          <CreateButton target="product" />
        </EmptyState>
      ) : (
        <ProductList products={products} />
      )}
    </>
  );
}
