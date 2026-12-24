import assert from "node:assert/strict";
import test from "node:test";

import { parseErwinXmlDocuments } from "./erwin-xml.ts";

test("parses ERwin XML columns when datatype is empty", () => {
  const documents = parseErwinXmlDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<ERWin xmlns="http://www.ca.com/erwin">
  <ModelProps>
    <Name>샘플</Name>
  </ModelProps>
  <Entity_Groups>
    <Entity id="entity-1" name="시간설정">
      <EntityProps>
        <Name>시간설정</Name>
        <Physical_Name>OD_TIME_SETTING</Physical_Name>
      </EntityProps>
      <Attribute_Groups>
        <Attribute id="attr-1" name="시작시간">
          <AttributeProps>
            <Name>시작시간</Name>
            <Physical_Name>start_dtime</Physical_Name>
            <Datatype></Datatype>
            <Logical_Datatype></Logical_Datatype>
            <Null_Option>1</Null_Option>
          </AttributeProps>
        </Attribute>
      </Attribute_Groups>
    </Entity>
  </Entity_Groups>
</ERWin>`);

  assert.equal(documents.length, 1);
  assert.equal(documents[0].tables[0].columns[0].name, "start_dtime");
  assert.equal(documents[0].tables[0].columns[0].type, "unknown");
});

test("parses ERwin XML subject areas with referenced entities", () => {
  const documents = parseErwinXmlDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<ERWin xmlns="http://www.ca.com/erwin">
  <ModelProps>
    <Name>샘플</Name>
  </ModelProps>
  <Entity_Groups>
    <Entity id="entity-1" name="주문">
      <EntityProps>
        <Name>주문</Name>
        <Physical_Name>OD_ORDER</Physical_Name>
      </EntityProps>
      <Attribute_Groups>
        <Attribute id="attr-1" name="주문번호">
          <AttributeProps>
            <Name>주문번호</Name>
            <Physical_Name>ORDER_NO</Physical_Name>
            <Datatype>varchar(20)</Datatype>
            <Null_Option>1</Null_Option>
          </AttributeProps>
        </Attribute>
      </Attribute_Groups>
    </Entity>
    <Entity id="entity-2" name="결제">
      <EntityProps>
        <Name>결제</Name>
        <Physical_Name>PY_PAYMENT</Physical_Name>
      </EntityProps>
      <Attribute_Groups>
        <Attribute id="attr-2" name="결제번호">
          <AttributeProps>
            <Name>결제번호</Name>
            <Physical_Name>PAYMENT_NO</Physical_Name>
            <Datatype>varchar(20)</Datatype>
            <Null_Option>1</Null_Option>
          </AttributeProps>
        </Attribute>
      </Attribute_Groups>
    </Entity>
  </Entity_Groups>
  <Subject_Area_Groups>
    <Subject_Area id="subject-1" name="주문">
      <Subject_AreaProps>
        <Name>주문</Name>
        <Referenced_Entities_Array>
          <Referenced_Entities index="0">entity-1</Referenced_Entities>
        </Referenced_Entities_Array>
      </Subject_AreaProps>
    </Subject_Area>
    <Subject_Area id="subject-2" name="결제">
      <Subject_AreaProps>
        <Name>결제</Name>
        <Referenced_Entities_Array>
          <Referenced_Entities index="0">entity-2</Referenced_Entities>
        </Referenced_Entities_Array>
      </Subject_AreaProps>
    </Subject_Area>
  </Subject_Area_Groups>
</ERWin>`);

  assert.deepEqual(documents.map((document) => document.folder.name), ["주문", "결제"]);
  assert.deepEqual(documents.map((document) => document.tables.map((table) => table.name)), [["OD_ORDER"], ["PY_PAYMENT"]]);
});

test("keeps ERwin XML entities that are not referenced by a subject area", () => {
  const documents = parseErwinXmlDocuments(`<?xml version="1.0" encoding="UTF-8"?>
<ERWin xmlns="http://www.ca.com/erwin">
  <ModelProps>
    <Name>샘플</Name>
  </ModelProps>
  <Entity_Groups>
    <Entity id="entity-1" name="전시">
      <EntityProps>
        <Name>전시</Name>
        <Physical_Name>DS_DISPLAY</Physical_Name>
      </EntityProps>
      <Attribute_Groups>
        <Attribute id="attr-1" name="전시번호">
          <AttributeProps>
            <Name>전시번호</Name>
            <Physical_Name>DISPLAY_NO</Physical_Name>
            <Datatype>varchar(20)</Datatype>
            <Null_Option>1</Null_Option>
          </AttributeProps>
        </Attribute>
      </Attribute_Groups>
    </Entity>
    <Entity id="entity-2" name="전시누락">
      <EntityProps>
        <Name>전시누락</Name>
        <Physical_Name>DS_DISPLAY_MISSING</Physical_Name>
      </EntityProps>
      <Attribute_Groups>
        <Attribute id="attr-2" name="누락번호">
          <AttributeProps>
            <Name>누락번호</Name>
            <Physical_Name>MISSING_NO</Physical_Name>
            <Datatype>varchar(20)</Datatype>
            <Null_Option>1</Null_Option>
          </AttributeProps>
        </Attribute>
      </Attribute_Groups>
    </Entity>
  </Entity_Groups>
  <Subject_Area_Groups>
    <Subject_Area id="subject-1" name="전시">
      <Subject_AreaProps>
        <Name>전시</Name>
        <Referenced_Entities_Array>
          <Referenced_Entities index="0">entity-1</Referenced_Entities>
        </Referenced_Entities_Array>
      </Subject_AreaProps>
    </Subject_Area>
  </Subject_Area_Groups>
</ERWin>`);

  assert.equal(documents.length, 1);
  assert.equal(documents[0].folder.name, "전시");
  assert.deepEqual(documents[0].tables.map((table) => table.name), ["DS_DISPLAY", "DS_DISPLAY_MISSING"]);
});
