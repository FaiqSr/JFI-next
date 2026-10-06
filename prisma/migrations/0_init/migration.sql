-- CreateTable
CREATE TABLE `roles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,
    `description` VARCHAR(255) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_roles_name`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(100) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `role_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_users_username`(`username`),
    INDEX `idx_users_role_id`(`role_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permissions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_permissions_code`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permissions` (
    `role_id` INTEGER NOT NULL,
    `permission_id` INTEGER NOT NULL,

    PRIMARY KEY (`role_id`, `permission_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_permission_overrides` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `permission_id` INTEGER NOT NULL,
    `effect` ENUM('ALLOW', 'DENY') NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_user_permission_overrides_user_permission`(`user_id`, `permission_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_ring_satu` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `job_description` TEXT NOT NULL,
    `noted_jobdesc` TEXT NULL,
    `so_no` VARCHAR(255) NOT NULL,
    `material_type` VARCHAR(255) NOT NULL,
    `product_name` VARCHAR(255) NOT NULL,
    `size` VARCHAR(255) NOT NULL,
    `class` VARCHAR(255) NOT NULL,
    `thickness` VARCHAR(255) NULL,
    `noted_size_od_id` TEXT NULL,
    `time_start` TIME(0) NOT NULL,
    `time_end` TIME(0) NOT NULL,
    `time_note` TEXT NULL,
    `ganti_order_a` INTEGER NULL,
    `repair_b` INTEGER NULL,
    `material_tunggu_c` INTEGER NULL,
    `operator_d` INTEGER NULL,
    `maintenance_e` INTEGER NULL,
    `checking_f` INTEGER NULL,
    `finish_good_fg` INTEGER NULL,
    `reject` INTEGER NULL,
    `shift` TINYINT NULL,
    `material_noted` TEXT NULL,
    `operator_id` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_ring_satu_operator_id`(`operator_id`),
    INDEX `idx_tbl_ring_satu_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_ring_dua` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `job_description` TEXT NOT NULL,
    `noted_jobdesc` TEXT NULL,
    `so_no` VARCHAR(255) NOT NULL,
    `material_type` VARCHAR(255) NOT NULL,
    `product_name` VARCHAR(255) NOT NULL,
    `size` VARCHAR(255) NOT NULL,
    `class` VARCHAR(255) NOT NULL,
    `thickness` VARCHAR(255) NULL,
    `noted_size_od_id` TEXT NULL,
    `time_start` TIME(0) NOT NULL,
    `time_end` TIME(0) NOT NULL,
    `time_note` TEXT NULL,
    `ganti_order_a` INTEGER NULL,
    `repair_b` INTEGER NULL,
    `material_tunggu_c` INTEGER NULL,
    `operator_d` INTEGER NULL,
    `maintenance_e` INTEGER NULL,
    `checking_f` INTEGER NULL,
    `finish_good_fg` INTEGER NULL,
    `reject` INTEGER NULL,
    `shift` TINYINT NULL,
    `material_noted` TEXT NULL,
    `operator_id` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_ring_dua_operator_id`(`operator_id`),
    INDEX `idx_tbl_ring_dua_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_ring_tiga` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `job_description` TEXT NOT NULL,
    `noted_jobdesc` TEXT NULL,
    `so_no` VARCHAR(255) NOT NULL,
    `material_type` VARCHAR(255) NOT NULL,
    `product_name` VARCHAR(255) NOT NULL,
    `size` VARCHAR(255) NOT NULL,
    `class` VARCHAR(255) NOT NULL,
    `thickness` VARCHAR(255) NULL,
    `noted_size_od_id` TEXT NULL,
    `time_start` TIME(0) NOT NULL,
    `time_end` TIME(0) NOT NULL,
    `time_note` TEXT NULL,
    `ganti_order_a` INTEGER NULL,
    `repair_b` INTEGER NULL,
    `material_tunggu_c` INTEGER NULL,
    `operator_d` INTEGER NULL,
    `maintenance_e` INTEGER NULL,
    `checking_f` INTEGER NULL,
    `finish_good_fg` INTEGER NULL,
    `reject` INTEGER NULL,
    `shift` TINYINT NULL,
    `material_noted` TEXT NULL,
    `operator_id` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_ring_tiga_operator_id`(`operator_id`),
    INDEX `idx_tbl_ring_tiga_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_djg` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_name` VARCHAR(255) NOT NULL,
    `so_no` VARCHAR(255) NOT NULL,
    `job_description` TEXT NOT NULL,
    `type_product` VARCHAR(255) NOT NULL,
    `inner_diameter` VARCHAR(255) NULL,
    `outer_diameter` VARCHAR(255) NULL,
    `thickness` VARCHAR(255) NULL,
    `time_start` TIME(0) NOT NULL,
    `time_end` TIME(0) NOT NULL,
    `time_note` TEXT NULL,
    `fg` INTEGER NULL,
    `metal` VARCHAR(255) NULL,
    `filler` VARCHAR(255) NULL,
    `rework` INTEGER NULL,
    `noted_jobdesc` TEXT NULL,
    `noted_size_od_id` TEXT NULL,
    `material_noted` TEXT NULL,
    `reject` INTEGER NULL,
    `shift` TINYINT NULL,
    `operator_id` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_djg_operator_id`(`operator_id`),
    INDEX `idx_tbl_djg_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_se` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `so_no` VARCHAR(255) NOT NULL,
    `job_description` TEXT NOT NULL,
    `size` VARCHAR(255) NOT NULL,
    `class` VARCHAR(255) NOT NULL,
    `hoop` VARCHAR(255) NULL,
    `filler` VARCHAR(255) NULL,
    `inner_ring` VARCHAR(255) NULL,
    `outer_ring` VARCHAR(255) NULL,
    `thickness` VARCHAR(255) NULL,
    `noted_material` TEXT NULL,
    `noted_size_od_id` TEXT NULL,
    `noted_jobdesc` TEXT NULL,
    `time_start` TIME(0) NOT NULL,
    `time_end` TIME(0) NOT NULL,
    `time_note` TEXT NULL,
    `ganti_order_a` INTEGER NULL,
    `repair_b` INTEGER NULL,
    `material_tunggu_c` INTEGER NULL,
    `operator_d` INTEGER NULL,
    `maintenance_e` INTEGER NULL,
    `checking_f` INTEGER NULL,
    `finish_good_fg` INTEGER NULL,
    `reject` INTEGER NULL,
    `shift` TINYINT NULL,
    `operator_id` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_se_operator_id`(`operator_id`),
    INDEX `idx_tbl_se_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_gnm` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `so_no` VARCHAR(255) NOT NULL,
    `job_description` TEXT NOT NULL,
    `size` VARCHAR(255) NOT NULL,
    `class` VARCHAR(255) NOT NULL,
    `type_1` VARCHAR(255) NULL,
    `type_2` VARCHAR(255) NULL,
    `thickness` VARCHAR(255) NULL,
    `material_noted` TEXT NULL,
    `noted_jobdesc` TEXT NULL,
    `noted_size_od_id` TEXT NULL,
    `time_start` TIME(0) NOT NULL,
    `time_end` TIME(0) NOT NULL,
    `time_note` TEXT NULL,
    `ganti_order_a` INTEGER NULL,
    `repair_b` INTEGER NULL,
    `material_tunggu_c` INTEGER NULL,
    `operator_d` INTEGER NULL,
    `maintenance_e` INTEGER NULL,
    `checking_f` INTEGER NULL,
    `finish_good_fg` INTEGER NULL,
    `reject` INTEGER NULL,
    `shift` TINYINT NULL,
    `operator_id` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_gnm_operator_id`(`operator_id`),
    INDEX `idx_tbl_gnm_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_api_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `method` VARCHAR(10) NOT NULL,
    `path` VARCHAR(512) NOT NULL,
    `status_code` INTEGER NOT NULL,
    `duration_ms` INTEGER NOT NULL,
    `ip` VARCHAR(64) NULL,
    `request_body` JSON NULL,
    `response_body` JSON NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_api_logs_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_error_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `message` TEXT NOT NULL,
    `stack` TEXT NULL,
    `code` VARCHAR(50) NULL,
    `route` VARCHAR(255) NULL,
    `method` VARCHAR(10) NULL,
    `request_body` JSON NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_error_logs_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tbl_audit_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `table_name` VARCHAR(100) NOT NULL,
    `action` VARCHAR(10) NOT NULL,
    `record_id` INTEGER NULL,
    `old_data` JSON NULL,
    `new_data` JSON NULL,
    `actor` VARCHAR(255) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_tbl_audit_logs_created_at`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cs_kode_lhp` (
    `area` VARCHAR(10) NOT NULL,
    `kode` VARCHAR(40) NOT NULL,
    `size_norm` VARCHAR(60) NOT NULL DEFAULT '',
    `proses` VARCHAR(30) NOT NULL DEFAULT '',
    `nama_mc` VARCHAR(60) NOT NULL,
    `size` VARCHAR(60) NOT NULL DEFAULT '',
    `class_name` VARCHAR(60) NULL,
    `st` DECIMAL(10, 6) NULL,
    `source` VARCHAR(20) NOT NULL DEFAULT 'import',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_kode_lhp_lookup`(`area`, `nama_mc`, `size_norm`, `proses`),
    PRIMARY KEY (`area`, `kode`, `size_norm`, `proses`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cs_mesin_alias` (
    `area` VARCHAR(10) NOT NULL,
    `jobdesc_norm` VARCHAR(80) NOT NULL,
    `nama_mc` VARCHAR(60) NOT NULL,
    `is_confirmed` BOOLEAN NOT NULL DEFAULT false,
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    PRIMARY KEY (`area`, `jobdesc_norm`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `fk_role_permissions_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `fk_role_permissions_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_permission_overrides` ADD CONSTRAINT `fk_user_permission_overrides_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_permission_overrides` ADD CONSTRAINT `fk_user_permission_overrides_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tbl_ring_satu` ADD CONSTRAINT `fk_ring_satu_operator` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tbl_ring_dua` ADD CONSTRAINT `fk_ring_dua_operator` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tbl_ring_tiga` ADD CONSTRAINT `fk_ring_tiga_operator` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tbl_djg` ADD CONSTRAINT `fk_djg_operator` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tbl_se` ADD CONSTRAINT `fk_se_operator` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tbl_gnm` ADD CONSTRAINT `fk_gnm_operator` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

