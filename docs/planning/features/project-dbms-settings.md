# 프로젝트 DBMS 설정 기능 기획

## 1. 목적

프로젝트 DBMS 설정은 프로젝트가 기준으로 삼는 데이터베이스 종류를 정의하는 기능이다. 컬럼 타입 후보, 타입 검증, SQL DDL 가져오기, 후속 SQL DDL 생성과 스키마 비교의 기준이 된다.

## 2. 사용자 시나리오

- 사용자가 프로젝트 생성 시 Oracle, PostgreSQL, MySQL, MariaDB, ClickHouse 중 하나의 DBMS를 선택한다.
- 사용자가 컬럼을 만들 때 선택한 DBMS에 맞는 타입 후보를 본다.
- 사용자가 프로젝트 설정에서 현재 DBMS 종류를 확인한다.
- SQL DDL 가져오기와 후속 DDL 생성 기능에서 DBMS별 타입 해석과 출력 규칙을 적용한다.

## 3. MVP 범위

- 프로젝트 생성 시 DBMS 종류 선택
- 프로젝트 상세에서 DBMS 종류 표시
- 컬럼 타입 후보에 DBMS 설정 반영
- 컬럼 타입 검증에 DBMS 설정 반영
- SQL DDL 가져오기 타입 해석과 타입 매핑에 DBMS 설정 반영
- 생성 후 DBMS 종류 읽기 전용 표시

## 4. 제외 범위

- 프로젝트 생성 후 DBMS 변경
- 복수 DBMS 동시 지원
- DBMS 버전별 상세 타입
- 실제 DB 연결 정보 저장
- DB 스키마 동기화
- SQL DDL 내보내기와 자동 생성

## 5. 지원 DBMS 카탈로그

DBMS 관련 기획의 기준 문서는 이 문서로 둔다. 프로젝트 생성, 컬럼 타입 후보, 타입 검증, 파일 가져오기/내보내기, DDL 가져오기, 후속 DDL 생성, DBMS별 UI 노출 조건은 모두 아래 카탈로그를 기준으로 확장한다.

MVP의 초기 지원 후보는 Oracle, PostgreSQL, MySQL, MariaDB, ClickHouse다. 이후 DBMS는 같은 카탈로그 구조로 확장한다.

초기 구현에서는 위 5개 DBMS를 선택 가능한 후보로 관리한다. 새 DBMS는 카탈로그 항목, 타입 후보, 기본 문자열 타입, 기능 플래그, 테스트 기준을 추가하는 방식으로 확장한다.

### 5.1 DBMS별 기본 속성

| DBMS | enum 값 | 표시명 | 초기 선택 상태 | 기본 문자열 타입 | DBMS 전용 기능 |
| --- | --- | --- | --- | --- | --- |
| PostgreSQL | `POSTGRESQL` | PostgreSQL | 활성 | `varchar` | 없음 |
| MySQL | `MYSQL` | MySQL | 활성 | `VARCHAR` | 없음 |
| MariaDB | `MARIADB` | MariaDB | 활성 | `VARCHAR` | 없음 |
| Oracle | `ORACLE` | Oracle | 활성 | `VARCHAR2` | 없음 |
| ClickHouse | `CLICKHOUSE` | ClickHouse | 활성 | `String` | MergeTree `ORDER BY`, 템플릿 타입, 컬럼 추가 속성 |

`초기 선택 상태`는 프로젝트 생성 화면에서 선택 가능한지 나타낸다. 후속 DBMS를 후보로 미리 노출할 경우에는 별도 상태값으로 `준비 중`을 둘 수 있지만, 초기 5개 DBMS는 선택 가능한 상태를 기준으로 한다.

### 5.2 DBMS별 기능 플래그

DBMS별 화면과 검증 분기는 하드코딩된 DBMS 이름 비교보다 기능 플래그를 기준으로 판단한다. 구현에서 실제 속성명은 달라질 수 있으나 의미는 아래 기준을 따른다.

