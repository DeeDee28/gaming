import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const rooms = sqliteTable('rooms', {
  code: text('code').primaryKey(),
  state: text('state').notNull(),
  hostToken: text('host_token').notNull(),
  guestToken: text('guest_token'),
  version: integer('version').notNull().default(0),
  expiresAt: integer('expires_at').notNull(),
});
