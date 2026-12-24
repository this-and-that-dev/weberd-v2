# 팀 협업 Git 커밋 전략

이 문서는 팀 협업 중 브랜치, 커밋, PR, 머지 방식을 일관되게 운영하기 위한 기준이다.

## 기본 원칙

- 작고 추적 가능한 커밋을 만든다.
- 브랜치 수명을 짧게 유지한다.
- 커밋을 만들기 전에는 이 문서를 먼저 읽고 따른다.
- 커밋 메시지는 이 문서에 정의된 Conventional Commits 형식을 사용하고, 요약 문장은 반드시 한글로 작성한다.
- 커밋은 하나의 의도만 담도록 작게 나눈다.
- 기획, 디자인, AGENTS 문서를 수정한 경우에는 별도 요청을 기다리지 않고 `main`에서 바로 커밋한 뒤 push한다.
- 기획, 디자인, AGENTS 문서 커밋을 만들기 위해 새 브랜치를 생성하지 않는다.
- 개발 코드 변경은 구현 후 사용자가 직접 확인하고 커밋을 요청한 경우에만 `main`에 커밋하고 push한다.
- 작업 브랜치는 필요할 때만 사용하고, 필수 흐름으로 요구하지 않는다.
- PR은 리뷰가 필요한 변경이나 별도 협업 흐름이 필요한 경우에만 선택적으로 생성한다.
- push 전에는 항상 `git pull --rebase`로 원격 최신 변경을 반영한다.
- 최신 `main`을 먼저 반영하지 않고 작업한 경우, `merge` 대신 `rebase`를 기본으로 적용해 충돌을 줄이고 선형 히스토리를 유지한다.
- `main` 브랜치는 항상 배포 가능한 상태로 유지한다.
- 커밋을 만들 때는 작고 의미 있는 단위로 나누고, push 전에는 최신 원격 변경을 반영한다.
- 리팩터링, 기능 변경, 문서 변경은 가능하면 커밋 단위를 분리한다.
- 문서 변경(기획/디자인/AGENTS 포함)은 작성 직후 즉시 `main`에서 커밋하고, push한다.

## main 직접 커밋 기준

문서 변경은 작성 직후 `main`에 직접 커밋하고 push할 수 있다.
개발 코드 변경은 사용자가 구현 결과를 직접 확인한 뒤 커밋을 요청한 경우에만 `main`에 직접 커밋하고 push한다.

`main` 직접 커밋 허용 범위:

- 기획, 디자인, AGENTS 등 프로젝트 운영 문서 변경
- 사용자가 커밋을 요청한 기능 개발, 버그 수정, 리팩터링, 테스트 추가 등 코딩 작업
- 개발 체크리스트와 기획 문서 갱신

단, 이 경우에도 커밋 메시지 규칙과 작은 커밋 단위 원칙은 그대로 지킨다.

리뷰가 필요하거나 여러 명이 같은 영역을 동시에 수정하는 경우에는 작업 브랜치와 PR을 선택적으로 사용한다.

## 브랜치 전략

기본 브랜치는 `main`을 사용한다.

기획, 디자인, AGENTS 문서 변경은 `main`에서 바로 커밋한 뒤 push한다.

개발 작업은 사용자가 구현 결과를 확인한 뒤 커밋을 요청한 경우에만 `main`에 직접 커밋하고 push한다.
작업 브랜치는 리뷰, 실험, 장기 작업처럼 분리가 필요한 경우에만 만든다.

작업 브랜치는 작업 목적에 따라 아래 접두사를 사용한다.

- `feature/*`: 새로운 기능
- `fix/*`: 버그 수정
- `refactor/*`: 동작 변경 없는 구조 개선
- `docs/*`: 문서 수정
- `chore/*`: 빌드, 설정, 의존성, 기타 관리 작업

예시:

```text
feature/content-editor
fix/oauth-redirect
docs/api-spec
chore/gradle-config
```

개발 브랜치를 만든 경우에는 이슈 또는 작업 단위로 짧게 유지하고, 가능하면 1~3일 안에 PR로 올린다.

문서별 커밋 기준:

- 기획 문서: `main`에서 바로 커밋 후 push
- 디자인 문서: `main`에서 바로 커밋 후 push
- AGENTS 문서: `main`에서 바로 커밋 후 push
- 개발 코드: 구현 후 사용자가 확인하고 커밋을 요청한 경우에만 `main`에 직접 커밋 후 push 가능

## 커밋 단위

커밋 하나는 하나의 의도만 담는다.

좋은 커밋 단위:

- 로그인 실패 메시지 수정
- 콘텐츠 카테고리 검증 추가
- 게시글 수정 API 테스트 추가

피해야 할 커밋 단위:

- 로그인 수정, CSS 변경, 테스트 정리를 한 커밋에 함께 포함
- `작업중`, `수정`, `마지막`처럼 의미가 불분명한 커밋

## 커밋 메시지 규칙

커밋 메시지는 Conventional Commits 형식을 사용한다.
`type`과 `scope`는 Conventional Commits 관례에 맞춰 영문 키워드를 사용하고, `summary`는 반드시 한글로 작성한다.
영문 고유명사, 라이브러리명, API 이름처럼 번역하면 의미가 흐려지는 단어는 필요한 범위에서만 원문을 유지한다.

