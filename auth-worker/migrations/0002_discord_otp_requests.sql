CREATE TABLE IF NOT EXISTS otp_requests (
  request_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('request','reissue')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_otp_requests_user_created ON otp_requests(user_id, created_at);
