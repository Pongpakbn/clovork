CREATE TABLE `columns` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`position` integer NOT NULL,
	`color` text
);
--> statement-breakpoint
CREATE TABLE `daily_stats` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`total_pomodoros` integer DEFAULT 0 NOT NULL,
	`total_work_minutes` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text,
	`type` text NOT NULL,
	`duration_minutes` integer NOT NULL,
	`started_at` integer NOT NULL,
	`completed_at` integer,
	`completed` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY DEFAULT 'user_settings' NOT NULL,
	`work_duration` integer DEFAULT 25,
	`short_break_duration` integer DEFAULT 5,
	`long_break_duration` integer DEFAULT 15,
	`sessions_before_long_break` integer DEFAULT 4,
	`auto_start_breaks` integer DEFAULT false,
	`auto_start_work` integer DEFAULT false,
	`theme` text DEFAULT 'system' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`column_id` text NOT NULL,
	`position` real NOT NULL,
	`pomodoros_estimate` integer DEFAULT 1,
	`pomodoros_completed` integer DEFAULT 0,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
