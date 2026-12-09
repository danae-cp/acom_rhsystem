CREATE TABLE "registros_revision" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lote" text NOT NULL,
	"fila_origen" integer NOT NULL,
	"pagadora_codigo" text,
	"datos" jsonb NOT NULL,
	"motivos" text NOT NULL,
	"resuelto" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "registros_revision_lote_fila_uq" ON "registros_revision" USING btree ("lote","fila_origen");--> statement-breakpoint
CREATE INDEX "registros_revision_pendientes_idx" ON "registros_revision" USING btree ("resuelto");