| 기능 플래그 | 의미 | 초기 적용 DBMS |
| --- | --- | --- |
| `supportsTemplateTypes` | `Array(T)`, `Nullable(T)`, `LowCardinality(T)`처럼 내부 타입 선택이 필요한 타입을 지원한다. | ClickHouse |
| `supportsMergeTreeOrderBy` | 테이블 단위 MergeTree `ORDER BY` 키를 관리한다. | ClickHouse |
| `supportsColumnDbmsAttributes` | `MATERIALIZED`, `ALIAS`, `EPHEMERAL`, `CODEC`, `TTL`처럼 컬럼 정의 뒤에 붙는 DBMS 전용 컬럼 속성을 관리한다. | ClickHouse |
| `supportsDdlImport` | SQL DDL 가져오기에서 해당 DBMS 문법을 기준으로 타입과 제약조건을 해석한다. | ClickHouse, PostgreSQL, MySQL, MariaDB, Oracle |
| `supportsColumnCommentInDdlExport` | 후속 DDL 내보내기에서 컬럼 설명을 DBMS 문법으로 출력할 수 있다. | ClickHouse, PostgreSQL, MySQL, MariaDB, Oracle |
| `supportsTableCommentInDdlExport` | 후속 DDL 내보내기에서 테이블 표시명 또는 설명을 DBMS 문법으로 출력할 수 있다. | ClickHouse, PostgreSQL, MySQL, MariaDB, Oracle |
| `supportsJsonType` | 전용 JSON 타입 또는 JSON 호환 타입을 타입 후보로 제공한다. | PostgreSQL, MySQL, MariaDB, ClickHouse |

새 DBMS를 추가할 때는 타입 후보만 추가하지 않고, 위 기능 플래그가 화면, 검증, DDL, 파일 교환에 미치는 영향을 함께 확인한다.

## 6. 화면 요구사항

### 6.1 프로젝트 생성 화면

- DBMS 선택 필드를 제공한다.
- 선택한 DBMS가 컬럼 타입과 후속 SQL 기능의 기준이 된다는 설명을 표시한다.
- 생성 후 DBMS를 변경할 수 없음을 안내한다.

### 6.2 프로젝트 설정 화면

- 현재 DBMS 종류를 배지 또는 읽기 전용 필드로 표시한다.
- MVP에서는 DBMS 변경을 제공하지 않는다.
- DBMS 변경은 타입 변환과 검증 재실행이 필요하므로 후속 확장으로 둔다.

### 6.3 컬럼 편집 UI

- 타입 선택 목록은 프로젝트 DBMS에 맞는 후보를 제공한다.
- 타입 선택 목록은 현재 프로젝트에 선언된 `dbmsType`을 단일 기준으로 사용하며, 다른 DBMS의 타입을 섞어 노출하지 않는다.
- 타입 후보는 DBMS별 실제 타입명을 그대로 표시한다. 예를 들어 ClickHouse 프로젝트는 `String`, `Int64`, `DateTime64`처럼 ClickHouse 타입을 표시하고, PostgreSQL 프로젝트는 `varchar`, `bigint`, `timestamptz`처럼 PostgreSQL 타입을 표시한다.
- ClickHouse의 `LowCardinality(T)`, `Nullable(T)`, `Array(T)`처럼 내부 타입 선택이 필요한 템플릿 타입은 템플릿을 선택한 뒤 내부 타입 `T`를 별도 선택하게 한다.
- 템플릿 타입 저장값은 `LowCardinality(String)`처럼 사용자가 선택한 내부 타입이 반영된 완성형 타입 문자열로 저장한다.
- 후속 ClickHouse DDL 내보내기 시 `LowCardinality(T)` 컬럼의 Not Null이 해제되어 있으면 컬럼 타입은 `LowCardinality(Nullable(T))` 형식으로 생성한다.
- ClickHouse 프로젝트에서는 컬럼 상세에서 `MATERIALIZED`, `ALIAS`, `EPHEMERAL`, `CODEC`, `TTL` 컬럼 추가 속성을 여러 행으로 입력할 수 있게 한다.
- ClickHouse 컬럼 추가 속성의 `DEFAULT`는 별도 속성 종류로 제공하지 않고, 기존 컬럼 기본값 입력을 사용한다.
- ClickHouse 컬럼 추가 속성은 속성 종류와 표현식을 분리해 입력한다. 예를 들어 `MATERIALIZED toDate(event_time)`는 속성 종류 `MATERIALIZED`, 표현식 `toDate(event_time)`로 저장한다.
- ClickHouse `CODEC` 추가 속성은 표현식에 codec 인자만 입력하고, 후속 DDL 생성 시 `CODEC(...)` 형식으로 출력한다.
- 후속 ClickHouse DDL 내보내기 시 `Comment` 옵션을 선택하면 컬럼 표시명 또는 설명은 컬럼 정의의 `COMMENT '...'`로, 테이블 표시명은 `CREATE TABLE` 문의 `COMMENT '...'` 절로 생성한다.
- 기존 데이터에 현재 DBMS 후보가 아닌 타입이 저장되어 있으면 해당 값을 임시로 표시하되, 저장 시에는 현재 DBMS 후보 중 하나로 변경하도록 안내한다.
- 직접 입력을 허용할 경우 저장 시 검증 결과를 표시한다.

