ALTER TABLE `settings` ADD `timer_theme` text DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `lofi_enabled` integer DEFAULT false;--> statement-breakpoint
ALTER TABLE `settings` ADD `lofi_volume` integer DEFAULT 50;--> statement-breakpoint
ALTER TABLE `settings` ADD `rain_enabled` integer DEFAULT false;--> statement-breakpoint
ALTER TABLE `settings` ADD `rain_volume` integer DEFAULT 50;--> statement-breakpoint
ALTER TABLE `settings` ADD `cafe_enabled` integer DEFAULT false;--> statement-breakpoint
ALTER TABLE `settings` ADD `cafe_volume` integer DEFAULT 50;--> statement-breakpoint
ALTER TABLE `settings` ADD `fire_enabled` integer DEFAULT false;--> statement-breakpoint
ALTER TABLE `settings` ADD `fire_volume` integer DEFAULT 50;