-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Effect" AS ENUM ('ALLOW', 'DENY');

-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "role_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" INTEGER NOT NULL,
    "permission_id" INTEGER NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_permission_overrides" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "permission_id" INTEGER NOT NULL,
    "effect" "Effect" NOT NULL,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_permission_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_ring_satu" (
    "id" SERIAL NOT NULL,
    "job_description" TEXT NOT NULL,
    "noted_jobdesc" TEXT,
    "so_no" VARCHAR(255) NOT NULL,
    "material_type" VARCHAR(255) NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "size" VARCHAR(255) NOT NULL,
    "class" VARCHAR(255) NOT NULL,
    "thickness" VARCHAR(255),
    "noted_size_od_id" TEXT,
    "time_start" TIME(0) NOT NULL,
    "time_end" TIME(0) NOT NULL,
    "time_note" TEXT,
    "ganti_order_a" INTEGER,
    "repair_b" INTEGER,
    "material_tunggu_c" INTEGER,
    "operator_d" INTEGER,
    "maintenance_e" INTEGER,
    "checking_f" INTEGER,
    "finish_good_fg" INTEGER,
    "reject" INTEGER,
    "shift" SMALLINT,
    "material_noted" TEXT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_ring_satu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_ring_dua" (
    "id" SERIAL NOT NULL,
    "job_description" TEXT NOT NULL,
    "noted_jobdesc" TEXT,
    "so_no" VARCHAR(255) NOT NULL,
    "material_type" VARCHAR(255) NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "size" VARCHAR(255) NOT NULL,
    "class" VARCHAR(255) NOT NULL,
    "thickness" VARCHAR(255),
    "noted_size_od_id" TEXT,
    "time_start" TIME(0) NOT NULL,
    "time_end" TIME(0) NOT NULL,
    "time_note" TEXT,
    "ganti_order_a" INTEGER,
    "repair_b" INTEGER,
    "material_tunggu_c" INTEGER,
    "operator_d" INTEGER,
    "maintenance_e" INTEGER,
    "checking_f" INTEGER,
    "finish_good_fg" INTEGER,
    "reject" INTEGER,
    "shift" SMALLINT,
    "material_noted" TEXT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_ring_dua_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_ring_tiga" (
    "id" SERIAL NOT NULL,
    "job_description" TEXT NOT NULL,
    "noted_jobdesc" TEXT,
    "so_no" VARCHAR(255) NOT NULL,
    "material_type" VARCHAR(255) NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "size" VARCHAR(255) NOT NULL,
    "class" VARCHAR(255) NOT NULL,
    "thickness" VARCHAR(255),
    "noted_size_od_id" TEXT,
    "time_start" TIME(0) NOT NULL,
    "time_end" TIME(0) NOT NULL,
    "time_note" TEXT,
    "ganti_order_a" INTEGER,
    "repair_b" INTEGER,
    "material_tunggu_c" INTEGER,
    "operator_d" INTEGER,
    "maintenance_e" INTEGER,
    "checking_f" INTEGER,
    "finish_good_fg" INTEGER,
    "reject" INTEGER,
    "shift" SMALLINT,
    "material_noted" TEXT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_ring_tiga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_djg" (
    "id" SERIAL NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "so_no" VARCHAR(255) NOT NULL,
    "job_description" TEXT NOT NULL,
    "type_product" VARCHAR(255) NOT NULL,
    "inner_diameter" VARCHAR(255),
    "outer_diameter" VARCHAR(255),
    "thickness" VARCHAR(255),
    "time_start" TIME(0) NOT NULL,
    "time_end" TIME(0) NOT NULL,
    "time_note" TEXT,
    "fg" INTEGER,
    "metal" VARCHAR(255),
    "filler" VARCHAR(255),
    "rework" INTEGER,
    "noted_jobdesc" TEXT,
    "noted_size_od_id" TEXT,
    "material_noted" TEXT,
    "reject" INTEGER,
    "shift" SMALLINT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_djg_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_se" (
    "id" SERIAL NOT NULL,
    "so_no" VARCHAR(255) NOT NULL,
    "job_description" TEXT NOT NULL,
    "size" VARCHAR(255) NOT NULL,
    "class" VARCHAR(255) NOT NULL,
    "hoop" VARCHAR(255),
    "filler" VARCHAR(255),
    "inner_ring" VARCHAR(255),
    "outer_ring" VARCHAR(255),
    "thickness" VARCHAR(255),
    "noted_material" TEXT,
    "noted_size_od_id" TEXT,
    "noted_jobdesc" TEXT,
    "time_start" TIME(0) NOT NULL,
    "time_end" TIME(0) NOT NULL,
    "time_note" TEXT,
    "ganti_order_a" INTEGER,
    "repair_b" INTEGER,
    "material_tunggu_c" INTEGER,
    "operator_d" INTEGER,
    "maintenance_e" INTEGER,
    "checking_f" INTEGER,
    "finish_good_fg" INTEGER,
    "reject" INTEGER,
    "shift" SMALLINT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_se_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_gnm" (
    "id" SERIAL NOT NULL,
    "so_no" VARCHAR(255) NOT NULL,
    "job_description" TEXT NOT NULL,
    "size" VARCHAR(255) NOT NULL,
    "class" VARCHAR(255) NOT NULL,
    "type_1" VARCHAR(255),
    "type_2" VARCHAR(255),
    "thickness" VARCHAR(255),
    "material_noted" TEXT,
    "noted_jobdesc" TEXT,
    "noted_size_od_id" TEXT,
    "time_start" TIME(0) NOT NULL,
    "time_end" TIME(0) NOT NULL,
    "time_note" TEXT,
    "ganti_order_a" INTEGER,
    "repair_b" INTEGER,
    "material_tunggu_c" INTEGER,
    "operator_d" INTEGER,
    "maintenance_e" INTEGER,
    "checking_f" INTEGER,
    "finish_good_fg" INTEGER,
    "reject" INTEGER,
    "shift" SMALLINT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_gnm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_api_logs" (
    "id" SERIAL NOT NULL,
    "method" VARCHAR(10) NOT NULL,
    "path" VARCHAR(512) NOT NULL,
    "status_code" INTEGER NOT NULL,
    "duration_ms" INTEGER NOT NULL,
    "ip" VARCHAR(64),
    "request_body" JSONB,
    "response_body" JSONB,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_api_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_error_logs" (
    "id" SERIAL NOT NULL,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "code" VARCHAR(50),
    "route" VARCHAR(255),
    "method" VARCHAR(10),
    "request_body" JSONB,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_error_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbl_audit_logs" (
    "id" SERIAL NOT NULL,
    "table_name" VARCHAR(100) NOT NULL,
    "action" VARCHAR(10) NOT NULL,
    "record_id" INTEGER,
    "old_data" JSONB,
    "new_data" JSONB,
    "actor" VARCHAR(255),
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cs_kode_lhp" (
    "area" VARCHAR(10) NOT NULL,
    "kode" VARCHAR(40) NOT NULL,
    "size_norm" VARCHAR(60) NOT NULL DEFAULT '',
    "proses" VARCHAR(30) NOT NULL DEFAULT '',
    "nama_mc" VARCHAR(60) NOT NULL,
    "size" VARCHAR(60) NOT NULL DEFAULT '',
    "class_name" VARCHAR(60),
    "st" DECIMAL(10,6),
    "updated_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cs_kode_lhp_pkey" PRIMARY KEY ("area","kode","size_norm","proses")
);

