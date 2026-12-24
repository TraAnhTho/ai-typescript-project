import { expect, test, type Locator, type Page } from "@playwright/test";

// docs/requirements.md の案内文（src/lib/catalog.ts の PREVIEW_NOTICE と同じ）
const PREVIEW_NOTICE =
  "プレビューは、完成のイメージを見るための参考です。実際の大きさ、明るさ、仕上がりと同じになるとは限りません。";

// 幅 360px で、1 列のまま（横にスクロールしない）で、見えているボタン・リンクのボタン・入力欄が 44px 以上あることを確かめる。
// 確かめたあと、幅をもとに戻す。
async function expectMobileLayout(page: Page, screen: string) {
  const original = page.viewportSize() ?? { width: 1280, height: 800 };
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(100);
  const result = await page.evaluate(() => {
    const small: string[] = [];
    const nodes = document.querySelectorAll<HTMLElement>(
      "button, a, input, select, textarea, [role='tab']",
    );
    for (const node of nodes) {
      if (node instanceof HTMLInputElement && ["checkbox", "radio", "hidden"].includes(node.type)) {
        // チェックやラジオは、44px 以上のラベルの中にある
        const label = node.closest("label");
        const height = label?.getBoundingClientRect().height ?? 0;
        if (height < 43.5 && node.getBoundingClientRect().height < 43.5) {
          if (node.offsetParent !== null)
            small.push(`${node.type} ${node.name || node.id}: ${height}`);
        }
        continue;
      }
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      if (style.display === "none" || style.visibility === "hidden" || rect.width === 0) continue;
      if (node.closest("[aria-hidden='true']") || node.classList.contains("sr-only")) continue;
      if (rect.height < 43.5) {
        small.push(
          `${node.tagName.toLowerCase()} "${(node.textContent || node.getAttribute("aria-label") || node.id).trim().slice(0, 30)}": ${rect.height}`,
        );
      }
    }
    return { scrollWidth: document.documentElement.scrollWidth, small };
  });
  expect(result.scrollWidth, `${screen}: 横にスクロールしない`).toBe(360);
  expect(result.small, `${screen}: 高さ 44px 未満の部品`).toEqual([]);
  await page.setViewportSize(original);
}

