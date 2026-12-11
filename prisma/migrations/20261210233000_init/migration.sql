-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "data_origin" AS ENUM ('CSV', 'REGISTRY');

-- CreateEnum
CREATE TYPE "retrieval_status" AS ENUM ('PRESENT', 'MISSING', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "criterion_code" AS ENUM ('REVENUE', 'EMPLOYEE_COUNT', 'NAF_CODE', 'REGION', 'NET_INCOME');

-- CreateEnum
CREATE TYPE "comparison_operator" AS ENUM ('BETWEEN_INCLUSIVE', 'STARTS_WITH_ANY', 'EQUALS', 'GREATER_THAN');

-- CreateTable
CREATE TABLE "entities" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "entities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "entity_id" UUID NOT NULL,
    "token" VARCHAR(120) NOT NULL,
    "display_name" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "targets" (
    "id" UUID NOT NULL,
    "siren" VARCHAR(9) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "entity_id" UUID NOT NULL,
    "revenue" DECIMAL(14,2),
    "revenue_origin" "data_origin",
    "revenue_obtained_at" TIMESTAMPTZ(3),
    "revenue_retrieval_status" "retrieval_status" NOT NULL DEFAULT 'MISSING',
    "employeeCount" INTEGER,
    "employee_count_origin" "data_origin",
    "employee_count_obtained_at" TIMESTAMPTZ(3),
    "employee_count_retrieval_status" "retrieval_status" NOT NULL DEFAULT 'MISSING',
    "naf_code" VARCHAR(10),
    "naf_code_origin" "data_origin",
    "naf_code_obtained_at" TIMESTAMPTZ(3),
    "naf_code_retrieval_status" "retrieval_status" NOT NULL DEFAULT 'MISSING',
    "region" VARCHAR(100),
    "region_origin" "data_origin",
    "region_obtained_at" TIMESTAMPTZ(3),
    "region_retrieval_status" "retrieval_status" NOT NULL DEFAULT 'MISSING',
    "net_income" DECIMAL(14,2),
    "net_income_origin" "data_origin",
    "net_income_obtained_at" TIMESTAMPTZ(3),
    "net_income_retrieval_status" "retrieval_status" NOT NULL DEFAULT 'MISSING',
    "latest_score" DECIMAL(6,2),
    "latest_completeness" DECIMAL(6,2),
    "latest_calculated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scoring_parameters" (
    "id" UUID NOT NULL,
    "criterion" "criterion_code" NOT NULL,
    "weight" DECIMAL(8,2) NOT NULL,
    "operator" "comparison_operator" NOT NULL,
    "rule_config" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "config_version" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "scoring_parameters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calculations" (
    "id" UUID NOT NULL,
    "target_id" UUID NOT NULL,
    "score" DECIMAL(6,2),
    "completeness" DECIMAL(6,2) NOT NULL,
    "total_weight" DECIMAL(8,2) NOT NULL,
    "known_weight" DECIMAL(8,2) NOT NULL,
    "unknown_weight" DECIMAL(8,2) NOT NULL,
    "unavailable_weight" DECIMAL(8,2) NOT NULL,
    "matched_weight" DECIMAL(8,2) NOT NULL,
    "calculable" BOOLEAN NOT NULL,
    "reason" VARCHAR(300),
    "parameters_version" INTEGER NOT NULL,
    "input_snapshot" JSONB NOT NULL,
    "criteria_snapshot" JSONB NOT NULL,
    "parameters_snapshot" JSONB NOT NULL,
    "calculated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "calculations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "entities_code_key" ON "entities"("code");

-- CreateIndex
CREATE UNIQUE INDEX "users_token_key" ON "users"("token");

-- CreateIndex
CREATE INDEX "users_entity_id_idx" ON "users"("entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "targets_siren_key" ON "targets"("siren");

-- CreateIndex
CREATE INDEX "targets_entity_id_latest_score_idx" ON "targets"("entity_id", "latest_score");

-- CreateIndex
CREATE INDEX "targets_entity_id_latest_completeness_idx" ON "targets"("entity_id", "latest_completeness");

-- CreateIndex
CREATE INDEX "targets_entity_id_name_idx" ON "targets"("entity_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "scoring_parameters_criterion_key" ON "scoring_parameters"("criterion");

-- CreateIndex
CREATE INDEX "calculations_target_id_calculated_at_idx" ON "calculations"("target_id", "calculated_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "targets" ADD CONSTRAINT "targets_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calculations" ADD CONSTRAINT "calculations_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "targets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

