CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`state` text NOT NULL,
	`host_token` text NOT NULL,
	`guest_token` text,
	`version` integer DEFAULT 0 NOT NULL,
	`expires_at` integer NOT NULL
);
