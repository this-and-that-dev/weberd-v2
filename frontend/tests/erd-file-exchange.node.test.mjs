import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  applyErdImportSelection,
  buildErdImportPreview,
  detectErdExchangeFormat,
  getImportBlockingIssueCountForSelection,
  normalizeImportDocumentsForProjectDbms,
  parseErdExchangeDocument,
  parseErdExchangeDocuments,
  serializeErdExchangeDocument,
} from "../src/lib/erd-file-exchange.ts";

test("parses Dataware Modeler CWM XMI into business folders by table prefix", async () => {
  const content = await readFile(new URL("./fixtures/cwm_xmi.txt", import.meta.url), "utf8");

  const documents = parseErdExchangeDocuments(content, "cwm-xmi");

  assert.equal(documents.length, 2);
  assert.deepEqual(documents.map((document) => document.folder.name), ["프로모션", "전시"]);

  const promotion = documents.find((document) => document.folder.name === "프로모션");
  assert.ok(promotion);
  assert.equal(promotion.version, 1);
  assert.equal(promotion.source, "cwm-xmi");
  assert.deepEqual(promotion.tables.map((table) => table.name), ["PR_PROMO", "PR_PROMO_DAY", "PR_PROMO_BENE"]);
  assert.equal(promotion.tables.reduce((total, table) => total + table.columns.length, 0), 22);
  assert.equal(promotion.relationships.length, 2);
  assert.deepEqual(
    promotion.tables.find((table) => table.name === "PR_PROMO_BENE")?.columns.map((column) => column.name),
    ["PROMO_NO", "SEQ", "BENE_VAL", "REG_DTIME", "REG_ID", "UPT_DTIME", "UPT_ID", "BENE_DIVI_CD"],
  );

  const exhibition = documents.find((document) => document.folder.name === "전시");
  assert.ok(exhibition);
  assert.deepEqual(exhibition.tables.map((table) => table.name), ["DS_PROMO_DAY", "DS_PROMO_BENE", "DS_PROMO"]);
  assert.equal(exhibition.tables.reduce((total, table) => total + table.columns.length, 0), 22);
  assert.equal(exhibition.relationships.length, 2);
  assert.deepEqual(
    exhibition.tables.find((table) => table.name === "DS_PROMO_BENE")?.columns.map((column) => column.name),
    ["DISP_NO", "SEQ", "BENE_VAL", "REG_DTIME", "REG_ID", "UPT_DTIME", "UPT_ID", "BENE_DIVI_CD"],
  );

  const dsPromoDay = exhibition.tables.find((table) => table.name === "DS_PROMO_DAY");
  assert.ok(dsPromoDay);
  assert.equal(dsPromoDay.columns[0].name, "DISP_NO");
  assert.equal(dsPromoDay.columns[0].type, "character varying");
  assert.equal(dsPromoDay.columns[0].length, 20);
  assert.equal(dsPromoDay.columns[0].nullable, false);
  assert.deepEqual(dsPromoDay.constraints[0].columnKeys, ["_4", "_6"]);

  const relationship = exhibition.relationships.find((item) => item.foreignKeyTableKey === "_3");
  assert.ok(relationship);
  assert.equal(relationship.foreignKeyColumnKey, "_4");
  assert.equal(relationship.referencedTableKey, "_50");
  assert.equal(relationship.referencedColumnKey, "_51");
});

test("serializes CWM XMI without the Weberd JSON wrapper", async () => {
  const content = await readFile(new URL("./fixtures/cwm_xmi.txt", import.meta.url), "utf8");
  const document = parseErdExchangeDocument(content, "cwm-xmi");

  const serialized = serializeErdExchangeDocument(document, "cwm-xmi");

  assert.match(serialized, /<XMI xmi\.version="1\.1"/);
  assert.match(serialized, /<CWMRDB:Schema\b[^>]*name="프로모션"/);
  assert.match(serialized, /<CWMRDB:Table\b[^>]*name="PR_PROMO"/);
  assert.match(serialized, /<CWMRDB:ForeignKey/);
  assert.doesNotMatch(serialized, /<weberd-json>/);
});

