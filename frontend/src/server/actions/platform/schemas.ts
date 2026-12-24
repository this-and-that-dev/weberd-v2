import { DbmsType, RelationshipType, TableConstraintType } from "@prisma/client";
import { z } from "zod";

const optionalText = z.preprocess(
  (value) => value ?? "",
  z
    .string()
    .trim()
    .transform((value) => (value.length > 0 ? value : null)),
);

const optionalInt = z.preprocess((value) => {
  if (value === undefined || value === null || String(value).trim() === "") {
    return null;
  }

  return Number(value);
}, z.number().int().min(0).nullable());

const editLockTokenSchema = {
  editLockToken: z.string().trim().optional(),
};

export const projectSchema = z.object({
  name: z.string().trim().min(1, "프로젝트명을 입력하세요.").max(80),
  description: optionalText,
  dbmsType: z
    .string()
    .trim()
    .min(1, "DBMS를 선택해 주세요.")
    .pipe(
      z.nativeEnum(DbmsType, {
        message: "DBMS를 선택해 주세요.",
      }),
    ),
});

export const updateProjectSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().trim().min(1, "프로젝트명을 입력하세요.").max(80),
  description: optionalText,
  returnTo: z.string().optional(),
});

export const updateProjectShareLinkSchema = z.object({
  projectId: z.string().min(1),
  isShareEnabled: z.preprocess((value) => value === "on" || value === "true", z.boolean()),
  returnTo: z.string().optional(),
});

export const deleteProjectSchema = z.object({
  projectId: z.string().min(1),
  projectName: z.string().min(1),
  confirmName: z.string().min(1),
});

export const folderSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().trim().min(1, "업무 폴더명을 입력하세요.").max(80),
  description: optionalText,
});

export const updateFolderSchema = folderSchema.extend({
  folderId: z.string().min(1),
});

export const deleteFolderSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  confirmed: z.literal("on"),
});

export const tableSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  name: z.string().trim().min(1, "테이블명을 입력하세요.").max(80),
  displayName: optionalText,
  secondaryName: optionalText,
  description: optionalText,
});

export const updateTableSchema = tableSchema.extend({
  diagramId: z.string().min(1),
  ...editLockTokenSchema,
  tableId: z.string().min(1),
  returnTo: z.string().optional(),
});

export const deleteTableSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  tableId: z.string().min(1),
  confirmed: z.literal("on"),
});

export const duplicateTableSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  tableId: z.string().min(1),
});

export const updateTablePositionSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  tableId: z.string().min(1),
  positionX: z.coerce.number().finite().optional(),
  positionY: z.coerce.number().finite().optional(),
  width: z.coerce.number().finite().min(220).max(520).optional(),
  height: z.coerce.number().finite().min(120).max(520).optional(),
}).refine(
  (value) =>
    (value.positionX !== undefined && value.positionY !== undefined) ||
    value.width !== undefined ||
    value.height !== undefined,
  {
    message: "저장할 테이블 위치 또는 크기를 입력하세요.",
  },
);

export const updateTablePositionsSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  tables: z
    .array(
      z.object({
        tableId: z.string().min(1),
        positionX: z.coerce.number().finite(),
        positionY: z.coerce.number().finite(),
        width: z.coerce.number().finite().min(220).max(520).optional(),
        height: z.coerce.number().finite().min(120).max(520).optional(),
      }),
    )
    .min(1, "저장할 테이블 위치를 입력하세요."),
});

const textNoteFontSizeSchema = z.coerce.number().int().refine((value) => [12, 14, 16, 18, 20, 24].includes(value), {
  message: "텍스트 크기를 확인하세요.",
});

export const createTextNoteSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  content: z.string().trim().min(1, "텍스트를 입력하세요.").max(500, "텍스트는 500자 이하로 입력하세요."),
  positionX: z.coerce.number().finite(),
  positionY: z.coerce.number().finite(),
  width: z.coerce.number().finite().min(120).max(520).default(220),
  height: z.coerce.number().finite().min(48).max(320).default(96),
  fontSize: textNoteFontSizeSchema.default(16),
});

export const updateTextNoteSchema = createTextNoteSchema.partial({
  content: true,
  positionX: true,
  positionY: true,
  width: true,
  height: true,
  fontSize: true,
}).extend({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  textNoteId: z.string().min(1),
}).refine(
  (value) =>
    value.content !== undefined ||
    value.positionX !== undefined ||
    value.positionY !== undefined ||
    value.width !== undefined ||
    value.height !== undefined ||
    value.fontSize !== undefined,
  {
    message: "저장할 텍스트 변경값을 입력하세요.",
  },
);

export const deleteTextNoteSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  textNoteId: z.string().min(1),
});

export const arrangeDiagramSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
});

export const columnSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  tableId: z.string().min(1),
  name: z.string().trim().min(1, "컬럼명을 입력하세요.").max(80),
  displayName: optionalText,
  type: z.string().trim().min(1, "타입을 입력하세요.").max(80),
  length: optionalInt,
  scale: optionalInt,
  notNull: z.preprocess((value) => value === "on", z.boolean()).default(false),
  isPrimaryKey: z.preprocess((value) => value === "on", z.boolean()).default(false),
  defaultValue: optionalText,
  description: optionalText,
  returnTo: z.string().optional(),
});

export const bulkColumnSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  ...editLockTokenSchema,
  tableId: z.string().min(1),
  returnTo: z.string().optional(),
});

export const reorderColumnSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  tableId: z.string().min(1),
  columnId: z.string().min(1),
  direction: z.enum(["up", "down"]),
  returnTo: z.string().optional(),
});

