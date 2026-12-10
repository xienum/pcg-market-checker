# PCG Market Checker 認証セットアップ

## 認証仕様
- 利用者IDは初回入力後にブラウザへ保存し、次回から自動入力（同じブラウザ内）。
- 認証コードは n + 64桁のランダムな16進数 + n の合計66文字。
- サイトの「発行申込」「再発行」からDiscordチャンネルへ申込通知を送信。
- Discordの申込ボタンを、IDに紐付いたDiscordアカウント本人が押すとEphemeral（本人だけに見える応答）でコードを表示。
- コードは5分有効・1回限り。再発行で旧コードを無効化。誤入力5回で失効。申込間隔は30秒。
- Discord申込ボタンの有効期限は10分。
- セッション有効期間12時間。市場データはD1に保存し、認証済み /api/data から返します。

## Cloudflare設定
1. D1 pcg-market-auth に auth-worker/migrations/0002_discord_otp_requests.sql を適用。
   cd auth-worker && npx wrangler d1 migrations apply pcg-market-auth --remote
2. Worker Secretsを設定：
   - DISCORD_BOT_TOKEN：Discord Bot Token
   - DISCORD_PUBLIC_KEY：Discord Developer PortalのApplication Public Key（64桁hex）
   - OTP_PEPPER：十分に長いランダム値
   - INGEST_TOKEN：既存のデータ取り込み用トークン
3. Worker Variablesを設定：
   - ALLOWED_IDS：許可する利用者IDをカンマ区切り
   - DISCORD_CHANNEL_ID：発行申込通知を投稿するチャンネルID
4. Discord Botに、対象チャンネルのメッセージ送信等の必要な権限を付与。
5. Discord Developer Portal → General Information → Interactions Endpoint URL に
   https://pcg-auth-api.elite-hecuorx.workers.dev/discord/interactions
   を設定。保存時のPING検証が成功することを確認。
6. Workerをデプロイ。
7. GitHub Actions Secretsに既存の PCG_API_URL と PCG_INGEST_TOKEN を設定し、D1に初期市場データを投入。

## 利用フロー
1. サイトでIDを入力（初回のみ）。発行申込または再発行を押す。
2. Discordの指定チャンネルに投稿された申込メッセージを確認。
3. IDに紐付いたDiscordアカウントでボタンを押す。
4. BotのEphemeral応答に表示された66桁コードをサイトへ入力してログイン。

## 注意
- この実装では利用者IDとDiscordユーザーIDが同一であることを前提に、Discordの押下ユーザーIDと申込IDを照合します。IDが別形式の場合は、IDとDiscordユーザーIDの対応表を別途持たせる必要があります。
- コードそのものはD1に保存せず、Pepper付きSHA-256ハッシュのみ保存します。
- 公開サイトの価格表示・データ取得・管理機能には変更を加えていません。
