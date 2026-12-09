CREATE TABLE "sesiones_auditoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid,
	"email" varchar(254) NOT NULL,
	"evento" text NOT NULL,
	"exito" boolean DEFAULT true NOT NULL,
	"ip" text,
	"user_agent" text,
	"detalle" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(254) NOT NULL,
	"nombre" text NOT NULL,
	"rol" text DEFAULT 'LECTURA' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"password_hash" text NOT NULL,
	"ultimo_acceso" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "sesiones_auditoria" ADD CONSTRAINT "sesiones_auditoria_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sesiones_auditoria_usuario_idx" ON "sesiones_auditoria" USING btree ("usuario_id","created_at");--> statement-breakpoint
CREATE INDEX "sesiones_auditoria_email_idx" ON "sesiones_auditoria" USING btree ("email","created_at");--> statement-breakpoint
CREATE INDEX "sesiones_auditoria_evento_idx" ON "sesiones_auditoria" USING btree ("evento","created_at");--> statement-breakpoint
CREATE INDEX "usuarios_rol_idx" ON "usuarios" USING btree ("rol");--> statement-breakpoint
CREATE INDEX "usuarios_activo_idx" ON "usuarios" USING btree ("activo");