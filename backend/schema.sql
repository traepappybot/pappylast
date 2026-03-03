CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  telegram_id BIGINT UNIQUE NOT NULL,
  username TEXT,
  inviter_id INTEGER REFERENCES users(id),
  invite_link TEXT,
  pappy NUMERIC(12,6) DEFAULT 0,
  level INTEGER DEFAULT 0,
  last_message_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS referrals (
  id SERIAL PRIMARY KEY,
  inviter_id INTEGER REFERENCES users(id) NOT NULL,
  invitee_id INTEGER REFERENCES users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activities (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
