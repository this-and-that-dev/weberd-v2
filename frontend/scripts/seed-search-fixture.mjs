#!/usr/bin/env node

import { Client } from "pg";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import crypto from "node:crypto";

function loadEnv() {
  const envPath = resolve(process.cwd(), ".env");
  let file = "";

  try {
    file = readFileSync(envPath, "utf-8");
  } catch {
    return;
  }

  for (const rawLine of file.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const index = line.indexOf("=");
    if (index === -1) {
      continue;
    }

    const key = line.slice(0, index);
    const value = line.slice(index + 1).replace(/^['"]|['"]$/g, "");
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function parseProjectIdFromArgs() {
  const prefixed = process.argv.find((arg) => arg.startsWith("--project-id="))?.split("=")[1];
  const shorthand = process.argv.find((arg) => arg.startsWith("--project="))?.split("=")[1];
  return prefixed || shorthand || process.argv[2];
}

async function main() {
  loadEnv();
  const projectId = parseProjectIdFromArgs();

  if (!projectId) {
    console.error(
      "[seed-search-fixture] projectId is required. usage: node scripts/seed-search-fixture.mjs --project-id=<projectId>",
    );
    return process.exit(1);
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("[seed-search-fixture] DATABASE_URL is required.");
    return process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    const project = await client.query(`SELECT id FROM "Project" WHERE id = $1`, [projectId]);
    if (project.rowCount === 0) {
      console.error(`[seed-search-fixture] project not found: ${projectId}`);
      return process.exit(1);
    }

    const folderResult = await client.query(
      `SELECT id FROM "ErdFolder" WHERE "projectId" = $1 ORDER BY "createdAt" ASC LIMIT 1`,
      [projectId],
    );
    let folderId = folderResult.rows[0]?.id;

    if (!folderId) {
      const createdFolder = await client.query(
        `INSERT INTO "ErdFolder" ("id", "projectId", "name", "nameKey", "description", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
         RETURNING id`,
        [
          `cuid_${crypto.randomUUID()}`,
          projectId,
          "기본 업무 폴더",
          `seed_default_folder_${crypto.randomUUID()}`,
          "검색 테스트용 더미 데이터 생성 폴더",
        ],
      );
      folderId = createdFolder.rows[0].id;
    }

    const diagramResult = await client.query(
      `SELECT id FROM "Diagram" WHERE "folderId" = $1 ORDER BY "createdAt" ASC LIMIT 1`,
      [folderId],
    );
    let diagramId = diagramResult.rows[0]?.id;

    if (!diagramId) {
      const createdDiagram = await client.query(
        `INSERT INTO "Diagram" ("id", "projectId", "folderId", "name", "description", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
         RETURNING id`,
        [
          `cuid_${crypto.randomUUID()}`,
          projectId,
          folderId,
          "테스트 다이어그램",
          "테이블/컬럼 검색 기능 테스트용 샘플",
        ],
      );
      diagramId = createdDiagram.rows[0].id;
    }

    const tableRows = await client.query(
      `SELECT "name" FROM "TableNode" WHERE "diagramId" = $1 AND "projectId" = $2`,
      [diagramId, projectId],
    );
    const existing = new Set(tableRows.rows.map((row) => row.name));

    const createdTableIds = {};

    if (!existing.has("users")) {
      const createdTable = await client.query(
        `INSERT INTO "TableNode" ("id", "projectId", "diagramId", "name", "displayName", "description", "positionX", "positionY", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
         RETURNING id`,
        [
          `cuid_${crypto.randomUUID()}`,
          projectId,
          diagramId,
          "users",
          "사용자",
          "테스트 사용자 테이블",
          80,
          80,
        ],
      );
      createdTableIds.users = createdTable.rows[0].id;

      await client.query(
        `INSERT INTO "ColumnDefinition"
          ("id","projectId","tableId","name","type","length","precision","scale","notNull","defaultValue","description","isPrimaryKey","isUnique","isIndexed","sortOrder","createdAt","updatedAt")
         VALUES
          ($1,$2,$3,'id','uuid',NULL,NULL,NULL,true,NULL,NULL,true,true,false,1,NOW(),NOW()),
          ($4,$5,$6,'name','varchar',64,NULL,NULL,true,NULL,NULL,false,false,false,2,NOW(),NOW()),
          ($7,$8,$9,'email','varchar',128,NULL,NULL,true,NULL,NULL,false,true,false,3,NOW(),NOW())`,
        [
          `cuid_${crypto.randomUUID()}`,
          projectId,
          createdTable.rows[0].id,
          `cuid_${crypto.randomUUID()}`,
          projectId,
          createdTable.rows[0].id,
          `cuid_${crypto.randomUUID()}`,
          projectId,
          createdTable.rows[0].id,
        ],
      );
    }

    if (!existing.has("orders")) {
      const createdTable = await client.query(
        `INSERT INTO "TableNode" ("id", "projectId", "diagramId", "name", "displayName", "description", "positionX", "positionY", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
         RETURNING id`,
        [
          `cuid_${crypto.randomUUID()}`,
          projectId,
          diagramId,
          "orders",
          "주문",
          "테스트 주문 테이블",
          360,
          220,
        ],
      );
      createdTableIds.orders = createdTable.rows[0].id;

      await client.query(
        `INSERT INTO "ColumnDefinition"
          ("id","projectId","tableId","name","type","length","precision","scale","notNull","defaultValue","description","isPrimaryKey","isUnique","isIndexed","sortOrder","createdAt","updatedAt")
         VALUES
          ($1,$2,$3,'id','uuid',NULL,NULL,NULL,true,NULL,NULL,true,true,false,1,NOW(),NOW()),
          ($4,$5,$6,'user_id','uuid',NULL,NULL,NULL,true,NULL,NULL,false,false,false,2,NOW(),NOW()),
          ($7,$8,$9,'status','varchar',32,NULL,NULL,true,NULL,NULL,false,false,false,3,NOW(),NOW())`,
        [
          `cuid_${crypto.randomUUID()}`,
          projectId,
          createdTable.rows[0].id,
          `cuid_${crypto.randomUUID()}`,
          projectId,
          createdTable.rows[0].id,
          `cuid_${crypto.randomUUID()}`,
          projectId,
          createdTable.rows[0].id,
        ],
      );
    }

    console.log(`[seed-search-fixture] done for projectId=${projectId}`);
    console.log(createdTableIds.users ? ` - users table: ${createdTableIds.users}` : " - users table: already exists");
    console.log(createdTableIds.orders ? ` - orders table: ${createdTableIds.orders}` : " - orders table: already exists");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("[seed-search-fixture] failed", error);
  process.exit(1);
});
