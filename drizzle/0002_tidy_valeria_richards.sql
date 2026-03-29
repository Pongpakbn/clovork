CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password` text NOT NULL,
	`name` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`work_duration` integer DEFAULT 25,
	`short_break_duration` integer DEFAULT 5,
	`long_break_duration` integer DEFAULT 15,
	`sessions_before_long_break` integer DEFAULT 4,
	`auto_start_breaks` integer DEFAULT false,
	`auto_start_work` integer DEFAULT false,
	`theme` text DEFAULT 'system' NOT NULL,
	`timer_theme` text DEFAULT 'default' NOT NULL,
	`lofi_enabled` integer DEFAULT false,
	`lofi_volume` integer DEFAULT 50,
	`rain_enabled` integer DEFAULT false,
	`rain_volume` integer DEFAULT 50,
	`cafe_enabled` integer DEFAULT false,
	`cafe_volume` integer DEFAULT 50,
	`fire_enabled` integer DEFAULT false,
	`fire_volume` integer DEFAULT 50,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_settings`("id", "user_id", "work_duration", "short_break_duration", "long_break_duration", "sessions_before_long_break", "auto_start_breaks", "auto_start_work", "theme", "timer_theme", "lofi_enabled", "lofi_volume", "rain_enabled", "rain_volume", "cafe_enabled", "cafe_volume", "fire_enabled", "fire_volume") SELECT "id", "user_id", "work_duration", "short_break_duration", "long_break_duration", "sessions_before_long_break", "auto_start_breaks", "auto_start_work", "theme", "timer_theme", "lofi_enabled", "lofi_volume", "rain_enabled", "rain_volume", "cafe_enabled", "cafe_volume", "fire_enabled", "fire_volume" FROM `settings`;--> statement-breakpoint
DROP TABLE `settings`;--> statement-breakpoint
ALTER TABLE `__new_settings` RENAME TO `settings`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
ALTER TABLE `columns` ADD `user_id` text NOT NULL REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `daily_stats` ADD `user_id` text NOT NULL REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `sessions` ADD `user_id` text NOT NULL REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `tasks` ADD `user_id` text NOT NULL REFERENCES users(id);