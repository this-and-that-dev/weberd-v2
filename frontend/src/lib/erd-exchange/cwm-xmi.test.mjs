import assert from "node:assert/strict";
import test from "node:test";

import { parseCwmXmiDocuments } from "./cwm-xmi.ts";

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
