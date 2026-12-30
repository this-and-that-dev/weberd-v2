import assert from "node:assert/strict";
import test from "node:test";

import { parseCwmXmiDocuments, serializeCwmXmiDocument } from "./cwm-xmi.ts";

test("parses CWM XMI columns when a SQLSimpleType has an empty name", () => {
  const documents = parseCwmXmiDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<XMI xmi.version="1.1" xmlns:CWM="org.omg.CWM1.0" xmlns:CWMRDB="org.omg.CWM1.0/Relational">
  <XMI.content>
    <CWMRDB:Catalog xmi.id="_1" name="Model" visibility="public">
      <CWM:Namespace.ownedElement>
        <CWMRDB:Schema xmi.id="_2" name="Physical" visibility="public" namespace="_1">
          <CWM:Namespace.ownedElement>
            <CWMRDB:Table xmi.id="_3" name="TEST_EMPTY_TYPE" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_4" name="UNKNOWN_TYPE_COLUMN" isNullable="columnNullable" visibility="public" type="_5" owner="_3"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
          </CWM:Namespace.ownedElement>
        </CWMRDB:Schema>
      </CWM:Namespace.ownedElement>
    </CWMRDB:Catalog>
    <CWMRDB:SQLSimpleType xmi.id="_5" name="" visibility="public" typeNumber="0002"/>
  </XMI.content>
</XMI>`);

  assert.equal(documents.length, 1);
  assert.equal(documents[0].tables[0].columns[0].type, "_5");
});

test("splits CWM XMI tables by table name abbreviation instead of merging into Physical", () => {
  const documents = parseCwmXmiDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<XMI xmi.version="1.1" xmlns:CWM="org.omg.CWM1.0" xmlns:CWMRDB="org.omg.CWM1.0/Relational">
  <XMI.content>
    <CWMRDB:Catalog xmi.id="_1" name="Model" visibility="public">
      <CWM:Namespace.ownedElement>
        <CWMRDB:Schema xmi.id="_2" name="Physical" visibility="public" namespace="_1">
          <CWM:Namespace.ownedElement>
            <CWMRDB:Table xmi.id="_3" name="EV_EVENT" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_4" name="EVENT_NO" visibility="public" type="_11" owner="_3"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_5" name="CT_BBS_CONT" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_6" name="CONT_NO" visibility="public" type="_11" owner="_5"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_7" name="SC_SYSTEM_CODE" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_8" name="CODE" visibility="public" type="_11" owner="_7"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
          </CWM:Namespace.ownedElement>
        </CWMRDB:Schema>
      </CWM:Namespace.ownedElement>
    </CWMRDB:Catalog>
    <CWMRDB:SQLSimpleType xmi.id="_11" name="varchar" visibility="public"/>
  </XMI.content>
</XMI>`);

  assert.deepEqual(documents.map((document) => document.folder.name), ["이벤트", "컨텐츠", "SC"]);
  assert.deepEqual(documents.map((document) => document.tables.map((table) => table.name)), [
    ["EV_EVENT"],
    ["CT_BBS_CONT"],
    ["SC_SYSTEM_CODE"],
  ]);
});