test("detects CWM XMI by content even when the extension is txt", async () => {
  const content = await readFile(new URL("./fixtures/cwm_xmi.txt", import.meta.url), "utf8");

  const format = detectErdExchangeFormat(content, "cwm_xmi.txt");

  assert.equal(format, "cwm-xmi");
});

test("detects CWM XMI by content before treating xml extension as ERwin", async () => {
  const content = await readFile(new URL("./fixtures/cwm_xmi.txt", import.meta.url), "utf8");

  const format = detectErdExchangeFormat(content, "cwm_xmi.xml");

  assert.equal(format, "cwm-xmi");
});

test("parses ERwin subject areas as separate business folders", async () => {
  const content = await readFile(new URL("./fixtures/erwin_xml.xml", import.meta.url), "utf8");

  const documents = parseErdExchangeDocuments(content, "erwin-xml");

  assert.equal(documents.length, 2);
  assert.deepEqual(documents.map((document) => document.folder.name), ["프로모션", "전시"]);

  const promotion = documents.find((document) => document.folder.name === "프로모션");
  assert.ok(promotion);
  assert.deepEqual(promotion.tables.map((table) => table.name), ["PR_PROMO", "PR_PROMO_DAY", "PR_PROMO_BENE"]);
  assert.equal(promotion.tables.reduce((total, table) => total + table.columns.length, 0), 22);
  assert.equal(promotion.relationships.length, 2);
  assert.ok(promotion.tables.find((table) => table.name === "PR_PROMO")?.constraints.some((constraint) => constraint.name === "PK_PR_PROMO"));

  const exhibition = documents.find((document) => document.folder.name === "전시");
  assert.ok(exhibition);
  assert.deepEqual(exhibition.tables.map((table) => table.name), ["DS_PROMO_DAY", "DS_PROMO_BENE", "DS_PROMO"]);
  assert.equal(exhibition.tables.reduce((total, table) => total + table.columns.length, 0), 22);
  assert.equal(exhibition.relationships.length, 2);
  assert.ok(exhibition.tables.find((table) => table.name === "DS_PROMO")?.constraints.some((constraint) => constraint.name === "PK_DS_PROMO"));
});

