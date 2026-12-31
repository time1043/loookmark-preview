CREATE TABLE `notes_table` (
	`id` text PRIMARY KEY,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`title` text NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`resource_id` text NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_notes_table_user_id_users_table_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users_table`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_notes_table_user_id_resource_id_resources_table_user_id_id_fk` FOREIGN KEY (`user_id`,`resource_id`) REFERENCES `resources_table`(`user_id`,`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `resource_relations_table` (
	`created_at` text NOT NULL,
	`resource_a_id` text NOT NULL,
	`resource_b_id` text NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `resource_relations_table_pk` PRIMARY KEY(`resource_a_id`, `resource_b_id`),
	CONSTRAINT `fk_resource_relations_table_user_id_users_table_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users_table`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_resource_relations_table_user_id_resource_a_id_resources_table_user_id_id_fk` FOREIGN KEY (`user_id`,`resource_a_id`) REFERENCES `resources_table`(`user_id`,`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_resource_relations_table_user_id_resource_b_id_resources_table_user_id_id_fk` FOREIGN KEY (`user_id`,`resource_b_id`) REFERENCES `resources_table`(`user_id`,`id`) ON DELETE CASCADE,
	CONSTRAINT "resource_relations_ordered_pair" CHECK("resource_a_id" < "resource_b_id")
);
--> statement-breakpoint
CREATE TABLE `resources_table` (
	`id` text PRIMARY KEY,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`url` text NOT NULL,
	`title` text NOT NULL,
	`cover_url` text,
	`duration_seconds` integer,
	`status` text DEFAULT 'unread' NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_resources_table_user_id_users_table_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users_table`(`id`) ON DELETE CASCADE,
	CONSTRAINT `resources_table_user_id_url_unique` UNIQUE(`user_id`,`url`),
	CONSTRAINT `resources_table_user_id_id_unique` UNIQUE(`user_id`,`id`),
	CONSTRAINT "resources_valid_status" CHECK("status" IN ('unread', 'in_progress', 'completed', 'archived')),
	CONSTRAINT "resources_valid_duration" CHECK("duration_seconds" IS NULL OR "duration_seconds" > 0)
);
--> statement-breakpoint
CREATE TABLE `resource_sessions_table` (
	`id` text PRIMARY KEY,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`started_at` text NOT NULL,
	`completed_at` text,
	`resource_id` text NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_resource_sessions_table_user_id_users_table_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users_table`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_resource_sessions_table_user_id_resource_id_resources_table_user_id_id_fk` FOREIGN KEY (`user_id`,`resource_id`) REFERENCES `resources_table`(`user_id`,`id`) ON DELETE CASCADE,
	CONSTRAINT "resource_sessions_valid_time_range" CHECK("completed_at" IS NULL OR "completed_at" >= "started_at")
);
--> statement-breakpoint
CREATE TABLE `resource_tags_table` (
	`created_at` text NOT NULL,
	`resource_id` text NOT NULL,
	`tag_id` text NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `resource_tags_table_pk` PRIMARY KEY(`resource_id`, `tag_id`),
	CONSTRAINT `fk_resource_tags_table_user_id_users_table_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users_table`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_resource_tags_table_user_id_resource_id_resources_table_user_id_id_fk` FOREIGN KEY (`user_id`,`resource_id`) REFERENCES `resources_table`(`user_id`,`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_resource_tags_table_user_id_tag_id_tags_table_user_id_id_fk` FOREIGN KEY (`user_id`,`tag_id`) REFERENCES `tags_table`(`user_id`,`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `tag_types_table` (
	`id` text PRIMARY KEY,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`name` text NOT NULL,
	`prefix` text DEFAULT '' NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_tag_types_table_user_id_users_table_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users_table`(`id`) ON DELETE CASCADE,
	CONSTRAINT `tag_types_table_user_id_name_prefix_unique` UNIQUE(`user_id`,`name`,`prefix`),
	CONSTRAINT `tag_types_table_user_id_id_unique` UNIQUE(`user_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `tag_url_rules_table` (
	`id` text PRIMARY KEY,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`domain` text NOT NULL,
	`tag_id` text NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_tag_url_rules_table_user_id_users_table_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users_table`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_tag_url_rules_table_user_id_tag_id_tags_table_user_id_id_fk` FOREIGN KEY (`user_id`,`tag_id`) REFERENCES `tags_table`(`user_id`,`id`) ON DELETE CASCADE,
	CONSTRAINT `tag_url_rules_table_tag_id_domain_unique` UNIQUE(`tag_id`,`domain`)
);
--> statement-breakpoint
CREATE TABLE `tags_table` (
	`id` text PRIMARY KEY,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`name` text NOT NULL,
	`tag_type_id` text NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_tags_table_user_id_users_table_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users_table`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_tags_table_user_id_tag_type_id_tag_types_table_user_id_id_fk` FOREIGN KEY (`user_id`,`tag_type_id`) REFERENCES `tag_types_table`(`user_id`,`id`) ON DELETE CASCADE,
	CONSTRAINT `tags_table_user_id_tag_type_id_name_unique` UNIQUE(`user_id`,`tag_type_id`,`name`),
	CONSTRAINT `tags_table_user_id_id_unique` UNIQUE(`user_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `users_table` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`age` integer NOT NULL,
	`email` text NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE INDEX `notes_resource_idx` ON `notes_table` (`resource_id`);--> statement-breakpoint
CREATE INDEX `notes_user_idx` ON `notes_table` (`user_id`);--> statement-breakpoint
CREATE INDEX `resource_relations_resource_b_idx` ON `resource_relations_table` (`resource_b_id`);--> statement-breakpoint
CREATE INDEX `resource_relations_user_idx` ON `resource_relations_table` (`user_id`);--> statement-breakpoint
CREATE INDEX `resource_sessions_resource_idx` ON `resource_sessions_table` (`resource_id`);--> statement-breakpoint
CREATE INDEX `resource_sessions_user_idx` ON `resource_sessions_table` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `resource_sessions_active_unique` ON `resource_sessions_table` (`resource_id`) WHERE "resource_sessions_table"."completed_at" IS NULL;--> statement-breakpoint
CREATE INDEX `resource_tags_tag_idx` ON `resource_tags_table` (`tag_id`);--> statement-breakpoint
CREATE INDEX `resource_tags_user_idx` ON `resource_tags_table` (`user_id`);--> statement-breakpoint
CREATE INDEX `tag_url_rules_user_domain_idx` ON `tag_url_rules_table` (`user_id`,`domain`);--> statement-breakpoint
CREATE INDEX `tags_tag_type_idx` ON `tags_table` (`tag_type_id`);