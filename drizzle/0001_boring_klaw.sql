CREATE TABLE `analysis_quota` (
	`day` text PRIMARY KEY NOT NULL,
	`used` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `round_analyses` (
	`key` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`response_id` text,
	`report` text,
	`started_at` integer NOT NULL,
	`next_poll_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
