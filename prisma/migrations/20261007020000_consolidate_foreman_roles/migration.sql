-- Consolidate the legacy FOREMAN_* roles into a single FOREMAN role (rule-based access).
--
-- For every user still assigned to FOREMAN_RING_1/2/3, FOREMAN_SE/DJG/GNM we:
--   1. grant the matching per-area rules (access/read/create/update/delete/manage)
--      as ALLOW overrides, so area access is preserved;
--   2. move the user onto the FOREMAN role.
-- Then the now-unused legacy roles are removed. Idempotent.
--
-- NOTE: data migration only — no schema changes. The seed also performs the same
-- consolidation at boot, so this statement set is safe to run repeatedly.

-- 1. Ensure the target role exists.
INSERT INTO "roles" ("name", "description")
VALUES ('FOREMAN', 'Foreman — dashboard access; per-area rules are granted per user')
ON CONFLICT ("name") DO NOTHING;

-- 2. Ensure every area rule exists in the permission catalogue.
INSERT INTO "permissions" ("code", "description")
SELECT rule.code, rule.description
FROM (
  VALUES
    ('production:ring-1:access', 'Access the dashboard page — Ring 1'),
    ('production:ring-1:read',   'Read dashboard data — Ring 1'),
    ('production:ring-1:create', 'Create production entries — Ring 1'),
    ('production:ring-1:update', 'Update production entries — Ring 1'),
    ('production:ring-1:delete', 'Delete production entries — Ring 1'),
    ('production:ring-1:manage', 'Manage production data — Ring 1'),
    ('production:ring-2:access', 'Access the dashboard page — Ring 2'),
    ('production:ring-2:read',   'Read dashboard data — Ring 2'),
    ('production:ring-2:create', 'Create production entries — Ring 2'),
    ('production:ring-2:update', 'Update production entries — Ring 2'),
    ('production:ring-2:delete', 'Delete production entries — Ring 2'),
    ('production:ring-2:manage', 'Manage production data — Ring 2'),
    ('production:ring-3:access', 'Access the dashboard page — Ring 3'),
    ('production:ring-3:read',   'Read dashboard data — Ring 3'),
    ('production:ring-3:create', 'Create production entries — Ring 3'),
    ('production:ring-3:update', 'Update production entries — Ring 3'),
    ('production:ring-3:delete', 'Delete production entries — Ring 3'),
    ('production:ring-3:manage', 'Manage production data — Ring 3'),
    ('production:djg:access',    'Access the dashboard page — Double Jacket Gasket'),
    ('production:djg:read',      'Read dashboard data — Double Jacket Gasket'),
    ('production:djg:create',    'Create production entries — Double Jacket Gasket'),
    ('production:djg:update',    'Update production entries — Double Jacket Gasket'),
    ('production:djg:delete',    'Delete production entries — Double Jacket Gasket'),
    ('production:djg:manage',    'Manage production data — Double Jacket Gasket'),
    ('production:se:access',     'Access the dashboard page — Sealing Element'),
    ('production:se:read',       'Read dashboard data — Sealing Element'),
    ('production:se:create',     'Create production entries — Sealing Element'),
    ('production:se:update',     'Update production entries — Sealing Element'),
    ('production:se:delete',     'Delete production entries — Sealing Element'),
    ('production:se:manage',     'Manage production data — Sealing Element'),
    ('production:gnm:access',    'Access the dashboard page — Gasket Non Metal'),
    ('production:gnm:read',      'Read dashboard data — Gasket Non Metal'),
    ('production:gnm:create',    'Create production entries — Gasket Non Metal'),
    ('production:gnm:update',    'Update production entries — Gasket Non Metal'),
    ('production:gnm:delete',    'Delete production entries — Gasket Non Metal'),
    ('production:gnm:manage',    'Manage production data — Gasket Non Metal')
) AS rule(code, description)
ON CONFLICT ("code") DO NOTHING;

-- 3. Grant the matching area rules to each legacy foreman user (ALLOW overrides).
INSERT INTO "user_permission_overrides" ("user_id", "permission_id", "effect")
SELECT u."id", p."id", 'ALLOW'::"Effect"
FROM "users" u
JOIN "roles" r ON r."id" = u."role_id"
JOIN (
  VALUES
    ('FOREMAN_RING_1', 'ring-1'),
    ('FOREMAN_RING_2', 'ring-2'),
    ('FOREMAN_RING_3', 'ring-3'),
    ('FOREMAN_DJG', 'djg'),
    ('FOREMAN_SE', 'se'),
    ('FOREMAN_GNM', 'gnm')
) AS map(role_name, area_slug) ON map.role_name = r."name"
JOIN "permissions" p ON p."code" IN (
  'production:' || map.area_slug || ':access',
  'production:' || map.area_slug || ':read',
  'production:' || map.area_slug || ':create',
  'production:' || map.area_slug || ':update',
  'production:' || map.area_slug || ':delete',
  'production:' || map.area_slug || ':manage'
)
ON CONFLICT ("user_id", "permission_id") DO NOTHING;

-- 4. Move legacy foreman users onto the single FOREMAN role.
UPDATE "users"
SET "role_id" = (SELECT "id" FROM "roles" WHERE "name" = 'FOREMAN')
WHERE "role_id" IN (
  SELECT "id" FROM "roles"
  WHERE "name" IN ('FOREMAN_RING_1', 'FOREMAN_RING_2', 'FOREMAN_RING_3', 'FOREMAN_DJG', 'FOREMAN_SE', 'FOREMAN_GNM')
);

-- 5. Drop the now-unused legacy roles (their role_permissions cascade away).
DELETE FROM "roles"
WHERE "name" IN ('FOREMAN_RING_1', 'FOREMAN_RING_2', 'FOREMAN_RING_3', 'FOREMAN_DJG', 'FOREMAN_SE', 'FOREMAN_GNM');
