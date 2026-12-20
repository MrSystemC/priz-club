CREATE TABLE `actions` (
	`id` text PRIMARY KEY NOT NULL,
	`pid` text NOT NULL,
	`created` integer NOT NULL,
	`result` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `expiredActions` ON `actions` (`created`);--> statement-breakpoint
CREATE INDEX `actorActions` ON `actions` (`pid`);--> statement-breakpoint
CREATE TABLE `audit` (
	`id` text PRIMARY KEY NOT NULL,
	`actor` text NOT NULL,
	`kind` text NOT NULL,
	`ref` text NOT NULL,
	`detail` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `auditTime` ON `audit` (`created`);--> statement-breakpoint
CREATE INDEX `auditRef` ON `audit` (`ref`);--> statement-breakpoint
CREATE TABLE `chat` (
	`id` text PRIMARY KEY NOT NULL,
	`draw` text NOT NULL,
	`pid` text NOT NULL,
	`message` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `byChat` ON `chat` (`draw`,`created`);--> statement-breakpoint
CREATE TABLE `commissions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`gross` integer NOT NULL,
	`fee` integer NOT NULL,
	`net` integer NOT NULL,
	`created` integer NOT NULL,
	CONSTRAINT "commission" CHECK("commissions"."gross"=10*"commissions"."fee" and "commissions"."net"=9*"commissions"."fee")
);
--> statement-breakpoint
CREATE INDEX `feeSince` ON `commissions` (`created`);--> statement-breakpoint
CREATE TABLE `config` (
	`id` text PRIMARY KEY NOT NULL,
	`rev` integer DEFAULT 0 NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `draws` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`title` text NOT NULL,
	`lookup` text NOT NULL,
	`details` text NOT NULL,
	`category` text NOT NULL,
	`city` text NOT NULL,
	`delivery` text NOT NULL,
	`terms` text NOT NULL,
	`condition` text NOT NULL,
	`photos` text NOT NULL,
	`price` integer NOT NULL,
	`quantity` integer NOT NULL,
	`cap` integer NOT NULL,
	`duration` integer NOT NULL,
	`hidden` integer DEFAULT 0 NOT NULL,
	`status` text NOT NULL,
	`sold` integer DEFAULT 0 NOT NULL,
	`seed` text DEFAULT '' NOT NULL,
	`commitment` text DEFAULT '' NOT NULL,
	`winning` integer DEFAULT 0 NOT NULL,
	`winner` text,
	`created` integer NOT NULL,
	`updated` integer NOT NULL,
	`published` integer DEFAULT 0 NOT NULL,
	`until` integer DEFAULT 0 NOT NULL,
	`frozen` integer DEFAULT 0 NOT NULL,
	`drawn` integer DEFAULT 0 NOT NULL,
	`sent` integer DEFAULT 0 NOT NULL,
	`closed` integer DEFAULT 0 NOT NULL,
	`reason` text DEFAULT '' NOT NULL,
	`concealed` integer DEFAULT 0 NOT NULL,
	`rev` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "quantity" CHECK("draws"."sold">=0 and "draws"."sold"<="draws"."quantity" and "draws"."price">0 and "draws"."quantity">=2)
);
--> statement-breakpoint
CREATE INDEX `catalog` ON `draws` (`status`,`hidden`,`category`,`published`);--> statement-breakpoint
CREATE INDEX `byOwner` ON `draws` (`owner`,`status`,`updated`);--> statement-breakpoint
CREATE INDEX `byDate` ON `draws` (`updated`);--> statement-breakpoint
CREATE INDEX `byWinner` ON `draws` (`winner`,`status`);--> statement-breakpoint
CREATE INDEX `due` ON `draws` (`status`,`until`);--> statement-breakpoint
CREATE TABLE `tickets` (
	`draw` text NOT NULL,
	`number` integer NOT NULL,
	`pid` text NOT NULL,
	`order_id` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`draw`, `number`)
);
--> statement-breakpoint
CREATE INDEX `byBuyer` ON `tickets` (`pid`,`created`,`draw`);--> statement-breakpoint
CREATE INDEX `byDrawBuyer` ON `tickets` (`draw`,`pid`);--> statement-breakpoint
CREATE TABLE `ledger` (
	`id` text PRIMARY KEY NOT NULL,
	`pid` text NOT NULL,
	`delta` integer NOT NULL,
	`balance` integer NOT NULL,
	`kind` text NOT NULL,
	`ref` text NOT NULL,
	`draw` text DEFAULT '' NOT NULL,
	`note` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `byWallet` ON `ledger` (`pid`,`created`);--> statement-breakpoint
CREATE INDEX `operations` ON `ledger` (`created`);--> statement-breakpoint
CREATE INDEX `drawOperations` ON `ledger` (`draw`);--> statement-breakpoint
CREATE UNIQUE INDEX `movement` ON `ledger` (`pid`,`kind`,`ref`);--> statement-breakpoint
CREATE TABLE `preconditions` (
	`id` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notices` (
	`id` text PRIMARY KEY NOT NULL,
	`pid` text NOT NULL,
	`message` text NOT NULL,
	`kind` text NOT NULL,
	`link` text NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `byUser` ON `notices` (`pid`,`created`);--> statement-breakpoint
CREATE INDEX `byRead` ON `notices` (`pid`,`seen`);--> statement-breakpoint
CREATE TABLE `photos` (
	`id` text PRIMARY KEY NOT NULL,
	`pid` text NOT NULL,
	`draw` text,
	`created` integer NOT NULL,
	`size` integer NOT NULL,
	`rev` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `byUploader` ON `photos` (`pid`,`created`);--> statement-breakpoint
CREATE INDEX `cleanup` ON `photos` (`draw`,`created`);--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`auth` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`face` integer NOT NULL,
	`role` text NOT NULL,
	`ban` text DEFAULT '' NOT NULL,
	`coins` integer DEFAULT 0 NOT NULL,
	`created` integer NOT NULL,
	`seen` integer NOT NULL,
	`source` text NOT NULL,
	`last_request` integer DEFAULT 0 NOT NULL,
	`last_report` integer DEFAULT 0 NOT NULL,
	`last_draw` integer DEFAULT 0 NOT NULL,
	`last_chat` integer DEFAULT 0 NOT NULL,
	`rev` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "nonnegative" CHECK("players"."coins">=0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `players_auth_unique` ON `players` (`auth`);--> statement-breakpoint
CREATE UNIQUE INDEX `players_slug_unique` ON `players` (`slug`);--> statement-breakpoint
CREATE INDEX `recent` ON `players` (`seen`);--> statement-breakpoint
CREATE INDEX `origin` ON `players` (`source`,`created`);--> statement-breakpoint
CREATE INDEX `accounts` ON `players` (`created`);--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`pid` text NOT NULL,
	`draw` text NOT NULL,
	`note` text NOT NULL,
	`status` text NOT NULL,
	`reply` text DEFAULT '' NOT NULL,
	`actor` text,
	`created` integer NOT NULL,
	`closed` integer DEFAULT 0 NOT NULL,
	`rev` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `openReport` ON `reports` (`status`,`created`);--> statement-breakpoint
CREATE INDEX `reportDraw` ON `reports` (`draw`,`status`);--> statement-breakpoint
CREATE INDEX `reportPerson` ON `reports` (`pid`,`created`);--> statement-breakpoint
CREATE TABLE `requests` (
	`id` text PRIMARY KEY NOT NULL,
	`pid` text NOT NULL,
	`amount` integer NOT NULL,
	`paid` integer DEFAULT 0 NOT NULL,
	`note` text NOT NULL,
	`status` text NOT NULL,
	`pending` text,
	`reply` text DEFAULT '' NOT NULL,
	`actor` text,
	`created` integer NOT NULL,
	`closed` integer DEFAULT 0 NOT NULL,
	`rev` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `oneRequest` ON `requests` (`pending`);--> statement-breakpoint
CREATE INDEX `byRequestOwner` ON `requests` (`pid`,`created`);--> statement-breakpoint
CREATE INDEX `pendingRequest` ON `requests` (`status`,`created`);