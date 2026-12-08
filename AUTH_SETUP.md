# PCG Market Checker 認証セットアップ

- 認証IDはWorker変数 ALLOWED_IDS にカンマ区切りで登録（DiscordユーザーID等）。
- 1 IDにつき有効コード1つ。再発行で旧コード無効。6桁、5分、1回限り、誤入力5回で失効。発行間隔30秒。
- セッション有効期間12時間。市場データはD1に保存し、認証済み /api/data から返します。

## Cloudflare設定
1. D1 pcg-market-auth を作成し、auth-worker/wrangler.jsonc の database_id を置換。
2. cd auth-worker && npx wrangler d1 migrations apply pcg-market-auth --remote
3. Worker Secrets: DISCORD_WEBHOOK_URL, OTP_PEPPER, INGEST_TOKEN（十分に長いランダム値）。
4. Worker Variable: ALLOWED_IDS（許可IDをカンマ区切り）。
5. Workerをデプロイし、GitHub Actions Secretsに PCG_API_URL と PCG_INGEST_TOKEN を登録。
6. 初期データを /internal/data にPOSTしてD1へ投入。

## 注意
本番切替前にD1を作成し初期データを投入してください。現在の公開 data.json を先に削除すると旧サイトの表示が止まります。公開Git履歴の全体書き換えは、このGitHub API接続ではローカルgit-filter-repoとforce-pushを安全に実行できないため、バックアップ後に別途ローカル作業が必要です。第三者が既に取得したコピーやGitHub外のキャッシュは回収できません。