## 7. 동작 요구사항

- 프로젝트 생성 시 DBMS 종류는 필수값이다.
- 컬럼 타입 검증은 프로젝트 DBMS 기준으로 수행한다.
- 컬럼 생성, 수정, 그리드 저장, 관계 생성 중 FK 컬럼 자동 생성처럼 컬럼 타입을 저장하는 모든 서버 동작은 동일한 DBMS별 타입 후보를 기준으로 검증한다.
- 컬럼 추가 속성 저장은 DBMS 카탈로그의 `supportsColumnDbmsAttributes` 기능 플래그가 켜진 DBMS에서만 허용한다.
- `supportsColumnDbmsAttributes`가 꺼진 DBMS에서 컬럼 추가 속성 저장 요청이 들어오면 서버는 요청을 거부한다.
- ClickHouse 컬럼 추가 속성은 같은 컬럼 안에서 같은 종류를 중복 저장할 수 없다.
- ClickHouse 컬럼의 기존 `defaultValue`, `MATERIALIZED`, `ALIAS`, `EPHEMERAL`은 서로 배타적으로 검증한다.
- ClickHouse 컬럼의 `CODEC`, `TTL`은 각각 1개만 허용하되, 기존 `defaultValue`, `MATERIALIZED`, `ALIAS`, `EPHEMERAL` 중 하나와 함께 사용할 수 있다.
- 생성 후 DBMS 종류는 변경할 수 없다.
- ERD 복제 시 같은 프로젝트 안에서는 DBMS 설정을 그대로 따른다.
- 프로젝트 간 복제 기능을 후속 도입할 경우 DBMS 차이에 따른 타입 변환 정책이 필요하다.

## 8. 데이터 요구사항

DBMS 설정은 아래 데이터를 사용한다.

- `Project.dbmsType`
- `ColumnDefinition.type`
- ClickHouse 컬럼 추가 속성
- DBMS 카탈로그 설정 객체

설계 기준은 다음과 같다.

- `dbmsType`은 enum으로 저장한다.
- 컬럼 타입은 `type`, `length`, `precision`, `scale` 구조로 저장한다.
- `type`은 DBMS 타입 문자열로 저장해 후속 DBMS별 타입 확장을 막지 않는다.
- `length`, `precision`, `scale`은 타입별로 필요한 경우에만 사용하고, 사용하지 않는 필드는 null로 둔다.
- 타입 후보와 검증 규칙은 DBMS 카탈로그 설정 객체로 관리한다.
- 타입 후보, 기본 타입, 기능 플래그, 타입 검증 규칙은 화면과 서버가 같은 카탈로그를 사용한다.
- 카탈로그는 DBMS별로 표시명, enum 값, 선택 가능 여부, 기본 문자열 타입, 타입 후보, 템플릿 타입 규칙, 수치 필드 규칙, 컬럼 추가 속성 규칙, 기능 플래그를 포함한다.
- DBMS별 특수 기능은 가능하면 기능 플래그를 통해 분기하고, 특정 DBMS 이름을 직접 비교하는 조건은 카탈로그 내부 또는 좁은 도메인 유틸리티에만 둔다.
- 초기 타입 후보는 아래 범위를 기준으로 한다.

