import "dotenv/config"
import {pool} from "./pool"
import {logger} from "../logger"

const MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS default_preferences (
  notification_type VARCHAR(50) NOT NULL,
  channel VARCHAR(50) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY (notification_type, channel)
);

CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(50) NOT NULL,
  notification_type VARCHAR(50) NOT NULL,
  channel VARCHAR(50) NOT NULL,
  enabled BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, notification_type, channel)
);

CREATE TABLE IF NOT EXISTS user_quiet_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(50) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  timezone VARCHAR(50) NOT NULL DEFAULT 'UTC',
  notification_type VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_quiet_hours_unique
ON user_quiet_hours (user_id, COALESCE(notification_type, '__NULL__'));

CREATE TABLE IF NOT EXISTS global_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_type VARCHAR(50) NOT NULL,
  channel VARCHAR(50) NOT NULL,
  region VARCHAR(10) NOT NULL,
  allowed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (notification_type, channel, region)
);

INSERT INTO default_preferences (notification_type, channel, enabled) VALUES
  ('marketing_email', 'email', false),
  ('marketing_sms', 'sms', false),
  ('marketing_push', 'push', false),
  ('transactional_email', 'email', true),
  ('transactional_sms', 'sms', true),
  ('transactional_push', 'push', true)
ON CONFLICT DO NOTHING;

INSERT INTO global_policies (notification_type, channel, region, allowed) VALUES
  ('marketing_sms', 'sms', 'EU', false)
ON CONFLICT DO NOTHING;

INSERT INTO user_preferences (user_id, notification_type, channel, enabled) VALUES
  ('user-2', 'marketing_email', 'email', false)
ON CONFLICT DO NOTHING;

INSERT INTO user_quiet_hours (user_id, start_time, end_time, timezone) VALUES
  ('user-3', '22:00', '08:00', 'Europe/Berlin')
ON CONFLICT (user_id, COALESCE(notification_type, '__NULL__')) DO NOTHING;

INSERT INTO user_preferences (user_id, notification_type, channel, enabled) VALUES
  ('user-4', 'marketing_sms', 'sms', true)
ON CONFLICT DO NOTHING;
`

async function migrate(): Promise<void> {
    logger.info("Running migrations...")
    try {
        await pool.query(MIGRATION_SQL)
        logger.info("Migrations completed successfully")
    } catch (err) {
        logger.error({err}, "Migration failed")
        throw err
    } finally {
        await pool.end()
    }
}

migrate()