test("maps known CWM XMI business abbreviations to Korean folder names", () => {
  const documents = parseCwmXmiDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<XMI xmi.version="1.1" xmlns:CWM="org.omg.CWM1.0" xmlns:CWMRDB="org.omg.CWM1.0/Relational">
  <XMI.content>
    <CWMRDB:Catalog xmi.id="_1" name="Model" visibility="public">
      <CWM:Namespace.ownedElement>
        <CWMRDB:Schema xmi.id="_2" name="Physical" visibility="public" namespace="_1">
          <CWM:Namespace.ownedElement>
            <CWMRDB:Table xmi.id="_3" name="OD_ORDER" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_4" name="ORDER_NO" visibility="public" type="_11" owner="_3"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_5" name="PY_PAYMENT" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_6" name="PAYMENT_NO" visibility="public" type="_11" owner="_5"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_7" name="GD_GOODS" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_8" name="GOODS_NO" visibility="public" type="_11" owner="_7"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_9" name="CT_CONTENT" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_10" name="CONTENT_NO" visibility="public" type="_11" owner="_9"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_12" name="DS_DISPLAY" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_13" name="DISPLAY_NO" visibility="public" type="_11" owner="_12"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_14" name="EV_EVENT" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_15" name="EVENT_NO" visibility="public" type="_11" owner="_14"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_16" name="PR_PROMO" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_17" name="PROMO_NO" visibility="public" type="_11" owner="_16"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_18" name="XX_UNKNOWN" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_19" name="UNKNOWN_NO" visibility="public" type="_11" owner="_18"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
          </CWM:Namespace.ownedElement>
        </CWMRDB:Schema>
      </CWM:Namespace.ownedElement>
    </CWMRDB:Catalog>
    <CWMRDB:SQLSimpleType xmi.id="_11" name="varchar" visibility="public"/>
  </XMI.content>
</XMI>`);

  assert.deepEqual(documents.map((document) => document.folder.name), ["주문", "결제", "상품", "컨텐츠", "전시", "이벤트", "프로모션", "XX"]);
});

test("maps CWM XMI descriptions to column descriptions", () => {
  const documents = parseCwmXmiDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<XMI xmi.version="1.1" xmlns:CWM="org.omg.CWM1.0" xmlns:CWMRDB="org.omg.CWM1.0/Relational">
  <XMI.content>
    <CWMRDB:Catalog xmi.id="_1" name="Model" visibility="public">
      <CWM:Namespace.ownedElement>
        <CWMRDB:Schema xmi.id="_2" name="Physical" visibility="public" namespace="_1">
          <CWM:Namespace.ownedElement>
            <CWMRDB:Table xmi.id="_3" name="GD_GOODS" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_4" name="GOODS_TYPE_DETAIL_CD" visibility="public" type="_11" owner="_3"/>
                <CWMRDB:Column xmi.id="_5" name="GOODS_NO" visibility="public" type="_11" owner="_3"/>
              </CWM:Classifier.feature>
              <CWM:Namespace.ownedElement>
                <CWM:Description xmi.id="_6" visibility="public" language="" type="definition" body="쿠폰발급/사용수의 수집기준시간 YYYYMMDDHH24" namespace="_3" modelElement="_4"/>
              </CWM:Namespace.ownedElement>
            </CWMRDB:Table>
          </CWM:Namespace.ownedElement>
        </CWMRDB:Schema>
      </CWM:Namespace.ownedElement>
    </CWMRDB:Catalog>
    <CWMRDB:SQLSimpleType xmi.id="_11" name="varchar" visibility="public"/>
  </XMI.content>
</XMI>`);

  assert.equal(documents.length, 1);
  assert.equal(documents[0].tables[0].columns[0].name, "GOODS_TYPE_DETAIL_CD");
  assert.equal(documents[0].tables[0].columns[0].description, "쿠폰발급/사용수의 수집기준시간 YYYYMMDDHH24");
  assert.equal(documents[0].tables[0].columns[0].displayName, null);
  assert.equal(documents[0].tables[0].columns[1].description, null);
});

