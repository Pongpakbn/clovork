PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`task_id` text,
	`type` text NOT NULL,
	`duration_minutes` integer NOT NULL,
	`started_at` integer NOT NULL,
	`completed_at` integer,
	`completed` integer DEFAULT false NOT NULL,
	`note` text,
	`mood` text,
	`tag_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE SET NULL,
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_sessions`("id", "user_id", "task_id", "type", "duration_minutes", "started_at", "completed_at", "completed", "note", "mood", "tag_id") SELECT "id", "user_id", "task_id", "type", "duration_minutes", "started_at", "completed_at", "completed", "note", "mood", "tag_id" FROM `sessions`;--> statement-breakpoint
DROP TABLE `sessions`;--> statement-breakpoint
ALTER TABLE `__new_sessions` RENAME TO `sessions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_task_id_idx` ON `sessions` (`task_id`);--> statement-breakpoint
CREATE INDEX `sessions_started_at_idx` ON `sessions` (`started_at`);--> statement-breakpoint
CREATE INDEX `sessions_tag_id_idx` ON `sessions` (`tag_id`);