```text
type(scope): summary
```

예시:

```text
feat(auth): 구글 OAuth 로그인 추가
fix(content): 잘못된 카테고리 요청 시 400 반환
refactor(user): 프로필 조회 로직 분리
test(content): 게시글 수정 권한 테스트 추가
docs(readme): 로컬 실행 방법 정리
chore: Gradle 의존성 업데이트
```

권장 `type`:

- `feat`: 새로운 기능
- `fix`: 버그 수정
- `refactor`: 동작 변경 없는 구조 개선
- `test`: 테스트 추가 또는 수정
- `docs`: 문서 수정
- `style`: 포맷팅, 세미콜론 등 동작과 무관한 변경
- `chore`: 빌드, 설정, 의존성 등 관리 작업
- `perf`: 성능 개선
- `ci`: CI 설정 변경

## PR 전략

PR은 필수 흐름이 아니라 선택 흐름이다.
리뷰가 필요하거나, 변경 규모가 크거나, 여러 사람이 같은 영역을 동시에 수정하는 경우에 사용한다.
PR 하나는 하나의 이슈나 기능 단위로 제한한다.

PR 제목도 커밋 메시지와 비슷한 형식을 사용한다.

```text
feat(content): 게시글 수정 API 추가
```

PR 본문에는 최소한 아래 내용을 포함한다.

```md
## 작업 내용
- 게시글 수정 API 추가
- 작성자 권한 검증 추가
- 수정 요청 DTO 검증 추가

## 테스트
- ./gradlew test
- 게시글 작성자가 아닌 경우 403 확인

## 참고
- closes #12
```

## 고위험 변경 기준

DB 스키마 변경, 인증 변경, 권한 변경은 사용자가 구현 결과를 확인하고 커밋을 요청한 경우에만 `main`에 직접 push할 수 있으며, push 전에 전체 테스트와 자체 점검을 모두 수행한다.

자체 점검 기준:

- DB 스키마 변경: 마이그레이션 적용, 롤백 가능성, 기존 데이터 영향 범위를 확인한다.
- 인증 변경: 로그인, 로그아웃, 세션 유지, 비로그인 접근 차단 흐름을 확인한다.
- 권한 변경: 소유자, 편집자, 공유 링크 사용자, 비로그인 사용자별 접근 가능 여부를 확인한다.

## 머지 전략

PR을 사용하는 경우에는 `Squash merge`를 기본으로 사용한다.

장점:

- `main` 히스토리가 깔끔해진다.
- 작업 중간 커밋이 많아도 PR 단위로 정리된다.
- 문제가 생겼을 때 PR 단위로 되돌리기 쉽다.

규칙:

- 작업 브랜치에서는 작고 의미 있는 커밋을 자유롭게 만든다.
- PR 머지 시 squash commit 메시지를 정리한다.
- PR을 사용하는 경우에는 `main`에 PR 단위의 완성된 커밋이 남도록 정리한다.
- PR 본문 반영 전/전송 전, 현재 브랜치가 최신 `main` 기준이 아니라면 우선 `git rebase main` 또는 `git pull --rebase`로 동기화한다.

## 작업 흐름

문서 작업 흐름:

```bash
git checkout main
git status
git add .
git pull --rebase
git commit -m "docs: 문서 변경 내용 요약"
git push origin main
```

`main` 직접 개발 작업 시작 전:

```bash
git checkout main
git pull --rebase
```

작업 중:

```bash
git status
```

사용자가 확인 후 커밋을 요청한 경우:

```bash
git status
git add .
git pull --rebase
./gradlew test
git commit -m "feat(content): 게시글 수정 API 추가"
git push origin main
```

작업 브랜치를 사용하는 경우:

```bash
git checkout main
git pull --rebase
git checkout -b feature/작업명
```

PR 올리기 전:

```bash
git checkout main
git pull --rebase
git checkout feature/작업명
git rebase main
./gradlew test
git push origin feature/작업명
```

충돌 해결 후:

```bash
git add .
git rebase --continue
```

## 팀 운영 규칙

- 문서 변경은 `main` 직접 커밋과 push를 허용한다.
- 코딩 변경은 사용자가 직접 확인하고 커밋을 요청한 경우에만 `main`에 커밋하고 push한다.
- push 전에는 항상 `git pull --rebase`로 원격 최신 변경을 반영한다.
- PR을 사용하는 경우에는 최소 1명 이상 리뷰 후 머지한다.
- 코딩 변경은 전체 테스트를 통과한 뒤 `main`에 push한다.
- 테스트 실패 시 `main`에 push하거나 PR을 머지하지 않는다.
- 커밋 메시지는 Conventional Commits를 사용하고, 요약 문장은 반드시 한글로 작성한다.
- PR을 사용하는 경우에는 너무 커지기 전에 자주 올린다.
- DB 스키마 변경, 인증/권한 변경은 전체 테스트와 자체 점검을 모두 마친 뒤 push한다.

## 이 저장소의 기본 합의

```text
브랜치: 문서는 main 직접 작업 허용, 코딩은 사용자 확인 후 커밋 요청 시 main push
커밋: Conventional Commits
PR: 선택 사용, 작업 단위로 작게
머지: PR 사용 시 Squash merge
main: 항상 배포 가능한 상태 유지
```
