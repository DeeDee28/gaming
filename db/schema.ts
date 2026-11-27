import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const rooms = sqliteTable('rooms', {
  code: text('code').primaryKey(),
  state: text('state').notNull(),
  hostToken: text('host_token').notNull(),
  guestToken: text('guest_token'),
  version: integer('version').notNull().default(0),
  expiresAt: integer('expires_at').notNull(),
});

export const roundAnalyses = sqliteTable('round_analyses', {
  key: text('key').primaryKey(),
  status: text('status').notNull(),
  responseId: text('response_id'),
  report: text('report'),
  startedAt: integer('started_at').notNull(),
  nextPollAt: integer('next_poll_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
});

export const analysisQuota = sqliteTable('analysis_quota', {
  day: text('day').primaryKey(),
  used: integer('used').notNull(),
});
