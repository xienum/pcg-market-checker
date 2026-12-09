# PCG Market Checker 認証・非公開データ構成

## 本番構成

- 公開ページ: GitHub Pages
- 認証・データ配信: Cloudflare Worker `pcg-auth-api`
- データベース: Cloudflare D1 `pcg-market-auth`
- 価格データ: D1 の `market_data` に保存し、認証済み `GET /api/data` のみで返す
- 定期更新: GitHub Actions 毎時10分（UTC / 日本時間ともに毎時10分）
- 公開Pages成果物には `data.json` を含めない

## 認証仕様

- `ALLOWED_IDS`: 許可するDiscordユーザーIDをカンマ区切りで設定
- 6桁OTP、5分で失効、1回限り
- 再発行間隔30秒、誤入力5回で失効
- セッション有効期間12時間
- OTPはハッシュ化してD1へ保存し、Discord Webhookで本人へ送信
- セッショントークンはハッシュ化してD1へ保存
- 未認証の `/api/data` はHTTP 401で拒否
- 内部データ同期 `/internal/data` は `INGEST_TOKEN` 必須

## Cloudflare設定

D1:
- Database name: `pcg-market-auth`
- Database ID: `83656911-9eeb-4519-b59a-ffe6ecc782a7`
- Binding: `DB`

Migration:
```bash
cd auth-worker
npx wrangler d1 migrations apply pcg-market-auth --remote
```

Worker secrets:
- `DISCORD_WEBHOOK_URL`
- `OTP_PEPPER`
- `INGEST_TOKEN`

Worker variable:
- `ALLOWED_IDS`（許可するDiscordユーザーID）

デプロイ:
```bash
cd auth-worker
npx wrangler deploy
```

GitHub Actions Secrets:
- `PCG_API_URL` = `https://pcg-auth-api.elite-hecuorx.workers.dev`
- `PCG_INGEST_TOKEN` = Cloudflare Worker の `INGEST_TOKEN` と同じ値
- `DISCORD_WEBHOOK_URL`

## 重要な公開履歴について

現在の `main` とGitHub Pages成果物からは `data.json` を削除します。過去の公開コミットには旧 `data.json` が残るため、過去のデータまでGitHub上から除去するには、バックアップ後にGit履歴を書き換えてforce-pushする別作業が必要です。第三者が既に取得したコピーやキャッシュは回収できません。
