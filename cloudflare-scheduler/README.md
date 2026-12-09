# Cloudflare scheduler

自動更新の定期実行は GitHub Actions の `.github/workflows/daily-price.yml` に一本化しています。

- GitHub Actions: 毎時10分 UTC（日本時間 毎時10分）
- Cloudflare D1: 価格取得後に `pcg-auth-api` の `/internal/data` へ自動同期
- GitHub Pages: 更新後に workflow_dispatch で公開処理を起動し、完了まで確認

この Worker は旧スケジューラーです。二重実行を避けるため Cron Trigger は設定していません。手動 `/trigger` 機能を使う場合のみデプロイしてください。

## Required secrets

Cloudflare Worker に次の Secret を設定してください。

- `GITHUB_TOKEN`: GitHub fine-grained personal access token。対象リポジトリを `xienum/pcg-market-checker` のみにし、Actions: Read and write を許可。
- `TRIGGER_SECRET`: 任意の十分長いランダム文字列。手動 `/trigger` 用。

Secret はリポジトリへ保存しないでください。

## Deploy

この Worker を手動トリガー用途で使う場合は、この `cloudflare-scheduler` ディレクトリを Cloudflare Workers としてデプロイします。

`GET /health` で Worker の稼働確認ができます。
`POST /trigger` は Authorization: Bearer <TRIGGER_SECRET> が必要です。
