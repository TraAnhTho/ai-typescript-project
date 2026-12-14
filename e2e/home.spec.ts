import { expect, test } from "@playwright/test";

// 発表で見せる流れ（タスク 1・2）:
// 新規登録 → 商品一覧（空） → 商品を登録 → 一覧の一番上に出る
// → 陳列場所一覧（空） → 陳列場所を登録 → 一覧に出る → 3 案を切り替える
// → 陳列の希望を入れてバレンタインで作り直す（背景の飾り・主役の印） → ログアウト
// 流れが増えたら、このテストを長くする（E2E のテストは 1 本だけにする）。
// テストで作るデータの名前は「E2Eテスト」で始める（メールは e2e-...@example.com）。
test("商品と陳列場所を登録し、AI の 3 案をスタジオで見る", async ({ page }) => {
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

  await dialog.getByLabel(/商品名/).fill("E2Eテスト せっけん");
  await dialog.getByLabel(/種類/).selectOption("bath_soap");
  await expect(dialog.getByTestId("kind-examples").getByRole("img")).toHaveCount(2);
  await dialog.getByText("ピンク", { exact: true }).click();
  await dialog.getByText("冬", { exact: true }).click();
  await dialog.getByRole("button", { name: "保存" }).click();

  await expect(dialog).toBeHidden();
  const firstRow = page.getByRole("row").nth(1);
  await expect(firstRow).toContainText("E2Eテスト せっけん");
  await expect(firstRow).toContainText("バス・ソープ");
  await expect(firstRow).toContainText("ピンク");
  await expect(firstRow).toContainText("冬");
  await expect(firstRow.getByRole("img")).toBeVisible();

  await page.getByRole("link", { name: "陳列場所一覧" }).click();
  await expect(page).toHaveURL(/\/fixtures$/);
  await expect(page.getByRole("heading", { level: 1, name: "陳列場所一覧" })).toBeVisible();
  await expect(
    page.getByText("まだ陳列場所がありません。最初の陳列場所を登録しましょう。"),
  ).toBeVisible();

  await page.getByRole("button", { name: "陳列場所を登録" }).click();
  const fixtureDialog = page.getByRole("dialog", { name: "陳列場所を登録" });
  await expect(fixtureDialog).toBeVisible();

  await fixtureDialog.getByRole("button", { name: "保存" }).click();
  await expect(fixtureDialog.getByText("名前を入れてください")).toBeVisible();

  // テーブルのときは、段の数が 1 のまま変えられない
  await fixtureDialog.getByLabel(/種類/).selectOption("table");
  await expect(fixtureDialog.getByLabel(/^段の数/)).toBeDisabled();
  await expect(fixtureDialog.getByLabel(/^段の数/)).toHaveValue("1");
  await fixtureDialog.getByLabel(/種類/).selectOption("shelf");
  await expect(fixtureDialog.getByLabel(/^段の数/)).toBeEnabled();

  await fixtureDialog.getByLabel(/^名前/).fill("E2Eテスト 入口の棚");
  await fixtureDialog.getByLabel(/^段の数/).selectOption("2");
  await fixtureDialog.getByLabel(/^1 段の区画の数/).selectOption("4");
  await fixtureDialog.getByLabel(/^壁の区画の数/).selectOption("2");
  await fixtureDialog.getByLabel(/^床の区画の数/).selectOption("1");
  await fixtureDialog.getByLabel(/^場所のメモ/).fill("E2Eテスト用のメモ");
  await fixtureDialog.getByRole("button", { name: "保存" }).click();

  await expect(fixtureDialog).toBeHidden();
  const fixtureCard = page.getByRole("listitem").filter({ hasText: "E2Eテスト 入口の棚" });
  await expect(fixtureCard).toHaveCount(1);
  await expect(fixtureCard).toContainText("棚");
  await expect(fixtureCard).toContainText("2 段 × 1 段に 4 区画");
  await expect(fixtureCard).toContainText("壁の区画 2・床の区画 1");
  await expect(fixtureCard).toContainText("E2Eテスト用のメモ");
  await expect(fixtureCard.getByRole("img")).toBeVisible();

  // 開き直しても、商品と陳列場所が残っている
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "E2Eテスト 入口の棚" })).toHaveCount(1);
  await page.getByRole("link", { name: "商品一覧" }).click();
  await expect(page.getByRole("row").nth(1)).toContainText("E2Eテスト せっけん");

  // 陳列案を作る（AI_MOCK=true）: スタジオを切り替えると配置と詳細が変わる
  await page.getByRole("link", { name: "陳列案を作る" }).click();
  await expect(page).toHaveURL(/\/plans\/new$/);
  await expect(page.getByRole("heading", { level: 1, name: "陳列計画の作成" })).toBeVisible();
  await page.getByLabel(/テーマ/).fill("クリスマス");
  await page.getByText("冬", { exact: true }).click();
  await expect(page.getByRole("button", { name: "AI で 3 案を作る" })).toBeDisabled();
  await page.getByText("E2Eテスト せっけん", { exact: true }).click();
  let generations = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/plans/generate") {
      generations++;
    }
  });
  await page.getByRole("button", { name: "AI で 3 案を作る" }).click();
  await expect(page.getByRole("tab")).toHaveCount(3);
  const positions = new Set<string>();
  const scenes = [
    ["tree-and-plaid", "wallpaper", "ツリー・赤いチェックのラグ"],
    ["evergreens", "wood-panel", "小さな針葉樹・枝のガーランド"],
    ["snow-and-wreath", "arched-wall", "雪の結晶・白金のリース"],
  ];
  for (const [i, [decor, backdrop, label]] of scenes.entries()) {
    const n = i + 1;
    await page.getByRole("tab", { name: `案 ${n}`, exact: true }).click();
    const preview = page.getByRole("img", { name: new RegExp(`^案 ${n} のプレビュー`) });
    await expect(preview).toBeVisible();
    await expect(preview.locator("g[data-zone]")).toHaveCount(1);
    await expect(preview.locator(`[data-seasonal-decor="${decor}"]`)).toBeVisible();
    await expect(preview.locator(`[data-backdrop="${backdrop}"]`)).toBeVisible();
    const item = preview.locator("g[data-zone]");
    positions.add(
      `${await item.getAttribute("data-tier")}/${await item.getAttribute("data-slot")}`,
    );
    await expect(page.getByRole("tabpanel")).toContainText("E2Eテスト せっけん");
    await expect(page.getByRole("tabpanel")).toContainText("一番の主役");
    await expect(page.getByRole("tabpanel")).toContainText(label);
  }
  expect(positions.size).toBe(3);
  expect(generations).toBe(1);

  // 陳列の希望を入れて、バレンタインでもう一度作る: 背景の飾りが案ごとに変わり、主役に印が付く
  await page.getByLabel(/テーマ/).fill("バレンタイン");
  const request = "せっけんを中央に置き、ピンクの飾りを使ってください";
  await page.getByLabel("陳列の希望").fill(request);
  const second = page.waitForRequest(
    (r) => r.method() === "POST" && new URL(r.url()).pathname === "/api/plans/generate",
  );
  await page.getByRole("button", { name: "AI で 3 案を作る" }).click();
  expect((await second).postDataJSON().displayRequest).toBe(request);
  const valentine = [
    ["heart-garland", "ハートのガーランド"],
    ["ribbon-bow", "大きなリボン"],
    ["petals", "舞い散る花びら"],
  ];
  for (const [i, [decor, label]] of valentine.entries()) {
    const n = i + 1;
    await page.getByRole("tab", { name: `案 ${n}`, exact: true }).click();
    const preview = page.getByRole("img", { name: new RegExp(`^案 ${n} のプレビュー`) });
    await expect(preview.locator(`[data-seasonal-decor="${decor}"]`)).toBeVisible();
    await expect(preview.locator("g[data-zone]")).toHaveCount(1);
    await expect(preview.locator("g[data-main]")).toHaveCount(1);
    await expect(preview.locator("g[data-featured]")).toHaveCount(1);
    await expect(page.getByRole("tabpanel")).toContainText(label);
    await expect(page.getByRole("tabpanel")).toContainText("陳列の希望");
    await expect(page.getByRole("tabpanel")).toContainText("E2Eテスト せっけん");
  }
  expect(generations).toBe(2);

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByRole("tabpanel")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