// 発表で見せる流れ（タスク 1〜3）:
// 新規登録 → 陳列計画の一覧（空） → 商品一覧（空） → 商品を登録 → 一覧の一番上に出る
// → 陳列場所一覧（空） → 陳列場所を登録 → 一覧に出る → 3 案を切り替える
// → 陳列の希望を入れてバレンタインで作り直す（背景の飾り・主役の印）
// → 1 案を選ぶ（タイトルが空だと保存されない・移動の確認） → 保存 → 詳細 → 一覧 → ログアウト
// → 使われている陳列場所の 409 → 商品の編集と削除（主役の商品なし） → 陳列計画の削除 → 陳列場所の削除
// 流れが増えたら、このテストを長くする（E2E のテストは 1 本だけにする）。
// テストで作るデータの名前は「E2Eテスト」で始める（メールは e2e-...@example.com）。
test("商品と陳列場所を登録し、AI の 3 案をスタジオで見る", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expectMobileLayout(page, "/login");
  await page.goto("/plans");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/plans/1");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByRole("link", { name: "はじめての人は、登録へ" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expectMobileLayout(page, "/signup");
  await page.getByLabel("名前").fill("E2E ユーザー");
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード（8文字以上）").fill("password-1234");
  await page.getByRole("button", { name: "登録する" }).click();

  // 登録のあとは、陳列計画の一覧（まだ空）が開く
  await expect(page).toHaveURL(/\/plans$/);
  await expect(page.getByRole("heading", { level: 1, name: "陳列計画" })).toBeVisible();
  await expect(page.getByText("まだ陳列計画がありません。")).toBeVisible();
  await expect(page.getByRole("link", { name: "新しい陳列計画を作る" })).toHaveAttribute(
    "href",
    "/plans/new",
  );
  await expectMobileLayout(page, "/plans（空）");

  await page.getByRole("link", { name: "商品一覧", exact: true }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByRole("heading", { level: 1, name: "商品一覧" })).toBeVisible();
  await expect(page.getByText("まだ商品がありません。最初の商品を登録しましょう。")).toBeVisible();
  await expect(page).toHaveTitle("GiftCorner AI");

  await page.getByRole("button", { name: "商品を登録" }).click();
  const dialog = page.getByRole("dialog", { name: "商品を登録" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog.getByText("商品名を入れてください")).toBeVisible();
  await expectMobileLayout(page, "/products（登録フォーム）");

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
  await expectMobileLayout(page, "/products（一覧）");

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
  await expectMobileLayout(page, "/fixtures（登録フォーム）");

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
  await expectMobileLayout(page, "/fixtures（一覧）");

  // 開き直しても、商品と陳列場所が残っている
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "E2Eテスト 入口の棚" })).toHaveCount(1);
  await page.getByRole("link", { name: "商品一覧" }).click();
  await expect(page.getByRole("row").nth(1)).toContainText("E2Eテスト せっけん");

  // 陳列案を作る（AI_MOCK=true）: スタジオを切り替えると配置と詳細が変わる
  await page.getByRole("link", { name: "陳列案を作る" }).click();
  await expect(page).toHaveURL(/\/plans\/new$/);
  await expect(page.getByRole("heading", { level: 1, name: "陳列計画の作成" })).toBeVisible();
  // 「陳列計画」は一覧のメニュー。作成の画面では光らない
  await expect(page.getByRole("link", { name: "陳列案を作る" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("link", { name: "陳列計画", exact: true })).not.toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.getByLabel(/テーマ/).fill("クリスマス");
  await page.getByText("冬", { exact: true }).click();
  await expect(page.getByRole("button", { name: "AI で 3 案を作る" })).toBeDisabled();
  await page.getByText("E2Eテスト せっけん", { exact: true }).click();
  await expectMobileLayout(page, "/plans/new（入力）");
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
    await expect(preview.locator(`[data-seasonal-decor="${decor}"]`)).toBeVisible();
    await expect(preview.locator(`[data-backdrop="${backdrop}"]`)).toBeVisible();
    // 主役 1 件だけを選んだので、置くのはその商品だけ。区画 9 個（2 段 × 4 + 床 1）の 30〜50% = 3〜4 個
    const items = preview.locator("g[data-zone]");
    const placed = await items.count();
    expect(placed).toBeGreaterThanOrEqual(3);
    expect(placed).toBeLessThanOrEqual(4);
    positions.add(
      (
        await items.evaluateAll((nodes) =>
          nodes.map(
            (n) =>
              `${n.getAttribute("data-zone")}${n.getAttribute("data-tier") ?? ""}/${n.getAttribute("data-slot")}`,
          ),
        )
      ).join(","),
    );
    // 飾りは 3〜6 個（空き区画に置く小さな置き物を含む）
    const decorationCount = await preview.locator("[data-decoration]").count();
    expect(decorationCount).toBeGreaterThanOrEqual(3);
    expect(decorationCount).toBeLessThanOrEqual(6);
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
    const shown = await preview.locator("g[data-zone]").count();
    expect(shown).toBeGreaterThanOrEqual(3);
    expect(shown).toBeLessThanOrEqual(4);
    await expect(preview.locator("g[data-main]")).toHaveCount(shown);
    await expect(preview.locator("g[data-featured]")).toHaveCount(shown);
    await expect(page.getByRole("tabpanel")).toContainText(label);
    await expect(page.getByRole("tabpanel")).toContainText("陳列の希望");
    await expect(page.getByRole("tabpanel")).toContainText("E2Eテスト せっけん");
  }
  expect(generations).toBe(2);

  // プレビューは参考表示であるという案内が、スタジオに出る
  await expect(page.getByRole("tabpanel")).toBeVisible();
  await expect(page.getByText(PREVIEW_NOTICE)).toBeVisible();
  await expectMobileLayout(page, "/plans/new（スタジオ）");

  // 案 2 を選ぶ: タイトルが空だと、赤い文字の理由が出て、保存されない
  await page.getByRole("tab", { name: "案 2", exact: true }).click();
  const decorationsOf = (preview: Locator) =>
    preview
      .locator("[data-decoration]")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-decoration")).sort());
  const chosenDecorations = await decorationsOf(
    page.getByRole("img", { name: /^案 2 のプレビュー/ }),
  );
  expect(chosenDecorations.length).toBeGreaterThan(0);
  const placedCount = await page
    .getByRole("img", { name: /^案 2 のプレビュー/ })
    .locator("g[data-zone]")
    .count();
  const panel = page.getByRole("tabpanel");
  await panel.getByRole("button", { name: "この案を選ぶ" }).click();
  await panel.getByRole("button", { name: "保存" }).click();
  await expect(panel.getByText("タイトルを入れてください")).toBeVisible();
  await expect(page).toHaveURL(/\/plans\/new$/);
  await expectMobileLayout(page, "/plans/new（保存の欄）");

  // 保存していない案があるまま、アプリの中のリンクを押すと、確認が出る。「いいえ」でとどまる
  await page.getByRole("link", { name: "商品一覧", exact: true }).click();
  const leave = page.getByRole("dialog");
  await expect(leave).toContainText("保存していない案は消えます。移動しますか？");
  await leave.getByRole("button", { name: "いいえ" }).click();
  await expect(leave).toBeHidden();
  await expect(page).toHaveURL(/\/plans\/new$/);
  await expect(page.getByRole("tab")).toHaveCount(3);

  // タイトルを入れて保存する。保存したあとの移動では、確認が出ない
  const title = "E2Eテスト バレンタインの棚";
  await panel.getByLabel(/タイトル/).fill(title);
  await panel.getByLabel("メモ").fill("E2Eテスト用のメモ");
  let saves = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/plans") saves++;
  });
  await panel.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(/\/plans\/\d+$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(saves).toBe(1);

  // 詳細: 選んだ案の内容が出る（見るだけ）
  const detailUrl = page.url();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  const main = page.getByRole("main");
  await expect(main).toContainText("バレンタイン");
  await expect(main).toContainText("E2Eテスト 入口の棚（棚）");
  await expect(main).toContainText("E2Eテスト用のメモ");
  await expect(main).toContainText(/\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}/);
  await expect(main.getByText("主役の商品").locator("..")).toContainText("E2Eテスト せっけん");
  await expect(main).not.toContainText("主役の商品なし");
  await expect(main).toContainText(PREVIEW_NOTICE);
  const detailPreview = page.getByRole("img", { name: new RegExp(`^${title}のプレビュー`) });
  await expect(detailPreview.locator("g[data-zone]")).toHaveCount(placedCount);
  expect(await decorationsOf(detailPreview)).toEqual(chosenDecorations);
  const labels: Record<string, string> = {
    flowers: "花",
    shelf_liner: "棚のしき紙",
    table_runner: "テーブルランナー",
    string_lights: "ライト",
    lamp: "小さなランプ",
    plant: "小さな植物",
    frame: "小さな写真立て",
    basket: "かご",
    ribbon: "リボン",
  };
  for (const key of chosenDecorations) {
    await expect(main.getByText("飾り", { exact: true }).locator("..")).toContainText(labels[key!]);
  }
  // 飾りは、見るだけ（直す欄がない）。区画のボタンは、壁 2 + 2 段 × 4 + 床 1 = 11 個
  await expect(main.getByRole("button", { name: /番目：/ })).toHaveCount(11);

  // 一覧: 保存した 1 件だけが出る。行を押すと詳細が開く。選ばなかった 2 案は出ない
  await page.getByRole("link", { name: "陳列計画", exact: true }).click();
  await expect(page).toHaveURL(/\/plans$/);
  await expect(page.getByRole("heading", { level: 1, name: "陳列計画" })).toBeVisible();
  const rows = main.getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(title);
  await expect(rows.first()).toContainText("バレンタイン");
  await expect(rows.first()).toContainText("E2Eテスト 入口の棚");
  await expect(rows.first()).toContainText(/\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}/);
  await expect(rows.first().getByRole("img").locator("g[data-zone]")).toHaveCount(placedCount);
  await expectMobileLayout(page, "/plans（一覧）");
  await rows.first().getByRole("link").click();
  await expect(page).toHaveURL(detailUrl);
  await expectMobileLayout(page, "/plans/[id]（詳細）");

  // 編集: 商品のボタンを選んで空の区画をタップすると、プレビューがその場で変わる。保存しないで離れると残らない
  const cellButtons = main.getByRole("button", { name: /番目：/ });
  const zones = page.getByRole("img", { name: new RegExp(`のプレビュー`) }).locator("g[data-zone]");
  const labelsWhere = (filled: boolean) =>
    cellButtons.evaluateAll(
      (nodes, wantFilled) =>
        nodes
          .map((n) => n.getAttribute("aria-label") ?? "")
          .filter((label) => label.endsWith("：空") !== wantFilled)
          .map((label) => label.split("：")[0]),
      filled,
    );
  const cellOf = (label: string) => main.getByRole("button", { name: new RegExp(`^${label}：`) });
  const brushButton = main.getByRole("button", { name: "E2Eテスト せっけんを置く" });
  await expect(zones).toHaveCount(placedCount);
  // 商品のボタンは、この計画の商品だけ（せっけん 1 つと「空にする」）
  await expect(main.getByRole("button", { name: /を置く$/ })).toHaveCount(1);
  await brushButton.click();
  await cellOf((await labelsWhere(false))[0]).click();
  await expect(zones).toHaveCount(placedCount + 1);
  await page.goto(detailUrl);
  await expect(zones).toHaveCount(placedCount);

  // 商品を別の区画へ動かす（商品のある区画をタップして、空の区画をタップする）: プレビューの位置が変わる
  const positionOf = async () =>
    `${await zones.first().getAttribute("data-zone")}/${await zones.first().getAttribute("data-tier")}/${await zones.first().getAttribute("data-slot")}`;
  const before = await positionOf();
  const [from] = await labelsWhere(true);
  const [to] = await labelsWhere(false);
  await cellOf(from).click();
  await cellOf(to).click();
  await expect(zones).toHaveCount(placedCount);
  await expect(cellOf(from)).toHaveAttribute("aria-label", `${from}：空`);
  expect(await positionOf()).not.toBe(before);
  const moved = await positionOf();
  await expect(main.getByRole("button", { name: "置き場所をもとに戻す" })).toBeVisible();

  // 「空にする」で消し、別の空の区画に置いて、1 つ増やす
  const emptyLabels = await labelsWhere(false);
  await brushButton.click();
  await cellOf(emptyLabels[emptyLabels.length - 1]).click();
  await expect(zones).toHaveCount(placedCount + 1);
  const editedTitle = "E2Eテスト 直したタイトル";
  await main.getByRole("textbox", { name: /^タイトル/ }).fill(editedTitle);
  await main.getByLabel("メモ").fill("E2Eテスト 直したメモ");
  await main.getByRole("button", { name: "保存", exact: true }).click();
  await expect(main.getByText("保存しました。")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: editedTitle })).toBeVisible();
  await page.reload();
  await expect(zones).toHaveCount(placedCount + 1);
  // 開き直しても、動かした先の区画にある（もとの区画は空）
  await expect(cellOf(to)).not.toHaveAttribute("aria-label", `${to}：空`);
  await expect(cellOf(from)).toHaveAttribute("aria-label", `${from}：空`);
  expect(moved).not.toBe(before);
  await expect(main.getByRole("textbox", { name: /^タイトル/ })).toHaveValue(editedTitle);
  await expect(main.getByLabel("メモ")).toHaveValue("E2Eテスト 直したメモ");
  expect(await decorationsOf(page.getByRole("img", { name: /のプレビュー/ }))).toEqual(
    chosenDecorations,
  );
  await page.getByRole("link", { name: "陳列計画", exact: true }).click();
  await expect(main.getByRole("listitem").first()).toContainText(editedTitle);
  await page.goto(detailUrl);

  // 主役の商品を、すべての区画から外して保存する → 「主役の商品なし」。そのあとも直せる
  await main.getByRole("button", { name: "空にする" }).click();
  for (const label of await labelsWhere(true)) await cellOf(label).click();
  await expect(zones).toHaveCount(0);
  await main.getByRole("button", { name: "保存", exact: true }).click();
  await expect(main.getByText("保存しました。")).toBeVisible();
  await page.reload();
  await expect(main.getByText("主役の商品").locator("..")).toContainText("主役の商品なし");
  await main.getByRole("textbox", { name: /^タイトル/ }).fill("E2Eテスト 主役なし");
  // 計画に置いてある商品がなくなったので、商品のボタンは、登録商品すべてから選べる
  await main.getByRole("button", { name: "E2Eテスト せっけんを置く" }).click();
  await cellOf((await labelsWhere(false))[0]).click();
  await main.getByRole("button", { name: "保存", exact: true }).click();
  await expect(main.getByText("保存しました。")).toBeVisible();
  await page.reload();
  await expect(main.getByText("主役の商品").locator("..")).toContainText("E2Eテスト せっけん");
  // 使われている陳列場所: 種類・数を減らす・削除は、赤い文字の理由が出て、変わらない。名前・メモ・数を増やすことはできる
  await page.getByRole("link", { name: "陳列場所一覧" }).click();
  const usedFixture = page.getByRole("listitem").filter({ hasText: "E2Eテスト 入口の棚" });
  await usedFixture.getByRole("button", { name: "E2Eテスト 入口の棚を編集" }).click();
  const editFixture = page.getByRole("dialog", { name: "陳列場所を編集" });
  await expect(editFixture.getByLabel(/^名前/)).toHaveValue("E2Eテスト 入口の棚");
  await editFixture.getByLabel(/種類/).selectOption("window");
  await editFixture.getByRole("button", { name: "保存" }).click();
  await expect(editFixture.getByText("種類を変えられません")).toBeVisible();
  await editFixture.getByLabel(/種類/).selectOption("shelf");
  await editFixture.getByLabel(/^1 段の区画の数/).selectOption("3");
  await editFixture.getByRole("button", { name: "保存" }).click();
  await expect(editFixture.getByText("減らせません")).toBeVisible();
  await editFixture.getByLabel(/^1 段の区画の数/).selectOption("5");
  await editFixture.getByLabel(/^場所のメモ/).fill("E2Eテスト 直した場所のメモ");
  await editFixture.getByRole("button", { name: "保存" }).click();
  await expect(editFixture).toBeHidden();
  await expect(usedFixture).toContainText("2 段 × 1 段に 5 区画");
  await expect(usedFixture).toContainText("E2Eテスト 直した場所のメモ");
  await usedFixture.getByRole("button", { name: "削除する" }).click();
  await usedFixture.getByRole("button", { name: "はい" }).click();
  await expect(usedFixture.getByText("削除できません")).toBeVisible();
  await expect(usedFixture).toHaveCount(1);

  // 商品の編集: 直すと一覧に出る。削除は「いいえ」では変わらず、「はい」で消える（計画で使われていても消せる）
  await page.getByRole("link", { name: "商品一覧", exact: true }).click();
  const productRow = page.getByRole("row").filter({ hasText: "E2Eテスト せっけん" });
  await productRow.getByRole("button", { name: "E2Eテスト せっけんを編集" }).click();
  const editProduct = page.getByRole("dialog", { name: "商品を編集" });
  await expect(editProduct.getByLabel(/商品名/)).toHaveValue("E2Eテスト せっけん");
  await editProduct.getByLabel(/商品名/).fill("E2Eテスト 直したせっけん");
  await editProduct.getByText("青", { exact: true }).click();
  await editProduct.getByRole("button", { name: "保存" }).click();
  await expect(editProduct).toBeHidden();
  const editedRow = page.getByRole("row").filter({ hasText: "E2Eテスト 直したせっけん" });
  await expect(editedRow).toContainText("バス・ソープ");
  await expect(editedRow).toContainText("青");
  await editedRow.getByRole("button", { name: "削除する" }).click();
  await editedRow.getByRole("button", { name: "いいえ" }).click();
  await expect(editedRow).toHaveCount(1);
  await editedRow.getByRole("button", { name: "削除する" }).click();
  await editedRow.getByRole("button", { name: "はい" }).click();
  await expect(page.getByText("まだ商品がありません。最初の商品を登録しましょう。")).toBeVisible();

  // 消した商品の区画は空で、主役の欄は「主役の商品なし」。そのあとも保存できる
  await page.goto(detailUrl);
  await expect(zones).toHaveCount(0);
  await expect(main.getByText("主役の商品").locator("..")).toContainText("主役の商品なし");
  await main.getByRole("textbox", { name: /^タイトル/ }).fill("E2Eテスト 商品を消したあと");
  await main.getByRole("button", { name: "保存", exact: true }).click();
  await expect(main.getByText("保存しました。")).toBeVisible();

  // 削除: 「いいえ」では何も変わらない。「はい」で消えて、一覧に戻る
  await main.getByRole("button", { name: "削除する" }).click();
  await expect(main.getByText("削除しますか？")).toBeVisible();
  await main.getByRole("button", { name: "いいえ" }).click();
  await expect(main.getByText("削除しますか？")).toHaveCount(0);
  await expect(page).toHaveURL(detailUrl);
  await main.getByRole("button", { name: "削除する" }).click();
  await main.getByRole("button", { name: "はい" }).click();
  await expect(page).toHaveURL(/\/plans$/);
  await expect(page.getByText("まだ陳列計画がありません。")).toBeVisible();
  await page.goto(detailUrl);
  await expect(page.getByRole("heading", { level: 1, name: "見つかりません" })).toBeVisible();

  // 存在しない番号は「見つかりません」。ログインしている人が / を開くと、一覧が開く
  await page.goto("/plans/2147483000");
  await expect(page.getByRole("heading", { level: 1, name: "見つかりません" })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/plans$/);

  // 陳列計画を消したあとは、陳列場所も消せる（使われていないので）
  await page.getByRole("link", { name: "陳列場所一覧" }).click();
  const lastFixture = page.getByRole("listitem").filter({ hasText: "E2Eテスト 入口の棚" });
  await lastFixture.getByRole("button", { name: "削除する" }).click();
  await lastFixture.getByRole("button", { name: "はい" }).click();
  await expect(
    page.getByText("まだ陳列場所がありません。最初の陳列場所を登録しましょう。"),
  ).toBeVisible();

  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
