export type SampleErdColumn = {
  id: string;
  name: string;
  type: string;
  key?: "PK" | "FK" | "IDX";
};

export type SampleErdTable = {
  id: string;
  name: string;
  displayName: string;
  x: number;
  y: number;
  width: number;
  height: number;
  columns: SampleErdColumn[];
};

export type SampleErdRelationship = {
  id: string;
  sourceTableId: string;
  targetTableId: string;
  label: "1:1" | "1:N" | "N:M";
};

export type SampleErdData = {
  tables: SampleErdTable[];
  relationships: SampleErdRelationship[];
};

const tableGroups = ["사용자", "주문", "상품", "정산", "권한", "알림", "로그", "콘텐츠"];
const columnTypes = ["uuid", "varchar(120)", "bigint", "timestamp", "boolean", "jsonb", "decimal(12,2)"];

export function generateSampleErdData({
  relationshipCount = 3,
  tableCount = 3,
}: {
  relationshipCount?: number;
  tableCount?: number;
} = {}): SampleErdData {
  const tables = Array.from({ length: tableCount }, (_, index) => {
    const columnsPerRow = tableCount <= 3 ? 2 : tableCount <= 5 ? 3 : 8;
    const row = Math.floor(index / columnsPerRow);
    const col = index % columnsPerRow;
    const columnCount = 7 + (index % 8);
    const groupName = tableGroups[index % tableGroups.length];

    return {
      id: `table-${index + 1}`,
      name: `${groupName.toLowerCase()}_${String(index + 1).padStart(2, "0")}`,
      displayName: `${groupName} 테이블 ${index + 1}`,
      x: 80 + col * 330 + (row % 2) * 120,
      y: 80 + row * 270,
      width: 240,
      height: 190,
      columns: Array.from({ length: columnCount }, (_, columnIndex) => ({
        id: `table-${index + 1}-column-${columnIndex + 1}`,
        name: columnIndex === 0 ? "id" : `${groupName.toLowerCase()}_${columnIndex}`,
        type: columnTypes[(index + columnIndex) % columnTypes.length],
        key: getColumnKey(index, columnIndex),
      })),
    };
  });

  const relationships = Array.from({ length: relationshipCount }, (_, index) => {
    const sourceIndex = index % tableCount;
    const targetIndex = (index * 7 + 5) % tableCount;
    const normalizedTargetIndex = targetIndex === sourceIndex ? (targetIndex + 1) % tableCount : targetIndex;
    const label = getRelationshipLabel(index);

    return {
      id: `relationship-${index + 1}`,
      sourceTableId: tables[sourceIndex].id,
      targetTableId: tables[normalizedTargetIndex].id,
      label,
    };
  });

  return {
    tables,
    relationships,
  };
}

function getColumnKey(tableIndex: number, columnIndex: number): SampleErdColumn["key"] {
  if (columnIndex === 0) {
    return "PK";
  }

  if (columnIndex === 1 && tableIndex % 3 === 0) {
    return "FK";
  }

  if (columnIndex === 2 && tableIndex % 4 === 0) {
    return "IDX";
  }

  return undefined;
}

function getRelationshipLabel(index: number): SampleErdRelationship["label"] {
  if (index % 11 === 0) {
    return "N:M";
  }

  if (index % 7 === 0) {
    return "1:1";
  }

  return "1:N";
}