export const updateColumnSchema = columnSchema.extend({
  columnId: z.string().min(1),
});

export const bulkUpdateColumnsSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  tableId: z.string().min(1),
  applyNotNull: z.preprocess((value) => value === "on", z.boolean()).default(false),
  notNull: z.preprocess((value) => value === "on", z.boolean()).default(false),
  applyDefaultValue: z.preprocess((value) => value === "on", z.boolean()).default(false),
  defaultValue: optionalText,
  applyDescription: z.preprocess((value) => value === "on", z.boolean()).default(false),
  description: optionalText,
  returnTo: z.string().optional(),
});

export const deleteColumnSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  tableId: z.string().min(1),
  columnId: z.string().min(1),
  returnTo: z.string().optional(),
});

export const constraintSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  ...editLockTokenSchema,
  tableId: z.string().min(1),
  constraintId: z.string().optional(),
  type: z.nativeEnum(TableConstraintType),
  name: optionalText.optional(),
  columnIds: z.array(z.string()).optional(),
  returnTo: z.string().optional(),
});

export const deleteConstraintSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  ...editLockTokenSchema,
  tableId: z.string().min(1),
  constraintId: z.string().min(1),
  returnTo: z.string().optional(),
});

export const updateConstraintNamingRulesSchema = z.object({
  projectId: z.string().min(1),
  pkPrefix: z.string().trim().min(1, "PK 접두어를 입력하세요.").max(20),
  ukPrefix: z.string().trim().min(1, "UK 접두어를 입력하세요.").max(20),
  indexPrefix: z.string().trim().min(1, "INDEX 접두어를 입력하세요.").max(20),
  separator: z.string().trim().min(1, "구분자를 입력하세요.").max(3),
  pkFormat: z.string().trim().min(1, "PK 포맷을 입력하세요.").max(80),
  ukFormat: z.string().trim().min(1, "UK 포맷을 입력하세요.").max(80),
  indexFormat: z.string().trim().min(1, "INDEX 포맷을 입력하세요.").max(80),
  returnTo: z.string().optional(),
});

export const relationshipSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  ...editLockTokenSchema,
  relationshipType: z.nativeEnum(RelationshipType).default(RelationshipType.MANY_TO_ONE),
  foreignKeyTableId: z.string().min(1),
  foreignKeyColumnId: z.string().min(1),
  referencedTableId: z.string().min(1),
  referencedColumnId: z.string().min(1),
  newForeignKeyColumnName: optionalText,
  newForeignKeyColumnType: optionalText,
  createUniqueConstraint: z.preprocess((value) => value === "on", z.boolean()).default(false),
  returnTo: z.string().optional(),
});

export const deleteRelationshipSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  ...editLockTokenSchema,
  relationshipId: z.string().min(1),
  returnTo: z.string().optional(),
});

export const updateRelationshipRouteSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  ...editLockTokenSchema,
  relationshipId: z.string().min(1),
  bendOffsetX: z.coerce.number().finite(),
  bendOffsetY: z.coerce.number().finite(),
  sourceOffsetY: z.coerce.number().finite().default(0),
  targetOffsetX: z.coerce.number().finite().default(0),
  targetOffsetY: z.coerce.number().finite().default(0),
  targetCornerOffsetY: z.coerce.number().finite().default(0),
  routeWaypoints: z.string().optional(),
  returnTo: z.string().optional(),
});

export const saveColumnGridSchema = z.object({
  projectId: z.string().min(1),
  folderId: z.string().min(1),
  diagramId: z.string().min(1),
  ...editLockTokenSchema,
  tableId: z.string().min(1),
  columnId: z.string().optional(),
  name: z.string().trim().optional(),
  displayName: optionalText.optional(),
  type: z.string().trim().optional(),
  length: optionalInt.optional(),
  scale: optionalInt.optional(),
  notNull: z.preprocess((value) => value === "on", z.boolean()).default(false),
  isPrimaryKey: z.preprocess((value) => value === "on", z.boolean()).default(false),
  defaultValue: optionalText.optional(),
  description: optionalText.optional(),
  returnTo: z.string().optional(),
});

export const saveColumnGridUpdateRowSchema = z.object({
  columnId: z.string().min(1),
  name: z.string().trim().min(1, "컬럼명을 입력하세요."),
  displayName: optionalText.optional(),
  type: z.string().trim().min(1, "컬럼 타입을 선택하세요."),
  length: optionalInt.optional(),
  scale: optionalInt.optional(),
  notNull: z.preprocess((value) => value === "on", z.boolean()).default(false),
  isPrimaryKey: z.preprocess((value) => value === "on", z.boolean()).default(false),
  defaultValue: optionalText.optional(),
  description: optionalText.optional(),
});

export const addMemberSchema = z.object({
  projectId: z.string().min(1),
  userId: z.string().optional(),
  initialMemberIds: z.array(z.string().min(1, "추가할 멤버를 선택하세요.")).optional(),
  userIds: z.array(z.string().min(1, "추가할 멤버를 선택하세요.")).optional(),
  returnTo: z.string().optional(),
});

export const removeMemberSchema = z.object({
  projectId: z.string().min(1),
  memberId: z.string().min(1),
  returnTo: z.string().optional(),
});

export const importErdFileSchema = z.object({
  projectId: z.string().min(1),
  format: z.string().optional(),
  selection: z.string().optional(),
  sourceType: z.enum(["file", "ddl"]).default("file"),
  ddlText: z.string().optional(),
});

export function readForm(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

export function readFormList(formData: FormData, key: string) {
  return Array.from(new Set(
    formData
      .getAll(key)
      .map((value) => String(value).trim())
      .filter((value) => value.length > 0),
  ));
}
