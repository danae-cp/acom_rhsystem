CREATE TABLE "historial_estatus_empleado" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"relacion_laboral_id" uuid NOT NULL,
	"estatus_anterior" "estatus_empleado",
	"estatus_nuevo" "estatus_empleado" NOT NULL,
	"fecha_cambio" timestamp with time zone DEFAULT now() NOT NULL,
	"usuario_id" uuid,
	"usuario_email" text,
	"motivo" text
);
--> statement-breakpoint
ALTER TABLE "historial_estatus_empleado" ADD CONSTRAINT "historial_estatus_empleado_relacion_laboral_id_relaciones_laborales_id_fk" FOREIGN KEY ("relacion_laboral_id") REFERENCES "public"."relaciones_laborales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial_estatus_empleado" ADD CONSTRAINT "historial_estatus_empleado_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "historial_estatus_relacion_idx" ON "historial_estatus_empleado" USING btree ("relacion_laboral_id","fecha_cambio");--> statement-breakpoint
-- Punto de partida del historial: cada relación existente conserva su estatus
-- vigente con la fecha en que fue creada. No se inventan cambios posteriores.
INSERT INTO "historial_estatus_empleado" (
	"relacion_laboral_id",
	"estatus_anterior",
	"estatus_nuevo",
	"fecha_cambio",
	"usuario_id",
	"usuario_email",
	"motivo"
)
SELECT
	"id",
	NULL,
	"estatus_empleado",
	"created_at",
	NULL,
	'sistema@nomipaq.local',
	'Estatus inicial registrado al habilitar el historial'
FROM "relaciones_laborales";