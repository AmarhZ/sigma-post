ALTER TABLE "articles" ADD COLUMN "image_thumb_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "image_width" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "image_height" integer DEFAULT 0 NOT NULL;