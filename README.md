# GiftCorner AI

小さなギフトショップのスタッフが、季節やイベントごとのギフトコーナーの陳列を考えるためのアプリです。商品と陳列場所を登録すると、AI が陳列の案を 3 つ作り、実際の売場に近い 2D プレビューで見られます。気に入った案を保存して、置き場所を直したり、消したりできます。プレビューは参考表示です。

言語編（TypeScript React編）の課題で作るアプリです。

## できること

- 商品（種類・色・季節）と陳列場所（棚・テーブル・窓際）の登録、編集、削除
- テーマ、陳列場所、主役にする商品を選んで、AI で陳列の案を 3 つ作る（案 1〜3 をタブで切り替える）
- 1 案を選んで保存し、一覧と詳細で見る。詳細では、タイトル、メモ、商品の置き場所を直せる
- 陳列計画の削除

## デモの流れ

1. 新規登録してログインする（ログイン後は `/plans` が開く）
2. 「商品」で商品を数件、「陳列場所」で棚を 1 つ登録する
3. 「陳列計画を作る」で、テーマ、陳列場所、主役の商品（1〜2 件）を選び、「AI で 3 案を作る」を押す
4. タブ「案 1」「案 2」「案 3」で、プレビューと詳細を見比べる
5. 1 案の「この案を選ぶ」を押し、タイトルを入れて「保存」を押す。詳細の画面が開く
6. 詳細で商品を別の区画へ動かし、「保存」を押す。開き直しても同じ置き場所で出る
7. 「削除」を押して、「はい」を選ぶ。計画が消えて、一覧に戻る

`AI_MOCK=true` のときは、OpenAI を呼ばずに、決まった内容の 3 案が出ます。

## 使っている技術

| 役割             | 使っているもの                              |
| ---------------- | ------------------------------------------- |
| 画面とサーバー   | Next.js（App Router）                       |
| データベース     | Neon（PostgreSQL）＋ Prisma                 |
| ログイン         | Better Auth（メールアドレスとパスワード）   |
| AI               | OpenAI の API                               |
| テスト           | Vitest（ユニット・統合）、Playwright（E2E） |
| 型・リンタ・書式 | TypeScript、ESLint、Prettier                |

Node.js 22 以上が必要です（[Node.js の公式サイト](https://nodejs.org/)の LTS を入れる）。

Cursor に入れる拡張機能は、`.vscode/extensions.json` に一覧があります（ESLint・Path Intellisense・Prettier・Playwright・Prisma・Tailwind CSS IntelliSense）。

## ローカルで動かす

1. パッケージを入れる

   ```bash
   npm install
   ```

2. `.env.example` をコピーして `.env` を作り、Neon の開発用のブランチの接続文字列を入れる。`BETTER_AUTH_SECRET` には `npx auth@latest secret` で作った文字列を入れる
3. `.env.test.example` をコピーして `.env.test` を作り、Neon の `test` ブランチの接続文字列を入れる
4. Playwright のブラウザを入れる

   ```bash
   npx playwright install chromium
   ```

5. テーブルを作る（開発用と test の両方のブランチに）

   ```bash
   npm run db:migrate
   npm run db:test:migrate
   ```

6. チェックがすべて通ることを確かめる

   ```bash
   npm run check
   ```

7. 開発用のサーバーを起動して、http://localhost:3000 を開く

   ```bash
   npm run dev
   ```

`.env` と `.env.test` は Git に入れません（`.gitignore` 済み）。Cursor のエージェントにも読ませません（`.cursorignore` 済み）。

### AI の設定

- 本物の AI を使うとき: `.env` に `OPENAI_API_KEY` と `OPENAI_MODEL` を入れ、`AI_MOCK="false"` にする。
- 本物の AI を使わないとき: `.env` の `AI_MOCK` を `"true"` にする。OpenAI は呼ばれず、モックの 3 案が出ます。

### テストの実行（AI のモックを使う）

```bash
npm run check
npm run e2e
```

- `npm run check` は、リンタ・書式・型・ユニットテスト・統合テストを実行します。統合テストは Neon の `test` ブランチを使うので、`.env.test` が必要です。
- `npm run e2e` は、ポート 3100 に E2E 用のサーバーを自動で起動し、`AI_MOCK=true` と `.env.test` の `test` ブランチで動かします。本物の OpenAI は呼ばれません。ログインから、商品と陳列場所の登録、3 案の作成、保存、置き場所の編集、削除までを、1 本のテストで通して確かめます。幅 360px の確認も含みます。
- どのテストも、本物の OpenAI を呼びません。

## コマンド

| コマンド                  | すること                                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm run dev`             | 開発用のサーバーを起動する（http://localhost:3000）                                                             |
| `npm run check`           | リンタ・書式・型・ユニットテスト・統合テストをまとめて実行する                                                  |
| `npm run e2e`             | E2E テストを実行する（`AI_MOCK=true`、`test` ブランチ。マージの前に実行する）                                   |
| `npm run format`          | 書式を自動で直す                                                                                                |
| `npm run db:migrate`      | テーブルの変更を、開発用のブランチに反映し、`prisma generate` も実行する（そのあと `npm run dev` を起動し直す） |
| `npm run db:test:migrate` | テーブルの変更を、`test` ブランチに反映する                                                                     |

## フォルダの構成

| 場所                 | 中身                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `docs/`              | テーマ・要件・設計・タスク・レポート                                                                                   |
| `src/app/`           | 画面と API（`src/app/api/`）                                                                                           |
| `src/components/`    | 画面の部品。どの画面でも使う部品（ボタン・カード・入力欄など）は `ui/`、削除の確認は `confirm-delete.tsx`              |
| `src/lib/`           | データベースを使う、サーバー側の処理。ログインは `auth.ts`（Better Auth）と `session.ts`（ログインしている人を調べる） |
| `src/lib/ai/`        | OpenAI を使う処理（AI の機能ごとに1ファイル。プロンプトは `prompts/`、テスト用の決まった出力は `mocks/`）              |
| `prisma/`            | テーブルの定義とマイグレーション                                                                                       |
| `tests/integration/` | 統合テスト（Neon の `test` ブランチを使う）                                                                            |
| `e2e/`               | E2E テスト                                                                                                             |
| `.cursor/`           | ルール・サブエージェント・Skill（ハーネス）                                                                            |
