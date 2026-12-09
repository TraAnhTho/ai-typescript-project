import { expect, test } from "@playwright/test";

// 発表で見せる流れ（今は、タスク 1 までの部分）:
// 新規登録 → 商品一覧（空） → 商品を登録 → 一覧の一番上に出る → ログアウト
// 流れが増えたら、このテストを長くする（E2E のテストは 1 本だけにする）。
test("登録して商品を 1 件登録すると、一覧の一番上に出る", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByRole("link", { name: "はじめての人は、登録へ" }).click();
  await page.getByLabel("名前").fill("E2E ユーザー");
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード（8文字以上）").fill("password-1234");
  await page.getByRole("button", { name: "登録する" }).click();

  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByRole("heading", { level: 1, name: "商品一覧" })).toBeVisible();
  await expect(page.getByText("まだ商品がありません。最初の商品を登録しましょう。")).toBeVisible();
  await expect(page).toHaveTitle("GiftCorner AI");

  await page.getByRole("button", { name: "商品を登録" }).click();
  const dialog = page.getByRole("dialog", { name: "商品を登録" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog.getByText("商品名を入れてください")).toBeVisible();

  await dialog.getByLabel(/商品名/).fill("ローズのせっけん");
  await dialog.getByLabel(/種類/).selectOption("bath_soap");
  await expect(dialog.getByTestId("kind-examples").getByRole("img")).toHaveCount(2);
  await dialog.getByText("ピンク", { exact: true }).click();
  await dialog.getByText("冬", { exact: true }).click();
  await dialog.getByRole("button", { name: "保存" }).click();

  await expect(dialog).toBeHidden();
  const firstRow = page.getByRole("row").nth(1);
  await expect(firstRow).toContainText("ローズのせっけん");
  await expect(firstRow).toContainText("バス・ソープ");
  await expect(firstRow).toContainText("ピンク");
  await expect(firstRow).toContainText("冬");
  await expect(firstRow.getByRole("img")).toBeVisible();

  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