| DBMS | 타입 후보 |
| --- | --- |
| PostgreSQL | `bigint`, `integer`, `smallint`, `numeric`, `decimal`, `real`, `double precision`, `varchar`, `char`, `text`, `date`, `timestamp`, `timestamptz`, `boolean`, `uuid`, `jsonb` |
| MySQL | `BIGINT`, `INT`, `SMALLINT`, `TINYINT`, `DECIMAL`, `FLOAT`, `DOUBLE`, `VARCHAR`, `CHAR`, `TEXT`, `DATE`, `DATETIME`, `TIMESTAMP`, `BOOLEAN`, `JSON` |
| MariaDB | `BIGINT`, `INT`, `SMALLINT`, `TINYINT`, `DECIMAL`, `FLOAT`, `DOUBLE`, `VARCHAR`, `CHAR`, `TEXT`, `DATE`, `DATETIME`, `TIMESTAMP`, `BOOLEAN`, `JSON` |
| Oracle | `NUMBER`, `VARCHAR2`, `CHAR`, `CLOB`, `DATE`, `TIMESTAMP`, `BLOB` |
| ClickHouse | `Int8`, `Int16`, `Int32`, `Int64`, `Int128`, `Int256`, `UInt8`, `UInt16`, `UInt32`, `UInt64`, `UInt128`, `UInt256`, `Float32`, `Float64`, `BFloat16`, `Decimal`, `Decimal(P)`, `Decimal(P, S)`, `Decimal32(S)`, `Decimal64(S)`, `Decimal128(S)`, `Decimal256(S)`, `Bool`, `Boolean`, `String`, `FixedString`, `FixedString(N)`, `Date`, `Date32`, `Time`, `Time64`, `DateTime`, `DateTime64`, `UUID`, `IPv4`, `IPv6`, `Enum`, `Enum8`, `Enum16`, `Array(T)`, `Nullable(T)`, `LowCardinality(T)`, `Dynamic`, `JSON`, `AggregateFunction`, `SimpleAggregateFunction`, `Point`, `Ring`, `LineString`, `MultiLineString`, `Polygon`, `MultiPolygon`, `Geometry`, `QBit(element_type, dimension)`, `Expression`, `Set`, `Nothing`, `Interval` |

## 9. DBMS 추가 절차

새 DBMS를 추가할 때는 아래 순서로 확인한다.

1. `Project.dbmsType` enum 후보를 추가한다.
2. DBMS 카탈로그에 표시명, 선택 가능 여부, 기본 문자열 타입, 기능 플래그를 추가한다.
3. 타입 후보와 `length`, `precision`, `scale` 허용 규칙을 추가한다.
4. 템플릿 타입 또는 복합 타입 문법이 있으면 내부 타입 선택, 저장 문자열, 검증 규칙을 정의한다.
5. 컬럼 추가 속성처럼 DBMS 전용 컬럼 문법이 있으면 기능 플래그, 허용 속성 종류, 중복 정책, DDL 출력 정책을 정의한다.
6. 프로젝트 생성 화면과 프로젝트 설정 화면에서 표시명, 배지, 선택 가능 여부가 올바르게 보이는지 확인한다.
7. 컬럼 타입 combobox, 직접 입력 검증, 서버 저장 검증이 같은 카탈로그를 사용하는지 확인한다.
8. FK 컬럼 자동 생성, 조인 테이블 자동 생성, 파일 가져오기 타입 변환에서 기본 문자열 타입을 사용하도록 확인한다.
9. ERD 파일 가져오기/내보내기와 SQL DDL 가져오기에서 DBMS 식별자, 타입 매핑, 지원하지 않는 타입 경고를 추가한다. 후속 SQL DDL 내보내기를 구현할 때는 같은 DBMS 카탈로그를 기준으로 출력 규칙을 확장한다.
10. 제약조건명 길이, 허용 문자, 예약어 검증처럼 DBMS별 제약이 필요한 영역을 확인한다.
11. DBMS별 전용 UI가 필요하면 기능 플래그를 추가하고, 해당 UI가 다른 DBMS에 노출되지 않는지 확인한다.
12. 단위 테스트, 통합 테스트, E2E 테스트의 DBMS 후보 목록과 타입 검증 케이스를 갱신한다.