test("parses only ERwin XML attributes listed in Attribute_Order_List when the list is present", () => {
  const documents = parseErdExchangeDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<ERWin xmlns="http://www.ca.com/erwin">
  <ModelProps>
    <Name>샘플</Name>
  </ModelProps>
  <Entity_Groups>
    <Entity id="entity-1" name="주문">
      <EntityProps>
        <Name>주문</Name>
        <Physical_Name>OD_ORDER</Physical_Name>
        <Attribute_Order_List_Array>
          <Attribute_Order_List index="0">attr-visible-1</Attribute_Order_List>
          <Attribute_Order_List index="1">attr-visible-2</Attribute_Order_List>
        </Attribute_Order_List_Array>
      </EntityProps>
      <Attribute_Groups>
        <Attribute id="attr-visible-1" name="주문번호">
          <AttributeProps>
            <Name>주문번호</Name>
            <Physical_Name>ORDER_ID</Physical_Name>
            <Datatype>bigint</Datatype>
            <Null_Option>1</Null_Option>
          </AttributeProps>
        </Attribute>
        <Attribute id="attr-hidden-duplicate" name="주문번호 숨김">
          <AttributeProps>
            <Name>주문번호 숨김</Name>
            <Physical_Name>ORDER_ID</Physical_Name>
            <Datatype>bigint</Datatype>
            <Null_Option>1</Null_Option>
          </AttributeProps>
        </Attribute>
        <Attribute id="attr-visible-2" name="회원번호">
          <AttributeProps>
            <Name>회원번호</Name>
            <Physical_Name>MEMBER_ID</Physical_Name>
            <Datatype>bigint</Datatype>
            <Null_Option>1</Null_Option>
          </AttributeProps>
        </Attribute>
      </Attribute_Groups>
    </Entity>
  </Entity_Groups>
</ERWin>`, "erwin-xml");

  assert.deepEqual(documents[0]?.tables[0]?.columns.map((column) => column.name), ["ORDER_ID", "MEMBER_ID"]);
});

test("serializes native ERwin XML that can be parsed back without the Weberd JSON wrapper", async () => {
  const content = await readFile(new URL("./fixtures/erwin_xml.xml", import.meta.url), "utf8");
  const [document] = parseErdExchangeDocuments(content, "erwin-xml");
  assert.ok(document);

  const serialized = serializeErdExchangeDocument(document, "erwin-xml");
  const [roundTrip] = parseErdExchangeDocuments(serialized, "erwin-xml");

  assert.doesNotMatch(serialized, /<weberd-json>/);
  assert.match(serialized, /<ERWin/);
  assert.match(serialized, /<Subject_Area/);
  assert.match(serialized, /<Relationship/);
  assert.equal(roundTrip.folder.name, document.folder.name);
  assert.deepEqual(roundTrip.tables.map((table) => table.name), document.tables.map((table) => table.name));
  assert.deepEqual(roundTrip.tables[0]?.columns.map((column) => column.name), document.tables[0]?.columns.map((column) => column.name));
  assert.equal(roundTrip.relationships.length, document.relationships.length);
  assert.ok(roundTrip.tables.find((table) => table.name === "PR_PROMO")?.constraints.some((constraint) => constraint.name === "PK_PR_PROMO"));
});

test("builds an import preview summary for multiple ERD documents", async () => {
  const content = await readFile(new URL("./fixtures/erwin_xml.xml", import.meta.url), "utf8");
  const documents = parseErdExchangeDocuments(content, "erwin-xml");

  const preview = buildErdImportPreview(documents, {
    fileName: "erwin_xml.xml",
    format: "erwin-xml",
    projectDbms: "POSTGRESQL",
  });

  assert.equal(preview.fileName, "erwin_xml.xml");
  assert.equal(preview.format, "erwin-xml");
  assert.equal(preview.documentCount, 2);
  assert.deepEqual(preview.documents.map((document) => document.folderName), ["프로모션", "전시"]);
  assert.deepEqual(preview.documents.map((document) => document.documentIndex), [0, 1]);
  assert.deepEqual(
    preview.documents[0]?.tableItems.map((table) => table.name),
    ["PR_PROMO", "PR_PROMO_DAY", "PR_PROMO_BENE"],
  );
  assert.deepEqual(
    preview.documents[0]?.tableItems.map((table) => table.columnCount),
    [8, 6, 8],
  );
  assert.deepEqual(preview.totals, {
    tables: 6,
    columns: 44,
    constraints: 6,
    relationships: 4,
  });
  assert.deepEqual(preview.warnings, []);
});

test("warns when the import file DBMS differs from the project DBMS", async () => {
  const content = await readFile(new URL("./fixtures/erwin_xml.xml", import.meta.url), "utf8");
  const documents = parseErdExchangeDocuments(content, "erwin-xml");

  const preview = buildErdImportPreview(documents, {
    fileName: "erwin_xml.xml",
    format: "erwin-xml",
    projectDbms: "MYSQL",
  });

  assert.equal(preview.dbms, "POSTGRESQL");
  assert.deepEqual(preview.warnings, ["파일 DBMS(POSTGRESQL)가 프로젝트 DBMS(MYSQL)와 다릅니다."]);
});

test("filters import documents by selected document and table keys", async () => {
  const content = await readFile(new URL("./fixtures/erwin_xml.xml", import.meta.url), "utf8");
  const documents = parseErdExchangeDocuments(content, "erwin-xml");
  const promotionTableKeys = Object.fromEntries(documents[0]?.tables.map((table) => [table.name, table.key]) ?? []);

  const filtered = applyErdImportSelection(documents, {
    documents: [
      {
        documentIndex: 0,
        tableKeys: [promotionTableKeys.PR_PROMO, promotionTableKeys.PR_PROMO_DAY],
      },
      {
        documentIndex: 1,
        tableKeys: [],
      },
    ],
  });

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.folder.name, "프로모션");
  assert.deepEqual(filtered[0]?.tables.map((table) => table.name), ["PR_PROMO", "PR_PROMO_DAY"]);
  assert.equal(filtered[0]?.relationships.length, 1);
  assert.equal(
    filtered[0]?.relationships.every((relationship) => (
      [promotionTableKeys.PR_PROMO, promotionTableKeys.PR_PROMO_DAY].includes(relationship.foreignKeyTableKey) &&
      [promotionTableKeys.PR_PROMO, promotionTableKeys.PR_PROMO_DAY].includes(relationship.referencedTableKey)
    )),
    true,
  );
});

test("rejects import selections that reference unknown tables", async () => {
  const content = await readFile(new URL("./fixtures/erwin_xml.xml", import.meta.url), "utf8");
  const documents = parseErdExchangeDocuments(content, "erwin-xml");

  assert.throws(
    () => applyErdImportSelection(documents, {
      documents: [
        {
          documentIndex: 0,
          tableKeys: ["missing_table"],
        },
      ],
    }),
    /가져오기 선택 범위에 존재하지 않는 테이블이 포함되어 있습니다/,
  );
});

test("normalizes unsupported import column types to the project DBMS default string type", async () => {
  const content = await readFile(new URL("./fixtures/cwm_xmi.txt", import.meta.url), "utf8");
  const documents = parseErdExchangeDocuments(content, "cwm-xmi");

  const normalizedPostgresql = normalizeImportDocumentsForProjectDbms(documents, "POSTGRESQL");
  const normalizedClickHouse = normalizeImportDocumentsForProjectDbms(documents, "CLICKHOUSE");

  assert.equal(
    documents.flatMap((document) => document.tables).flatMap((table) => table.columns).some((column) => column.type === "character varying"),
    true,
  );
  assert.equal(
    normalizedPostgresql.flatMap((document) => document.tables).flatMap((table) => table.columns).some((column) => column.type === "character varying"),
    false,
  );
  assert.equal(
    normalizedPostgresql.find((document) => document.folder.name === "전시")
      ?.tables.find((table) => table.name === "DS_PROMO_DAY")
      ?.columns.find((column) => column.name === "DISP_NO")
      ?.type,
    "varchar",
  );
  assert.equal(
    normalizedClickHouse.find((document) => document.folder.name === "전시")
      ?.tables.find((table) => table.name === "DS_PROMO_DAY")
      ?.columns.find((column) => column.name === "DISP_NO")
      ?.type,
    "String",
  );
});

test("reports duplicate import columns as blocking validation issues", () => {
  const preview = buildErdImportPreview([
    {
      version: 1,
      source: "weberd",
      dbms: "POSTGRESQL",
      folder: {
        name: "주문",
        description: null,
      },
      diagram: {
        name: "주문 ERD",
        description: null,
      },
      tables: [
        {
          key: "orders",
          name: "orders",
          displayName: "주문",
          secondaryName: null,
          description: null,
          columns: [
            {
              key: "order-id",
              name: "id",
              displayName: "주문ID",
              type: "bigint",
              nullable: false,
              defaultValue: null,
              description: null,
              isPrimaryKey: true,
              isUnique: false,
              isIndexed: false,
              sortOrder: 1,
            },
            {
              key: "customer-id",
              name: "Customer_ID",
              displayName: "고객ID",
              type: "bigint",
              nullable: true,
              defaultValue: null,
              description: null,
              isPrimaryKey: false,
              isUnique: false,
              isIndexed: true,
              sortOrder: 2,
            },
            {
              key: "buyer-id",
              name: "customer_id",
              displayName: "주문자ID",
              type: "bigint",
              nullable: true,
              defaultValue: null,
              description: null,
              isPrimaryKey: false,
              isUnique: false,
              isIndexed: false,
              sortOrder: 5,
            },
          ],
          constraints: [],
        },
      ],
      relationships: [],
    },
  ], {
    fileName: "orders.json",
    format: "json",
    projectDbms: "POSTGRESQL",
  });

  assert.equal(preview.blockingIssueCount, 1);
  assert.equal(preview.warningCount, 0);
  assert.deepEqual(preview.issues, [
    {
      type: "duplicate-column",
      severity: "blocking",
      documentIndex: 0,
      folderName: "주문",
      diagramName: "주문 ERD",
      tableKey: "orders",
      tableName: "orders",
      tableDisplayName: "주문",
      columnName: "Customer_ID",
      normalizedColumnName: "customer_id",
      action: "컬럼명 분리",
      occurrences: [
        {
          sortOrder: 2,
          name: "Customer_ID",
          displayName: "고객ID",
          type: "bigint",
        },
        {
          sortOrder: 5,
          name: "customer_id",
          displayName: "주문자ID",
          type: "bigint",
        },
      ],
    },
  ]);
});

test("counts blocking import issues only inside the selected table scope", () => {
  const documents = [
    {
      version: 1,
      source: "weberd",
      dbms: "POSTGRESQL",
      folder: {
        name: "주문",
        description: null,
      },
      diagram: {
        name: "주문 ERD",
        description: null,
      },
      tables: [
        {
          key: "blocked-orders",
          name: "blocked_orders",
          displayName: "중복 주문",
          secondaryName: null,
          description: null,
          columns: [
            {
              key: "order-id",
              name: "ORDER_ID",
              displayName: "주문ID",
              type: "bigint",
              nullable: false,
              defaultValue: null,
              description: null,
              isPrimaryKey: true,
              isUnique: false,
              isIndexed: false,
              sortOrder: 1,
            },
            {
              key: "order-id-duplicate",
              name: "order_id",
              displayName: "숨은 주문ID",
              type: "bigint",
              nullable: true,
              defaultValue: null,
              description: null,
              isPrimaryKey: false,
              isUnique: false,
              isIndexed: false,
              sortOrder: 2,
            },
          ],
          constraints: [],
        },
        {
          key: "clean-members",
          name: "members",
          displayName: "회원",
          secondaryName: null,
          description: null,
          columns: [
            {
              key: "member-id",
              name: "MEMBER_ID",
              displayName: "회원ID",
              type: "bigint",
              nullable: false,
              defaultValue: null,
              description: null,
              isPrimaryKey: true,
              isUnique: false,
              isIndexed: false,
              sortOrder: 1,
            },
          ],
          constraints: [],
        },
      ],
      relationships: [],
    },
  ];

  assert.equal(buildErdImportPreview(documents, {
    fileName: "orders.json",
    format: "json",
    projectDbms: "POSTGRESQL",
  }).blockingIssueCount, 1);
  assert.equal(getImportBlockingIssueCountForSelection(documents, {
    documents: [
      {
        documentIndex: 0,
        tableKeys: ["clean-members"],
      },
    ],
  }), 0);
});

test("round-trips exported JSON and CWM XMI through the import parser", async () => {
  const content = await readFile(new URL("./fixtures/cwm_xmi.txt", import.meta.url), "utf8");
  const [document] = parseErdExchangeDocuments(content, "cwm-xmi");
  assert.ok(document);

  const jsonRoundTrip = parseErdExchangeDocument(serializeErdExchangeDocument(document, "json"), "json");
  const [cwmRoundTrip] = parseErdExchangeDocuments(serializeErdExchangeDocument(document, "cwm-xmi"), "cwm-xmi");

  for (const roundTrip of [jsonRoundTrip, cwmRoundTrip]) {
    assert.equal(roundTrip.folder.name, document.folder.name);
    assert.deepEqual(roundTrip.tables.map((table) => table.name), document.tables.map((table) => table.name));
    assert.deepEqual(roundTrip.tables[0]?.columns.map((column) => column.name), document.tables[0]?.columns.map((column) => column.name));
    assert.equal(roundTrip.relationships.length, document.relationships.length);
    assert.ok(roundTrip.tables.find((table) => table.name === "PR_PROMO")?.constraints.some((constraint) => constraint.name === "PK_PR_PROMO"));
  }
});
