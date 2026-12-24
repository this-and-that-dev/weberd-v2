import { DbmsType, TableConstraintType } from "@prisma/client";
import { z } from "zod";

export const erdExchangeFormats = ["json", "erwin-xml", "cwm-xmi", "ddl"] as const;
export type ErdExchangeFormat = (typeof erdExchangeFormats)[number];

const nullableString = z.string().nullable().optional();

export const erdExchangeSchema = z.object({
  version: z.literal(1),
  source: z.string().default("weberd"),
  dbms: z.nativeEnum(DbmsType),
  folder: z.object({
    name: z.string().trim().min(1),
    description: nullableString,
  }),
  diagram: z.object({
    name: z.string().trim().min(1),
    description: nullableString,
  }),
  tables: z.array(
    z.object({
      key: z.string().trim().min(1),
      name: z.string().trim().min(1),
      displayName: nullableString,
      secondaryName: nullableString,
      description: nullableString,
      positionX: z.number().finite().nullable().optional(),
      positionY: z.number().finite().nullable().optional(),
      columns: z.array(
        z.object({
          key: z.string().trim().min(1),
          name: z.string().trim().min(1),
          displayName: nullableString,
          type: z.string().trim().min(1),
          length: z.number().int().min(0).nullable().optional(),
          precision: z.number().int().min(0).nullable().optional(),
          scale: z.number().int().min(0).nullable().optional(),
          nullable: z.boolean().default(true),
          defaultValue: nullableString,
          description: nullableString,
          isPrimaryKey: z.boolean().default(false),
          isUnique: z.boolean().default(false),
          isIndexed: z.boolean().default(false),
          sortOrder: z.number().int().min(1).optional(),
        }),
      ),
      constraints: z.array(
        z.object({
          key: z.string().trim().min(1),
          type: z.nativeEnum(TableConstraintType),
          name: z.string().trim().min(1),
          columnKeys: z.array(z.string().trim().min(1)).min(1),
        }),
      ).default([]),
    }),
  ),
  folderByTableKey: z.record(z.string(), z.string()).optional(),
  relationships: z.array(
    z.object({
      key: z.string().trim().min(1),
      foreignKeyTableKey: z.string().trim().min(1),
      foreignKeyColumnKey: z.string().trim().min(1),
      referencedTableKey: z.string().trim().min(1),
      referencedColumnKey: z.string().trim().min(1),
    }),
  ).default([]),
});

export type ErdExchangeDocument = z.infer<typeof erdExchangeSchema>;

export type ErdImportSelection = {
  documents: {
    documentIndex: number;
    tableKeys: string[];
  }[];
};

export type ErdImportPreview = {
  fileName: string;
  format: ErdExchangeFormat;
  dbms: DbmsType;
  documentCount: number;
  totals: {
    tables: number;
    columns: number;
    constraints: number;
    relationships: number;
  };
  documents: {
    documentIndex: number;
    folderName: string;
    diagramName: string;
    tables: number;
    columns: number;
    constraints: number;
    relationships: number;
    tableItems: {
      key: string;
      name: string;
      displayName: string | null;
      columnCount: number;
      constraintCount: number;
      relationshipCount: number;
    }[];
  }[];
  issues: {
    type: "duplicate-column";
    severity: "blocking";
    documentIndex: number;
    folderName: string;
    diagramName: string;
    tableKey: string;
    tableName: string;
    tableDisplayName: string | null;
    columnName: string;
    normalizedColumnName: string;
    action: string;
    occurrences: {
      sortOrder: number;
      name: string;
      displayName: string | null;
      type: string;
    }[];
  }[];
  blockingIssueCount: number;
  warningCount: number;
  warnings: string[];
};
