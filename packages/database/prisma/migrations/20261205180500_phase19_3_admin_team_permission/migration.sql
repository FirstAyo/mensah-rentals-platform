-- Grant one reviewed permission to the existing built-in ADMIN role.
-- A fresh database without seed data receives this grant from the seed.
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT "Role"."id", "Permission"."id"
FROM "Role"
JOIN "Permission" ON "Permission"."key" = 'user.role.manage'
WHERE "Role"."name" = 'ADMIN' AND "Role"."isSystem" = true
ON CONFLICT DO NOTHING;