-- CreateTable
CREATE TABLE "cs_mesin_alias" (
    "area" VARCHAR(10) NOT NULL,
    "jobdesc_norm" VARCHAR(80) NOT NULL,
    "nama_mc" VARCHAR(60) NOT NULL,
    "updated_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cs_mesin_alias_pkey" PRIMARY KEY ("area","jobdesc_norm")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_roles_name" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "uq_users_username" ON "users"("username");

-- CreateIndex
CREATE INDEX "idx_users_role_id" ON "users"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_permissions_code" ON "permissions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_permission_overrides_user_permission" ON "user_permission_overrides"("user_id", "permission_id");

-- CreateIndex
CREATE INDEX "idx_tbl_ring_satu_operator_id" ON "tbl_ring_satu"("operator_id");

-- CreateIndex
CREATE INDEX "idx_tbl_ring_satu_created_at" ON "tbl_ring_satu"("created_at");

-- CreateIndex
CREATE INDEX "idx_tbl_ring_dua_operator_id" ON "tbl_ring_dua"("operator_id");

-- CreateIndex
CREATE INDEX "idx_tbl_ring_dua_created_at" ON "tbl_ring_dua"("created_at");

-- CreateIndex
CREATE INDEX "idx_tbl_ring_tiga_operator_id" ON "tbl_ring_tiga"("operator_id");

-- CreateIndex
CREATE INDEX "idx_tbl_ring_tiga_created_at" ON "tbl_ring_tiga"("created_at");

-- CreateIndex
CREATE INDEX "idx_tbl_djg_operator_id" ON "tbl_djg"("operator_id");

-- CreateIndex
CREATE INDEX "idx_tbl_djg_created_at" ON "tbl_djg"("created_at");

-- CreateIndex
CREATE INDEX "idx_tbl_se_operator_id" ON "tbl_se"("operator_id");

-- CreateIndex
CREATE INDEX "idx_tbl_se_created_at" ON "tbl_se"("created_at");

-- CreateIndex
CREATE INDEX "idx_tbl_gnm_operator_id" ON "tbl_gnm"("operator_id");

-- CreateIndex
CREATE INDEX "idx_tbl_gnm_created_at" ON "tbl_gnm"("created_at");

-- CreateIndex
CREATE INDEX "idx_tbl_api_logs_created_at" ON "tbl_api_logs"("created_at");

-- CreateIndex
CREATE INDEX "idx_tbl_error_logs_created_at" ON "tbl_error_logs"("created_at");

-- CreateIndex
CREATE INDEX "idx_tbl_audit_logs_created_at" ON "tbl_audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "idx_kode_lhp_lookup" ON "cs_kode_lhp"("area", "nama_mc", "size_norm", "proses");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "fk_users_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "fk_role_permissions_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "fk_role_permissions_permission" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "fk_user_permission_overrides_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "fk_user_permission_overrides_permission" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_ring_satu" ADD CONSTRAINT "fk_ring_satu_operator" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_ring_dua" ADD CONSTRAINT "fk_ring_dua_operator" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_ring_tiga" ADD CONSTRAINT "fk_ring_tiga_operator" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_djg" ADD CONSTRAINT "fk_djg_operator" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_se" ADD CONSTRAINT "fk_se_operator" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbl_gnm" ADD CONSTRAINT "fk_gnm_operator" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