test("maps split ForeignKey tags referencing a composite PrimaryKey to their corresponding parent PK columns", () => {
  const documents = parseCwmXmiDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<XMI xmi.version="1.1" xmlns:CWM="org.omg.CWM1.0" xmlns:CWMRDB="org.omg.CWM1.0/Relational">
  <XMI.content>
    <CWMRDB:Catalog xmi.id="_1" name="Model" visibility="public">
      <CWM:Namespace.ownedElement>
        <CWMRDB:Schema xmi.id="_2" name="Physical" visibility="public" namespace="_1">
          <CWM:Namespace.ownedElement>
            <CWMRDB:Table xmi.id="_10" name="DV_DELI_DTL" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_11" name="DELI_NO" isNullable="columnNoNulls" visibility="public" length="20" type="_100" owner="_10"/>
                <CWMRDB:Column xmi.id="_12" name="DELI_SEQ" isNullable="columnNoNulls" visibility="public" length="7" type="_101" owner="_10"/>
                <CWMRDB:Column xmi.id="_13" name="MBR_NO" isNullable="columnNoNulls" visibility="public" length="20" type="_100" owner="_10"/>
              </CWM:Classifier.feature>
              <CWM:Namespace.ownedElement>
                <CWMRDB:PrimaryKey xmi.id="_20" name="_20" visibility="public" namespace="_10">
                  <CWM:UniqueKey.feature>
                    <CWM:StructuralFeature xmi.idref="_11"/>
                    <CWM:StructuralFeature xmi.idref="_12"/>
                    <CWM:StructuralFeature xmi.idref="_13"/>
                  </CWM:UniqueKey.feature>
                </CWMRDB:PrimaryKey>
              </CWM:Namespace.ownedElement>
            </CWMRDB:Table>
            <CWMRDB:Table xmi.id="_30" name="DV_DELI_DELY_HIST" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_31" name="MBR_NO" isNullable="columnNoNulls" visibility="public" length="20" type="_100" owner="_30"/>
                <CWMRDB:Column xmi.id="_32" name="DELI_NO" isNullable="columnNoNulls" visibility="public" length="20" type="_100" owner="_30"/>
                <CWMRDB:Column xmi.id="_33" name="ORIGIN_SEQ" isNullable="columnNoNulls" visibility="public" length="7" type="_101" owner="_30"/>
              </CWM:Classifier.feature>
              <CWM:Namespace.ownedElement>
                <CWMRDB:ForeignKey xmi.id="_41" name="unnamed_41" visibility="public" namespace="_30" feature="_31" uniqueKey="_20"/>
                <CWMRDB:ForeignKey xmi.id="_42" name="unnamed_42" visibility="public" namespace="_30" feature="_32" uniqueKey="_20"/>
                <CWMRDB:ForeignKey xmi.id="_43" name="unnamed_43" visibility="public" namespace="_30" feature="_33" uniqueKey="_20"/>
              </CWM:Namespace.ownedElement>
            </CWMRDB:Table>
          </CWM:Namespace.ownedElement>
        </CWMRDB:Schema>
      </CWM:Namespace.ownedElement>
    </CWMRDB:Catalog>
    <CWMRDB:SQLSimpleType xmi.id="_100" name="character varying" visibility="public" characterMaximumLength="20"/>
    <CWMRDB:SQLSimpleType xmi.id="_101" name="numeric" visibility="public" characterMaximumLength="7"/>
  </XMI.content>
</XMI>`);

  assert.equal(documents.length, 1);
  assert.deepEqual(
    documents[0].relationships.map((relationship) => ({
      fk: relationship.foreignKeyColumnKey,
      ref: relationship.referencedColumnKey,
    })),
    [
      { fk: "_31", ref: "_13" },
      { fk: "_32", ref: "_11" },
      { fk: "_33", ref: "_12" },
    ],
  );
});

test("preserves numeric precision and scale on CWM XMI import and export round-trip", () => {
  const documents = parseCwmXmiDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<XMI xmi.version="1.1" xmlns:CWM="org.omg.CWM1.0" xmlns:CWMRDB="org.omg.CWM1.0/Relational">
  <XMI.content>
    <CWMRDB:Catalog xmi.id="_1" name="Model" visibility="public">
      <CWM:Namespace.ownedElement>
        <CWMRDB:Schema xmi.id="_2" name="Physical" visibility="public" namespace="_1">
          <CWM:Namespace.ownedElement>
            <CWMRDB:Table xmi.id="_3" name="GD_PRICE" visibility="public" namespace="_2">
              <CWM:Classifier.feature>
                <CWMRDB:Column xmi.id="_4" name="GOODS_NO" isNullable="columnNoNulls" visibility="public" length="20" type="_10" owner="_3"/>
                <CWMRDB:Column xmi.id="_5" name="EVAL_SCORE" isNullable="columnNullable" visibility="public" length="7" type="_11" owner="_3"/>
                <CWMRDB:Column xmi.id="_6" name="SALE_QTY" isNullable="columnNoNulls" visibility="public" precision="10" type="_12" owner="_3"/>
                <CWMRDB:Column xmi.id="_7" name="UNIT_PRICE" isNullable="columnNullable" visibility="public" length="15" type="_13" owner="_3"/>
              </CWM:Classifier.feature>
            </CWMRDB:Table>
          </CWM:Namespace.ownedElement>
        </CWMRDB:Schema>
      </CWM:Namespace.ownedElement>
    </CWMRDB:Catalog>
    <CWMRDB:SQLSimpleType xmi.id="_10" name="character varying" visibility="public" characterMaximumLength="20"/>
    <CWMRDB:SQLSimpleType xmi.id="_11" name="numeric" visibility="public" characterMaximumLength="7" numericScale="3"/>
    <CWMRDB:SQLSimpleType xmi.id="_12" name="NUMBER" visibility="public" numericPrecision="10"/>
    <CWMRDB:SQLSimpleType xmi.id="_13" name="numeric" visibility="public" characterMaximumLength="15"/>
  </XMI.content>
</XMI>`);

  assert.equal(documents.length, 1);
  const columns = documents[0].tables[0].columns;
  assert.deepEqual(
    columns.map((column) => ({
      name: column.name,
      length: column.length,
      precision: column.precision,
      scale: column.scale,
    })),
    [
      { name: "GOODS_NO", length: 20, precision: null, scale: null },
      { name: "EVAL_SCORE", length: null, precision: 7, scale: 3 },
      { name: "SALE_QTY", length: null, precision: 10, scale: null },
      { name: "UNIT_PRICE", length: null, precision: 15, scale: null },
    ],
  );

  const exportedXml = serializeCwmXmiDocument(documents[0]);
  const reimported = parseCwmXmiDocuments(exportedXml);
  assert.deepEqual(
    reimported[0].tables[0].columns.map((column) => ({
      name: column.name,
      length: column.length,
      precision: column.precision,
      scale: column.scale,
    })),
    [
      { name: "GOODS_NO", length: 20, precision: null, scale: null },
      { name: "EVAL_SCORE", length: null, precision: 7, scale: 3 },
      { name: "SALE_QTY", length: null, precision: 10, scale: null },
      { name: "UNIT_PRICE", length: null, precision: 15, scale: null },
    ],
  );
});
