# Evidencia: prueba de restauración del respaldo (HU-12)

- **Fecha de la prueba:** 2026-12-02T13:30:17.624Z
- **Respaldo:** `respaldo-2026-12-02T13-29-55-960Z.json`, tomado el 2026-12-02T13:29:55.960Z de `aws-0-sa-east-1.pooler.supabase.com`
- **Huella SHA-256 del respaldo:** `c625c8c3e831537992bc8529c7fd1f9d1c9f915475a682fa0be0d2df1d9ddbfb`
- **Destino:** base PostgreSQL nueva y vacía (PGlite), con el esquema creado desde las 6 migraciones del repositorio
- **Método:** `scripts/restaurar-prueba.mjs`, con el mismo SQL de restauración que se usaría en un proyecto Supabase nuevo
- **Resultado:** 13 de 13 comprobaciones superadas.

| Comprobación | Resultado | Detalle |
|---|---|---|
| Huella SHA-256 del archivo de respaldo | ✅ | c625c8c3e8315379… |
| Esquema creado desde las migraciones del repositorio | ✅ | 6 migraciones |
| Restauración en una sola transacción | ✅ | SQL en backups/restaurar-2026-12-02T13-29-55-960Z.sql |
| Conteo de municipalidades | ✅ | 2 de 2 |
| Conteo de roles | ✅ | 2 de 2 |
| Conteo de usuarios | ✅ | 4 de 4 |
| Conteo de comunicados | ✅ | 18 de 18 |
| Conteo de auditoria | ✅ | 33 de 33 |
| Integridad SHA-256 de todos los comunicados publicados | ✅ | 16 de 16 |
| Relaciones consistentes (autores, versiones, actores de auditoría) | ✅ | huérfanos: 0 autores, 0 versiones, 0 actores |
| La auditoría restaurada sigue siendo inmutable | ✅ | UPDATE rechazado |
| El motor de verificación funciona sobre los datos restaurados | ✅ | MS-6GKE-FQ6X-5AGK → COMUNICADO_VERIFICADO |
| La restauración se niega a sobrescribir una base con datos | ✅ | La base de destino ya contiene datos. Restaure sobre un esquema vacío. |
