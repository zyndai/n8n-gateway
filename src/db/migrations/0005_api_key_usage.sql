CREATE TABLE "n8n_api_key_usage" (
	"keyId" text NOT NULL,
	"day" date NOT NULL,
	"requests" integer DEFAULT 0 NOT NULL,
	"errors" integer DEFAULT 0 NOT NULL,
	"rateLimited" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "n8n_api_key_usage_keyId_day_pk" PRIMARY KEY("keyId","day")
);
--> statement-breakpoint
ALTER TABLE "n8n_api_key_usage" ADD CONSTRAINT "n8n_api_key_usage_keyId_n8n_api_key_id_fk" FOREIGN KEY ("keyId") REFERENCES "public"."n8n_api_key"("id") ON DELETE cascade ON UPDATE no action;