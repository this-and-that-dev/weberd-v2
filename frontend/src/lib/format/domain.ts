import type { DbmsType } from "@prisma/client";

export const dbmsLabel: Record<DbmsType, string> = {
  ORACLE: "Oracle",
  POSTGRESQL: "PostgreSQL",
  MYSQL: "MySQL",
  MARIADB: "MariaDB",
  CLICKHOUSE: "ClickHouse",
};

export const dbmsLogoSrc: Record<DbmsType, string> = {
  ORACLE: "/dbms/oracle.svg",
  POSTGRESQL: "/dbms/postgresql.svg",
  MYSQL: "/dbms/mysql.svg",
  MARIADB: "/dbms/mariadb.svg",
  CLICKHOUSE: "/dbms/clickhouse.svg",
};

export function dbmsBadgeTone(dbmsType: DbmsType) {
  if (dbmsType === "POSTGRESQL") {
    return "blue";
  }

  if (dbmsType === "MARIADB") {
    return "green";
  }

  if (dbmsType === "ORACLE") {
    return "red";
  }

  if (dbmsType === "CLICKHOUSE") {
    return "slate";
  }

  return "orange";
}

export type ProjectMemberRoleLabel = "OWNER" | "EDITOR";

export const roleLabel: Record<ProjectMemberRoleLabel, string> = {
  OWNER: "소유자",
  EDITOR: "편집자",
};
