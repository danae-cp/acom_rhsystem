CREATE TABLE "catalogo_codigos_estado" (
	"codigo_operativo" text PRIMARY KEY NOT NULL,
	"codigo_numerico" smallint NOT NULL,
	"estado" text NOT NULL,
	CONSTRAINT "catalogo_codigos_estado_codigo_numerico_unique" UNIQUE("codigo_numerico")
);
--> statement-breakpoint
CREATE TABLE "catalogo_estatus_operativo" (
	"codigo" text PRIMARY KEY NOT NULL,
	"descripcion" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "codigos_postales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cp" varchar(5) NOT NULL,
	"estado" text NOT NULL,
	"municipio" text NOT NULL,
	"asentamiento" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contextos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"razon_social" text,
	"rfc_pagadora" varchar(13),
	"activo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contextos_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
CREATE TABLE "datos_bancarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"persona_id" uuid NOT NULL,
	"banco" text,
	"clabe" varchar(18),
	"cuenta" varchar(20),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "datos_bancarios_persona_id_unique" UNIQUE("persona_id")
);
--> statement-breakpoint
CREATE TABLE "datos_contacto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"persona_id" uuid NOT NULL,
	"telefono_principal" varchar(20),
	"telefono_secundario" varchar(20),
	"email" varchar(254),
	"email_secundario" varchar(254),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "datos_contacto_persona_id_unique" UNIQUE("persona_id")
);
--> statement-breakpoint
CREATE TABLE "distritos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"plaza_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "domicilios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"persona_id" uuid NOT NULL,
	"tipo" text DEFAULT 'PARTICULAR' NOT NULL,
	"calle" text,
	"numero_exterior" varchar(20),
	"numero_interior" varchar(20),
	"colonia" text,
	"codigo_postal" varchar(5),
	"ciudad" text,
	"municipio" text,
	"estado" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identificaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"persona_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"numero" varchar(64),
	"fecha_vencimiento" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mapeo_abreviatura_fuente" (
	"abreviatura_fuente" text PRIMARY KEY NOT NULL,
	"estado_codigo_numerico" smallint,
	"descripcion" text
);
--> statement-breakpoint
CREATE TABLE "movimientos_imss" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"persona_id" uuid NOT NULL,
	"relacion_laboral_id" uuid,
	"tipo_movimiento" text NOT NULL,
	"fecha_efectiva" date,
	"fecha_movimiento" date,
	"folio_idse" varchar(64),
	"sdi" numeric(12, 4),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "movimientos_vacaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"persona_id" uuid NOT NULL,
	"relacion_laboral_id" uuid,
	"tipo_movimiento" text NOT NULL,
	"fecha" date NOT NULL,
	"dias" numeric(6, 2) NOT NULL,
	"descripcion" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"curp" varchar(18),
	"rfc" varchar(13),
	"nss" varchar(11),
	"apellido_paterno" text,
	"apellido_materno" text,
	"nombres" text,
	"nombre_completo" text,
	"nombre_normalizado" text,
	"fecha_nacimiento" date,
	"sexo" varchar(1),
	"lugar_nacimiento" text,
	"estado_identidad" text DEFAULT 'PROVISIONAL' NOT NULL,
	"fusionada_en" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "personas_curp_unique" UNIQUE("curp")
);
--> statement-breakpoint
CREATE TABLE "plazas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	CONSTRAINT "plazas_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
CREATE TABLE "relaciones_laborales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"persona_id" uuid NOT NULL,
	"contexto_id" uuid,
	"plaza_id" uuid,
	"distrito_id" uuid,
	"no_empleado_original" varchar(64),
	"no_empleado_oficial" varchar(64),
	"sdi" numeric(12, 4),
	"sdi_idse" numeric(12, 4),
	"puesto" text,
	"fecha_alta" date,
	"fecha_baja" date,
	"fecha_reingreso" date,
	"estatus_operativo" text DEFAULT 'ESPERA_AUDITORIA' NOT NULL,
	"fuente" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "relaciones_laborales_no_empleado_oficial_unique" UNIQUE("no_empleado_oficial")
);
--> statement-breakpoint
ALTER TABLE "datos_bancarios" ADD CONSTRAINT "datos_bancarios_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "datos_contacto" ADD CONSTRAINT "datos_contacto_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "distritos" ADD CONSTRAINT "distritos_plaza_id_plazas_id_fk" FOREIGN KEY ("plaza_id") REFERENCES "public"."plazas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "domicilios" ADD CONSTRAINT "domicilios_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identificaciones" ADD CONSTRAINT "identificaciones_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mapeo_abreviatura_fuente" ADD CONSTRAINT "mapeo_abreviatura_fuente_estado_codigo_numerico_catalogo_codigos_estado_codigo_numerico_fk" FOREIGN KEY ("estado_codigo_numerico") REFERENCES "public"."catalogo_codigos_estado"("codigo_numerico") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_imss" ADD CONSTRAINT "movimientos_imss_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_imss" ADD CONSTRAINT "movimientos_imss_relacion_laboral_id_relaciones_laborales_id_fk" FOREIGN KEY ("relacion_laboral_id") REFERENCES "public"."relaciones_laborales"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_vacaciones" ADD CONSTRAINT "movimientos_vacaciones_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_vacaciones" ADD CONSTRAINT "movimientos_vacaciones_relacion_laboral_id_relaciones_laborales_id_fk" FOREIGN KEY ("relacion_laboral_id") REFERENCES "public"."relaciones_laborales"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personas" ADD CONSTRAINT "personas_fusionada_en_personas_id_fk" FOREIGN KEY ("fusionada_en") REFERENCES "public"."personas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_contexto_id_contextos_id_fk" FOREIGN KEY ("contexto_id") REFERENCES "public"."contextos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_plaza_id_plazas_id_fk" FOREIGN KEY ("plaza_id") REFERENCES "public"."plazas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_distrito_id_distritos_id_fk" FOREIGN KEY ("distrito_id") REFERENCES "public"."distritos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "codigos_postales_cp_idx" ON "codigos_postales" USING btree ("cp");--> statement-breakpoint
CREATE INDEX "codigos_postales_estado_mun_idx" ON "codigos_postales" USING btree ("estado","municipio");--> statement-breakpoint
CREATE UNIQUE INDEX "distritos_codigo_plaza_uq" ON "distritos" USING btree ("codigo","plaza_id");--> statement-breakpoint
CREATE INDEX "distritos_plaza_id_idx" ON "distritos" USING btree ("plaza_id");--> statement-breakpoint
CREATE INDEX "domicilios_persona_idx" ON "domicilios" USING btree ("persona_id");--> statement-breakpoint
CREATE INDEX "domicilios_cp_idx" ON "domicilios" USING btree ("codigo_postal");--> statement-breakpoint
CREATE INDEX "identificaciones_persona_idx" ON "identificaciones" USING btree ("persona_id");--> statement-breakpoint
CREATE INDEX "movimientos_imss_persona_idx" ON "movimientos_imss" USING btree ("persona_id");--> statement-breakpoint
CREATE INDEX "movimientos_imss_tipo_idx" ON "movimientos_imss" USING btree ("tipo_movimiento");--> statement-breakpoint
CREATE INDEX "movimientos_vacaciones_persona_idx" ON "movimientos_vacaciones" USING btree ("persona_id");--> statement-breakpoint
CREATE INDEX "personas_rfc_nac_idx" ON "personas" USING btree ("rfc","fecha_nacimiento");--> statement-breakpoint
CREATE INDEX "personas_nss_nombre_idx" ON "personas" USING btree ("nss","nombre_normalizado");--> statement-breakpoint
CREATE INDEX "personas_nombre_normalizado_idx" ON "personas" USING btree ("nombre_normalizado");--> statement-breakpoint
CREATE INDEX "relaciones_persona_idx" ON "relaciones_laborales" USING btree ("persona_id");--> statement-breakpoint
CREATE INDEX "relaciones_contexto_idx" ON "relaciones_laborales" USING btree ("contexto_id");--> statement-breakpoint
CREATE INDEX "relaciones_plaza_idx" ON "relaciones_laborales" USING btree ("plaza_id");--> statement-breakpoint
CREATE INDEX "relaciones_no_empleado_original_idx" ON "relaciones_laborales" USING btree ("no_empleado_original");