### 9.1 DBMS 추가 시 영향 받는 기능

| 기능 영역 | 확인할 내용 |
| --- | --- |
| 프로젝트 생성/설정 | DBMS 선택 옵션, 준비 중 후보 안내, 읽기 전용 표시, 배지 |
| 컬럼 관리 | 타입 후보, 수치 필드 규칙, 템플릿 타입, 기본 타입, 컬럼 추가 속성, 서버 검증 |
| 관계 관리 | FK 컬럼 자동 생성 시 기본 타입, 조인 테이블 자동 생성 타입 |
| 테이블 제약조건 | 이름 길이, 문자 제한, 예약어, DBMS별 인덱스/제약 차이 |
| 파일 가져오기/내보내기 | 원본 DBMS 판별, 타입 매핑, 기본 문자열 타입 변환, 경고 문구 |
| SQL DDL | DDL 가져오기 파서, 후속 DDL 내보내기 문법, comment 문법, DBMS 전용 옵션 |
| UI 공통 표시 | DBMS 배지, 프로젝트 스위처, 프로젝트 목록, 공유 링크 화면 |
| 테스트 | 타입 카탈로그, 프로젝트 생성, 컬럼 저장, 파일 교환, DBMS 전용 UI |

## 10. 오류와 빈 상태

- DBMS 미선택: 프로젝트 생성이 불가능함을 표시한다.
- 지원하지 않는 타입: 현재 DBMS에서 사용할 수 없는 타입임을 표시한다.
- 변경 불가: 이미 생성된 프로젝트의 DBMS는 MVP에서 변경할 수 없음을 안내한다.
- 준비 중 DBMS 선택: 후속 DBMS 후보를 미리 노출하는 경우 아직 선택할 수 없는 DBMS임을 표시하고 지원 예정 상태를 안내한다.

## 11. 테스트 기준

- 프로젝트 생성 시 DBMS 종류가 저장된다.
- DBMS 미선택 프로젝트 생성이 거부된다.
- 컬럼 타입 후보가 DBMS별로 달라진다.
- 지원하지 않는 컬럼 타입 저장이 거부된다.
- SQL DDL 가져오기에서 프로젝트 DBMS 기준 타입 해석과 타입 매핑이 적용된다.
- 화면과 서버의 타입 카탈로그가 같은 후보와 검증 규칙을 사용한다.
- DBMS별 기본 문자열 타입이 파일 가져오기 타입 변환과 FK 컬럼 자동 생성에 사용된다.
- DBMS별 기능 플래그에 따라 전용 UI가 필요한 DBMS에만 노출된다.
- `supportsColumnDbmsAttributes` 기능 플래그가 꺼진 DBMS에서는 컬럼 추가 속성 UI와 저장이 차단된다.
- ClickHouse 컬럼 추가 속성의 중복 정책과 `defaultValue` 배타 정책이 저장 검증에 적용된다.

## 12. 후속 확장

- DBMS 버전 선택
- 프로젝트 생성 후 DBMS 변경과 타입 변환
- 실제 DB 연결
- SQL DDL 내보내기
- DBMS별 타입 변환 가이드
