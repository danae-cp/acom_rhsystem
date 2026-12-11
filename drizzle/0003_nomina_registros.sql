CREATE TYPE "public"."estatus_empleado" AS ENUM('ACTIVO', 'INACTIVO', 'INCAPACIDAD', 'VACACIONES');--> statement-breakpoint
CREATE TABLE "nomina_registros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"relacion_laboral_id" uuid NOT NULL,
	"periodo_de" date NOT NULL,
	"periodo_a" date NOT NULL,
	"periodicidad_pago" varchar(30) NOT NULL,
	"dias_pagados" numeric(8, 2) DEFAULT '0' NOT NULL,
	"n_df" numeric(8, 2) DEFAULT '0' NOT NULL,
	"n_dt" numeric(8, 2) DEFAULT '0' NOT NULL,
	"n_faltas" numeric(8, 2) DEFAULT '0' NOT NULL,
	"salario_real" numeric(14, 4) DEFAULT '0' NOT NULL,
	"descanso_trabajado" numeric(14, 4) DEFAULT '0' NOT NULL,
	"dia_festivo" numeric(14, 4) DEFAULT '0' NOT NULL,
	"rally" numeric(14, 4) DEFAULT '0' NOT NULL,
	"ventas" numeric(14, 4) DEFAULT '0' NOT NULL,
	"bono_tp_qiora" numeric(14, 4) DEFAULT '0' NOT NULL,
	"referido" numeric(14, 4) DEFAULT '0' NOT NULL,
	"total_percepcion" numeric(14, 4) DEFAULT '0' NOT NULL,
	"sd" numeric(14, 4) DEFAULT '0' NOT NULL,
	"faltas" numeric(14, 4) DEFAULT '0' NOT NULL,
	"medio_dia" numeric(14, 4) DEFAULT '0' NOT NULL,
	"incapacidad_enfermedad" numeric(14, 4) DEFAULT '0' NOT NULL,
	"incapacidad_accidente" numeric(14, 4) DEFAULT '0' NOT NULL,
	"infonavit" numeric(14, 4) DEFAULT '0' NOT NULL,
	"ajuste_infonavit" numeric(14, 4) DEFAULT '0' NOT NULL,
	"fonacot" numeric(14, 4) DEFAULT '0' NOT NULL,
	"pronto_pago" numeric(14, 4) DEFAULT '0' NOT NULL,
	"herramienta" numeric(14, 4) DEFAULT '0' NOT NULL,
	"vehiculo" numeric(14, 4) DEFAULT '0' NOT NULL,
	"almacen" numeric(14, 4) DEFAULT '0' NOT NULL,
	"prestamos" numeric(14, 4) DEFAULT '0' NOT NULL,
	"total_deduccion" numeric(14, 4) DEFAULT '0' NOT NULL,
	"total" numeric(14, 4) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "estatus_empleado" "estatus_empleado" DEFAULT 'INACTIVO' NOT NULL;--> statement-breakpoint
-- Backfill conservador desde el catálogo operativo histórico.
UPDATE "relaciones_laborales"
SET "estatus_empleado" = CASE
	WHEN "estatus_operativo" = 'ACTIVO' THEN 'ACTIVO'::"estatus_empleado"
	WHEN "estatus_operativo" IN ('INCAPACITADO', 'INCAPACIDAD') THEN 'INCAPACIDAD'::"estatus_empleado"
	WHEN "estatus_operativo" = 'VACACIONES' THEN 'VACACIONES'::"estatus_empleado"
	ELSE 'INACTIVO'::"estatus_empleado"
END;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "folio_alta" varchar(64);--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "fecha_movimiento_alta" date;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "fecha_modificacion_salario" date;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "nuevo_sdi" numeric(12, 4);--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "folio_modificacion" varchar(64);--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "fecha_movimiento_modificacion" date;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "folio_baja" varchar(64);--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "fecha_movimiento_baja" date;--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "sdi_actual" numeric(12, 4);--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "folio_reingreso" varchar(64);--> statement-breakpoint
ALTER TABLE "relaciones_laborales" ADD COLUMN "fecha_movimiento_reingreso" date;--> statement-breakpoint
ALTER TABLE "nomina_registros" ADD CONSTRAINT "nomina_registros_relacion_laboral_id_relaciones_laborales_id_fk" FOREIGN KEY ("relacion_laboral_id") REFERENCES "public"."relaciones_laborales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "nomina_registros_relacion_idx" ON "nomina_registros" USING btree ("relacion_laboral_id");--> statement-breakpoint
CREATE INDEX "nomina_registros_periodo_idx" ON "nomina_registros" USING btree ("periodo_de","periodo_a");