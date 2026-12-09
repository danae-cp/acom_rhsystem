-- Contextos / pagadoras
INSERT INTO contextos (codigo, nombre, razon_social, rfc_pagadora, activo) VALUES
  ('MEGON',        'Megon',                              'Megon SA de CV',              NULL, true),
  ('INTELA_ANAYA', 'Pagadora Intela (razón social Anaya)','Intela SA de CV',           NULL, true),
  ('EMPLEADOS_CON_PAGADORA', 'Empleados con pagadora',   NULL,                          NULL, true),
  ('OTROS',        'Otros registros',                    NULL,                          NULL, true),
  ('CONTROL',      'Registro control',                   NULL,                          NULL, true),
  ('NOMINAS',      'Nóminas',                            NULL,                          NULL, true);

-- Plazas (abreviaturas observadas en plantilla)
INSERT INTO plazas (codigo, nombre) VALUES
  ('COLIMA', 'Colima'),
  ('LEON',   'León'),
  ('GDL',    'Guadalajara'),
  ('TEPIC',  'Tepic'),
  ('VER',    'Veracruz');
  -- futuras: agregar sin migrar código

-- Distritos (observados en GDL y GENERAL)
INSERT INTO distritos (codigo, nombre, plaza_id)
SELECT * FROM (VALUES
  ('LOPEZ_MATEOS', 'López Mateos', (SELECT id FROM plazas WHERE codigo='GDL')),
  ('ESTADIO',      'Estadio',      (SELECT id FROM plazas WHERE codigo='GDL')),
  ('BARRANCA',     'Barranca',     (SELECT id FROM plazas WHERE codigo='GDL')),
  ('PRIMAVERA',    'Primavera',    (SELECT id FROM plazas WHERE codigo='GDL'))
) AS t(codigo, nombre, plaza_id);

-- Catálogo de estados (abreviatura operativa → código numérico 1..32)
INSERT INTO catalogo_codigos_estado (codigo_operativo, codigo_numerico, estado) VALUES
  ('AGS', 1,  'Aguascalientes'),
  ('BC',  2,  'Baja California'),
  ('BCS', 3,  'Baja California Sur'),
  ('CAMP',4,  'Campeche'),
  ('CHIS',5,  'Chiapas'),
  ('CHIH',6,  'Chihuahua'),
  ('CDMX',7,  'Ciudad de México'),
  ('COAH',8,  'Coahuila'),
  ('COL', 9,  'Colima'),
  ('DGO', 10, 'Durango'),
  ('MEX', 11, 'Estado de México'),
  ('GTO', 12, 'Guanajuato'),
  ('GRO', 13, 'Guerrero'),
  ('HGO', 14, 'Hidalgo'),
  ('JAL', 15, 'Jalisco'),
  ('MICH',16, 'Michoacán'),
  ('MOR', 17, 'Morelos'),
  ('NAY', 18, 'Nayarit'),
  ('NL',  19, 'Nuevo León'),
  ('OAX', 20, 'Oaxaca'),
  ('PUE', 21, 'Puebla'),
  ('QRO', 22, 'Querétaro'),
  ('QROO',23, 'Quintana Roo'),
  ('SLP', 24, 'San Luis Potosí'),
  ('SIN', 25, 'Sinaloa'),
  ('SON', 26, 'Sonora'),
  ('TAB', 27, 'Tabasco'),
  ('TAMS',28, 'Tamaulipas'),
  ('TLAX',29, 'Tlaxcala'),
  ('VER', 30, 'Veracruz'),
  ('YUC', 31, 'Yucatán'),
  ('ZAC', 32, 'Zacatecas');

-- Mapeo de abreviaturas observadas en plantilla → codigo_operativo oficial
-- LEON está en Guanajuato, pero los códigos usan LEO; GDL usa GDL;
-- COLIMA usa COL; TEPIC usa TEP (Nayarit).
-- Se mantiene separado porque la abreviatura de la fuente NO siempre
-- coincide con la abreviatura ISO del estado.
CREATE TABLE mapeo_abreviatura_fuente (
  abreviatura_fuente TEXT PRIMARY KEY,
  estado_codigo_numerico SMALLINT REFERENCES catalogo_codigos_estado(codigo_numerico),
  descripcion TEXT
);

INSERT INTO mapeo_abreviatura_fuente VALUES
  ('COL', 9,  'Colima (plaza COLIMA)'),
  ('LEO', 12, 'León (plaza LEON, Guanajuato)'),
  ('GDL', 15, 'Guadalajara (plaza GDL, Jalisco)'),
  ('TEP', 18, 'Tepic (plaza TEPIC, Nayarit)'),
  ('VER', 30, 'Veracruz (plaza VER)');

-- Estatus operativos
INSERT INTO catalogo_estatus_operativo (codigo, descripcion) VALUES
  ('ACTIVO',                 'Activo con código asignado'),
  ('ESPERA_AUDITORIA',       'Pendiente de auditoría'),
  ('ESPERA_BAJA',            'Baja en proceso'),
  ('INCAPACITADO',           'Incapacidad temporal'),
  ('INDETERMINADO',          'Contrato indeterminado'),
  ('DETERMINADO',            'Contrato determinado'),
  ('DE_TERCERO_ESPERA_CURSO','Tercero pendiente de curso'),
  ('BAJA_PENDIENTE',         'Baja solicitada no efectiva'),
  ('PROVISIONAL',            'Persona sin validar (solo personas)'),
  ('BAJA',                   'Baja efectiva (fecha de baja registrada)');