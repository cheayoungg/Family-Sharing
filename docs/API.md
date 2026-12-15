# HomeProject API 명세서

작성일: 2026-09-24

## 개요

현재 구현된 API는 24개입니다: 인증 3개(`/api/auth/**`), 가족 구성원 1개(`/api/users`), 초대코드 2개(`/api/invite-code/**`), 일정 6개(`/api/schedules/**`), 가계부 4개(`/api/expenses/**`), 할 일 4개(`/api/tasks/**`), 공유사항 3개(`/api/notes/**`), 대시보드 1개(`/api/dashboard`). 기준 브랜치는 `feature/dashboard`입니다.

### 인증

- 방식: Stateless JWT (HS256). 세션·쿠키를 쓰지 않습니다.
- 헤더: `Authorization: Bearer <accessToken>`
- 토큰 만료: 24시간 (86,400초). Refresh 토큰은 아직 없습니다.
- 토큰 payload: `sub` = 사용자 id, `role` = `OWNER` | `MEMBER`
- 인증 없이 호출 가능: `/api/auth/**`. 그 외 모든 경로는 인증이 필요합니다(없는 경로도 토큰이 없으면 404가 아니라 401).

### 공통 응답 포맷

모든 응답은 `ApiResponse` 로 감싸집니다.

성공:

```json
{
  "success": true,
  "data": { ... },
  "error": null
}
```

실패:

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "DUPLICATE_EMAIL",
    "message": "이미 가입된 이메일입니다."
  }
}
```

요청 값 검증(`@Valid`) 실패 시 `code` 는 `INVALID_INPUT`, `message` 는 `필드명: 검증 메시지` 형식입니다(첫 번째 오류 1건만).

### 공통 에러 코드

| HTTP | code | message | 발생 상황 |
| --- | --- | --- | --- |
| 400 | `INVALID_INPUT` | 잘못된 입력입니다. | 검증 실패, JSON 파싱 실패, 경로 변수 타입 불일치, 쿼리 파라미터 누락·범위 초과 |
| 400 | `INVALID_SCHEDULE_TIME` | 종료 시간은 시작 시간보다 늦어야 합니다. | 일정 종료 시각이 시작 시각과 같거나 빠름 |
| 401 | `UNAUTHORIZED` | 인증이 필요합니다. | 토큰 없이 보호된 API 호출 |
| 401 | `INVALID_TOKEN` | 유효하지 않은 토큰입니다. | 서명 오류·형식 오류 토큰 |
| 401 | `EXPIRED_TOKEN` | 만료된 토큰입니다. | 만료된 토큰 |
| 401 | `INVALID_CREDENTIALS` | 이메일 또는 비밀번호가 올바르지 않습니다. | 로그인 실패 |
| 403 | `FORBIDDEN` | 접근 권한이 없습니다. | 권한 없는 리소스 접근 |
| 404 | `INVALID_INVITE_CODE` | 유효하지 않은 초대코드입니다. | 가입 시 존재하지 않는 코드 |
| 404 | `INVITE_CODE_NOT_FOUND` | 초대코드를 찾을 수 없습니다. | id로 조회한 코드 없음 |
| 404 | `USER_NOT_FOUND` | 사용자를 찾을 수 없습니다. | 없거나 탈퇴한 사용자를 담당자로 지정 |
| 404 | `SCHEDULE_NOT_FOUND` | 일정을 찾을 수 없습니다. | 없거나 삭제된 일정 |
| 404 | `EXPENSE_NOT_FOUND` | 지출 내역을 찾을 수 없습니다. | 없거나 삭제된 지출 내역 |
| 404 | `TASK_NOT_FOUND` | 할 일을 찾을 수 없습니다. | 없거나 삭제된 할 일 |
| 404 | `NOTE_NOT_FOUND` | 공유사항을 찾을 수 없습니다. | 없거나 삭제된 공유사항 |
| 409 | `DUPLICATE_EMAIL` | 이미 가입된 이메일입니다. | 이메일 중복 |
| 409 | `OWNER_ALREADY_EXISTS` | 이미 가족장이 등록되어 있습니다. | 가족장 중복 가입 |
| 409 | `INVITE_CODE_FULL` | 이미 정원이 찼습니다. | 초대코드 사용 한도 초과 |
| 409 | `SCHEDULE_CANCELED` | 취소된 일정은 완료 처리할 수 없습니다. | 취소된 일정 완료 처리 |
| 409 | `DATA_CONFLICT` | 요청이 기존 데이터와 충돌합니다. | DB 무결성 제약 위반(동시 가입 등) |
| 500 | `INTERNAL_SERVER_ERROR` | 서버 오류가 발생했습니다. | 처리되지 않은 예외 |

404/405/415 같은 Spring MVC 표준 오류는 `code` 에 HTTP 상태명(`NOT_FOUND`, `METHOD_NOT_ALLOWED` 등)이 들어갑니다.

## 인증(Auth) API

| Method | URL | 설명 | 인증 | 성공 상태 |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/signup-owner` | 가족장 회원가입 + 초대코드 발급 | 불필요 | 201 |
| POST | `/api/auth/signup` | 초대코드로 가족 구성원 회원가입 | 불필요 | 201 |
| POST | `/api/auth/login` | 로그인, Access Token 발급 | 불필요 | 200 |

### POST /api/auth/signup-owner — 가족장 회원가입

가족장(`OWNER`)을 만들고, 나머지 가족이 쓸 초대코드를 함께 발급합니다. 시스템 전체에 가족장은 1명만 등록할 수 있습니다.

**Request Body**

| 필드 | 타입 | 필수 | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `name` | string | O | 최대 50자 | 이름 |
| `email` | string | O | 이메일 형식 | 로그인 이메일 |
| `password` | string | O | 8~64자 | 비밀번호 |
| `familySize` | integer | O | 1 이상 20 이하 | 본인 포함 총 가족 인원 |

```json
{
  "name": "홍길동",
  "email": "owner@example.com",
  "password": "password123",
  "familySize": 4
}
```

**Response 201**

초대코드 `maxUses` = `familySize - 1` (본인 제외). 코드는 `FAMILY-XXXX-XXXX` 형식이며, 헷갈리는 문자(0/O, 1/I)는 쓰지 않습니다.

```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "홍길동",
    "email": "owner@example.com",
    "role": "OWNER",
    "inviteCode": {
      "id": 1,
      "code": "FAMILY-7KQM-X2PA",
      "maxUses": 3,
      "usedCount": 0
    }
  },
  "error": null
}
```

**Errors**: 400 `INVALID_INPUT` · 409 `OWNER_ALREADY_EXISTS` · 409 `DUPLICATE_EMAIL`

### POST /api/auth/signup — 구성원 회원가입

가족장이 받은 초대코드로 `MEMBER` 를 만듭니다. 성공하면 초대코드 `usedCount` 가 1 증가합니다. 동시 가입은 행 잠금으로 직렬화되어 정원을 넘지 않습니다.

**Request Body**

| 필드 | 타입 | 필수 | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `name` | string | O | 최대 50자 | 이름 |
| `email` | string | O | 이메일 형식 | 로그인 이메일 |
| `password` | string | O | 8~64자 | 비밀번호 |
| `inviteCode` | string | O | 공백 불가 | 초대코드 (예: `FAMILY-7KQM-X2PA`) |

```json
{
  "name": "홍길순",
  "email": "member@example.com",
  "password": "password123",
  "inviteCode": "FAMILY-7KQM-X2PA"
}
```

**Response 201**

```json
{
  "success": true,
  "data": {
    "id": 2,
    "name": "홍길순",
    "email": "member@example.com",
    "role": "MEMBER"
  },
  "error": null
}
```

**Errors**: 400 `INVALID_INPUT` · 404 `INVALID_INVITE_CODE` · 409 `INVITE_CODE_FULL` · 409 `DUPLICATE_EMAIL` · 409 `DATA_CONFLICT`

### POST /api/auth/login — 로그인

이메일·비밀번호가 맞으면 Access Token을 돌려줍니다. 가입 여부가 드러나지 않도록 이메일 없음·비밀번호 불일치·탈퇴 계정을 모두 같은 에러로 응답합니다.

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `email` | string | O | 로그인 이메일 |
| `password` | string | O | 비밀번호 |

```json
{
  "email": "owner@example.com",
  "password": "password123"
}
```

**Response 200**

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `accessToken` | string | JWT |
| `tokenType` | string | 항상 `Bearer` |
| `expiresIn` | number | 만료까지 남은 초 (86400) |

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
    "tokenType": "Bearer",
    "expiresIn": 86400
  },
  "error": null
}
```

**Errors**: 400 `INVALID_INPUT` · 401 `INVALID_CREDENTIALS`

## 가족 구성원(User) API

일정·할 일을 등록할 때 담당자를 고르기 위한 목록입니다. 로그인한 사용자 누구나 조회할 수 있습니다.

| Method | URL | 설명 | 권한 | 성공 상태 |
| --- | --- | --- | --- | --- |
| GET | `/api/users` | 가족 구성원 목록 | 로그인 | 200 |

### GET /api/users — 목록 조회

탈퇴한(`deletedAt` 이 채워진) 사용자는 빠지고, 가입 순으로 돌려줍니다. 이메일·비밀번호는 내려주지 않습니다.

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `id` | number | 사용자 id (담당자 지정에 쓰는 `assigneeId`) |
| `name` | string | 이름 |
| `role` | string | `OWNER` / `MEMBER` |

**Response 200**

```json
{
  "success": true,
  "data": [
    { "id": 6, "name": "홍길동", "role": "OWNER" },
    { "id": 7, "name": "홍길순", "role": "MEMBER" }
  ],
  "error": null
}
```

**Errors**: 401

## 초대코드(InviteCode) API

| Method | URL | 설명 | 인증 | 성공 상태 |
| --- | --- | --- | --- | --- |
| GET | `/api/invite-code` | 내가 발급한 초대코드 조회 | 필요 (가족장만) | 200 |
| PATCH | `/api/invite-code/{id}/increase-max-uses` | 초대코드 사용 한도 늘리기 | 필요 (코드 발급자만) | 200 |

### GET /api/invite-code — 내 초대코드 조회

가족장이 가입할 때 발급받은 초대코드를 다시 봅니다. 가족에게 코드를 다시 알려 주거나, 남은 인원(`maxUses - usedCount`)을 확인할 때 씁니다. 역할이 `OWNER` 인 사용자만 호출할 수 있습니다. 발급한 코드가 여럿이면 가장 최근 것을 돌려줍니다.

**Headers**: `Authorization: Bearer <accessToken>`

**Response 200**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "code": "FAMILY-7KQM-X2PA",
    "maxUses": 3,
    "usedCount": 1
  },
  "error": null
}
```

**Errors**: 401 `UNAUTHORIZED` / `INVALID_TOKEN` / `EXPIRED_TOKEN` · 403 `FORBIDDEN` (가족장이 아님) · 404 `INVITE_CODE_NOT_FOUND` (발급한 코드가 없음)

### PATCH /api/invite-code/{id}/increase-max-uses — 사용 한도 늘리기

가족이 늘었을 때 기존 초대코드의 `maxUses` 를 `additionalSlots` 만큼 늘립니다. 코드를 발급한 사용자(가족장)만 호출할 수 있습니다.

**Headers**: `Authorization: Bearer <accessToken>`

**Path Variable**

| 이름 | 타입 | 설명 |
| --- | --- | --- |
| `id` | number | 초대코드 id (가족장 가입 응답의 `inviteCode.id`) |

**Request Body**

| 필드 | 타입 | 필수 | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `additionalSlots` | integer | O | 1 이상 10 이하 | 추가할 사용 횟수 (한 번에 최대 10) |

```json
{
  "additionalSlots": 2
}
```

**Response 200**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "code": "FAMILY-7KQM-X2PA",
    "maxUses": 5,
    "usedCount": 3
  },
  "error": null
}
```

**Errors**: 400 `INVALID_INPUT` · 401 `UNAUTHORIZED` / `INVALID_TOKEN` / `EXPIRED_TOKEN` · 403 `FORBIDDEN` (발급자가 아님) · 404 `INVITE_CODE_NOT_FOUND`

## 일정(Schedule) API

모든 일정 API는 인증이 필요합니다. 수정·삭제는 일정 담당자(`assignee`) 본인만 할 수 있고, 조회·등록·완료 처리는 로그인한 사용자 누구나 할 수 있습니다. 삭제된 일정은 모든 API에서 없는 것으로 취급됩니다(404).

| Method | URL | 설명 | 권한 | 성공 상태 |
| --- | --- | --- | --- | --- |
| GET | `/api/schedules?year=&month=` | 해당 월의 일정 목록 | 로그인 | 200 |
| GET | `/api/schedules/{id}` | 일정 상세 | 로그인 | 200 |
| POST | `/api/schedules` | 일정 등록 | 로그인 | 201 |
| PATCH | `/api/schedules/{id}` | 일정 수정 | 담당자 본인 | 200 |
| PATCH | `/api/schedules/{id}/complete` | 완료 처리 | 로그인 | 200 |
| DELETE | `/api/schedules/{id}` | 삭제 (soft delete) | 담당자 본인 | 200 |

**일정 응답 객체** (`ScheduleResponse`)

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `id` | number | 일정 id |
| `title` | string | 제목 |
| `startTime` | string | 시작 시각 (`yyyy-MM-ddTHH:mm:ss`, 시간대 없음) |
| `endTime` | string | 종료 시각 (`yyyy-MM-ddTHH:mm:ss`, 시간대 없음) |
| `assignee` | object | 담당자 `{ id, name }` |
| `status` | string | `PLANNED` \| `DONE` \| `CANCELED` |

```json
{
  "id": 1,
  "title": "병원 예약",
  "startTime": "2026-10-02T10:00:00",
  "endTime": "2026-10-02T11:00:00",
  "assignee": { "id": 6, "name": "홍길동" },
  "status": "PLANNED"
}
```

### GET /api/schedules — 월별 목록

해당 월에 조금이라도 걸친 일정을 시작 시각 순으로 돌려줍니다. 9/30~10/2 일정은 9월과 10월 목록에 모두 나옵니다.

**Query Parameter**

| 이름 | 타입 | 필수 | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `year` | integer | O | 1~9999 | 연도 |
| `month` | integer | O | 1~12 | 월 |

```http
GET /api/schedules?year=2026&month=10
Authorization: Bearer <accessToken>
```

**Response 200**

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "title": "병원 예약",
      "startTime": "2026-10-02T10:00:00",
      "endTime": "2026-10-02T11:00:00",
      "assignee": { "id": 6, "name": "홍길동" },
      "status": "PLANNED"
    }
  ],
  "error": null
}
```

일정이 없으면 `data` 는 빈 배열입니다.

**Errors**: 400 `INVALID_INPUT` (파라미터 누락·범위 초과) · 401

### GET /api/schedules/{id} — 상세 조회

**Response 200**: `data` 에 일정 응답 객체 하나.

**Errors**: 401 · 404 `SCHEDULE_NOT_FOUND`

### POST /api/schedules — 등록

새 일정은 항상 `PLANNED` 상태로 만들어집니다.

**Request Body**

| 필드 | 타입 | 필수 | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `title` | string | O | 공백 불가, 최대 100자 | 제목 |
| `startTime` | string | O | `yyyy-MM-ddTHH:mm:ss` | 시작 시각 |
| `endTime` | string | O | `startTime` 보다 뒤 (같으면 안 됨) | 종료 시각 |
| `assigneeId` | number | O | 존재하는 사용자 id | 담당자 |

```json
{
  "title": "병원 예약",
  "startTime": "2026-10-02T10:00:00",
  "endTime": "2026-10-02T11:00:00",
  "assigneeId": 6
}
```

**Response 201**: `data` 에 생성된 일정 응답 객체.

**Errors**: 400 `INVALID_INPUT` · 400 `INVALID_SCHEDULE_TIME` · 401 · 404 `USER_NOT_FOUND`

### PATCH /api/schedules/{id} — 수정

담당자 본인만 수정할 수 있습니다. 보낸 필드만 바뀌고, 빠진 필드(또는 `null`)는 기존 값을 유지합니다. `assigneeId` 를 보내면 담당자를 다른 사람으로 넘길 수 있고, 넘긴 뒤에는 새 담당자만 수정·삭제할 수 있습니다.

**Request Body** (모두 선택)

| 필드 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `title` | string | 공백 불가, 최대 100자 | 제목 |
| `startTime` | string | `yyyy-MM-ddTHH:mm:ss` | 시작 시각 |
| `endTime` | string | `yyyy-MM-ddTHH:mm:ss` | 종료 시각 |
| `assigneeId` | number | 존재하는 사용자 id | 새 담당자 |

시작·종료 시각은 하나만 보내도 기존 값과 합쳐서 검사합니다. 예를 들어 `startTime` 만 기존 `endTime` 과 같거나 늦게 보내면 `INVALID_SCHEDULE_TIME` 입니다.

```json
{
  "title": "마트 장보기"
}
```

**Response 200**: `data` 에 수정된 일정 응답 객체.

**Errors**: 400 `INVALID_INPUT` · 400 `INVALID_SCHEDULE_TIME` · 401 · 403 `FORBIDDEN` (담당자가 아님) · 404 `SCHEDULE_NOT_FOUND` · 404 `USER_NOT_FOUND`

### PATCH /api/schedules/{id}/complete — 완료 처리

상태를 `DONE` 으로 바꿉니다. 요청 본문은 없습니다. 이미 `DONE` 인 일정은 그대로 성공합니다.

**Response 200**: `data` 에 `status: "DONE"` 인 일정 응답 객체.

**Errors**: 401 · 404 `SCHEDULE_NOT_FOUND` · 409 `SCHEDULE_CANCELED`

### DELETE /api/schedules/{id} — 삭제

담당자 본인만 삭제할 수 있습니다. 데이터는 지우지 않고 `deletedAt` 만 채우며(soft delete), 이후 조회·수정·삭제에서는 404가 납니다.

**Response 200**

```json
{
  "success": true,
  "data": null,
  "error": null
}
```

**Errors**: 401 · 403 `FORBIDDEN` (담당자가 아님) · 404 `SCHEDULE_NOT_FOUND`

## 가계부(Expense) API

모든 가계부 API는 인증이 필요하고, 로그인한 사용자 누구나 등록·납부 처리·삭제할 수 있습니다. 지출 내역에는 등록자나 담당자 정보가 없어서 본인 여부는 검사하지 않습니다. 삭제된 지출 내역은 모든 API에서 없는 것으로 취급됩니다(404).

| Method | URL | 설명 | 권한 | 성공 상태 |
| --- | --- | --- | --- | --- |
| GET | `/api/expenses?status=` | 지출 목록 (납부 상태 필터) | 로그인 | 200 |
| POST | `/api/expenses` | 지출 등록 | 로그인 | 201 |
| PATCH | `/api/expenses/{id}/pay` | 납부 처리 | 로그인 | 200 |
| DELETE | `/api/expenses/{id}` | 삭제 (soft delete) | 로그인 | 200 |

**지출 응답 객체** (`ExpenseResponse`)

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `id` | number | 지출 id |
| `category` | string | 분류 (예: 관리비, 통신비) |
| `amount` | number | 금액 (소수점 둘째 자리까지) |
| `dueDate` | string | 납부 기한 (`yyyy-MM-dd`) |
| `paidStatus` | boolean | 납부 여부 |
| `memo` | string \| null | 메모 |

```json
{
  "id": 1,
  "category": "관리비",
  "amount": 250000.00,
  "dueDate": "2026-10-25",
  "paidStatus": false,
  "memo": "10월분"
}
```

### GET /api/expenses — 목록 조회

납부 기한이 빠른 순으로 돌려줍니다.

**Query Parameter**

| 이름 | 타입 | 필수 | 값 | 설명 |
| --- | --- | --- | --- | --- |
| `status` | string | X | `UNPAID` \| `PAID` | 빼면 전체 |

```http
GET /api/expenses?status=UNPAID
Authorization: Bearer <accessToken>
```

**Response 200**

```json
{
  "success": true,
  "data": [
    {
      "id": 2,
      "category": "통신비",
      "amount": 55000.00,
      "dueDate": "2026-10-20",
      "paidStatus": false,
      "memo": null
    },
    {
      "id": 1,
      "category": "관리비",
      "amount": 250000.00,
      "dueDate": "2026-10-25",
      "paidStatus": false,
      "memo": "10월분"
    }
  ],
  "error": null
}
```

지출 내역이 없으면 `data` 는 빈 배열입니다.

**Errors**: 400 `INVALID_INPUT` (`status` 가 `UNPAID`/`PAID` 가 아님) · 401

### POST /api/expenses — 등록

새 지출은 항상 미납(`paidStatus: false`) 상태로 만들어집니다.

**Request Body**

| 필드 | 타입 | 필수 | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `category` | string | O | 공백 불가, 최대 50자 | 분류 |
| `amount` | number | O | 0보다 큼, 정수부 15자리·소수점 2자리 이하 | 금액 |
| `dueDate` | string | O | `yyyy-MM-dd` | 납부 기한 |
| `memo` | string | X | 최대 255자 | 메모 |

```json
{
  "category": "관리비",
  "amount": 250000,
  "dueDate": "2026-10-25",
  "memo": "10월분"
}
```

**Response 201**: `data` 에 생성된 지출 응답 객체.

**Errors**: 400 `INVALID_INPUT` · 401

### PATCH /api/expenses/{id}/pay — 납부 처리

`paidStatus` 를 `true` 로 바꿉니다. 요청 본문은 없습니다. 이미 납부된 내역은 그대로 성공합니다.

**Response 200**: `data` 에 `paidStatus: true` 인 지출 응답 객체.

**Errors**: 401 · 404 `EXPENSE_NOT_FOUND`

### DELETE /api/expenses/{id} — 삭제

데이터는 지우지 않고 `deletedAt` 만 채우며(soft delete), 이후 조회 목록에서 빠지고 납부 처리·삭제에서는 404가 납니다.

**Response 200**

```json
{
  "success": true,
  "data": null,
  "error": null
}
```

**Errors**: 401 · 404 `EXPENSE_NOT_FOUND`

## 할 일(Task) API

집안일 같은 역할 분담을 관리합니다. 모든 할 일 API는 인증이 필요합니다. 삭제는 담당자(`assignee`) 본인만 할 수 있고, 조회·등록·완료 체크는 로그인한 사용자 누구나 할 수 있습니다. 삭제된 할 일은 모든 API에서 없는 것으로 취급됩니다(404).

| Method | URL | 설명 | 권한 | 성공 상태 |
| --- | --- | --- | --- | --- |
| GET | `/api/tasks?assigneeId=` | 할 일 목록 (담당자 필터) | 로그인 | 200 |
| POST | `/api/tasks` | 할 일 등록 | 로그인 | 201 |
| PATCH | `/api/tasks/{id}/complete` | 완료 체크 | 로그인 | 200 |
| DELETE | `/api/tasks/{id}` | 삭제 (soft delete) | 담당자 본인 | 200 |

**할 일 응답 객체** (`TaskResponse`)

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `id` | number | 할 일 id |
| `title` | string | 제목 |
| `assignee` | object | 담당자 `{ id, name }` |
| `isRecurring` | boolean | 반복 여부 (현재는 저장만 하고, 완료 후 자동으로 다시 `TODO` 가 되지는 않음) |
| `status` | string | `TODO` / `DONE` |

```json
{
  "id": 1,
  "title": "분리수거",
  "assignee": { "id": 7, "name": "홍길순" },
  "isRecurring": true,
  "status": "TODO"
}
```

### GET /api/tasks — 목록 조회

등록 순으로 돌려줍니다.

**Query Parameter**

| 이름 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `assigneeId` | number | X | 담당자 id. 빼면 전체, 없는 사용자 id면 빈 배열 |

```http
GET /api/tasks?assigneeId=7
Authorization: Bearer <accessToken>
```

**Response 200**

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "title": "분리수거",
      "assignee": { "id": 7, "name": "홍길순" },
      "isRecurring": true,
      "status": "TODO"
    }
  ],
  "error": null
}
```

**Errors**: 400 `INVALID_INPUT` (`assigneeId` 가 숫자가 아님) · 401

### POST /api/tasks — 등록

새 할 일은 항상 `TODO` 상태로 만들어집니다.

**Request Body**

| 필드 | 타입 | 필수 | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `title` | string | O | 공백 불가, 최대 100자 | 제목 |
| `assigneeId` | number | O | 존재하는 사용자 id | 담당자 |
| `isRecurring` | boolean | O | | 반복 여부 |

```json
{
  "title": "분리수거",
  "assigneeId": 7,
  "isRecurring": true
}
```

**Response 201**: `data` 에 생성된 할 일 응답 객체.

**Errors**: 400 `INVALID_INPUT` · 401 · 404 `USER_NOT_FOUND`

### PATCH /api/tasks/{id}/complete — 완료 체크

상태를 `DONE` 으로 바꿉니다. 요청 본문은 없습니다. 이미 `DONE` 인 할 일은 그대로 성공합니다.

**Response 200**: `data` 에 `status: "DONE"` 인 할 일 응답 객체.

**Errors**: 401 · 404 `TASK_NOT_FOUND`

### DELETE /api/tasks/{id} — 삭제

담당자 본인만 삭제할 수 있습니다. 데이터는 지우지 않고 `deletedAt` 만 채우며(soft delete), 이후 목록에서 빠지고 완료 체크·삭제에서는 404가 납니다.

**Response 200**

```json
{
  "success": true,
  "data": null,
  "error": null
}
```

**Errors**: 401 · 403 `FORBIDDEN` (담당자가 아님) · 404 `TASK_NOT_FOUND`

## 공유사항(SharedNote) API

"문앞에 택배 받아줘" 같은 가족 게시판 글을 관리합니다. 모든 공유사항 API는 인증이 필요하고, 로그인한 사용자 누구나 등록·삭제할 수 있습니다. 등록할 때 담당자나 작성자를 받지 않아서 본인 여부는 검사하지 않습니다. 삭제된 공유사항은 모든 API에서 없는 것으로 취급됩니다(404).

| Method | URL | 설명 | 권한 | 성공 상태 |
| --- | --- | --- | --- | --- |
| GET | `/api/notes?category=` | 공유사항 목록 (카테고리 필터) | 로그인 | 200 |
| POST | `/api/notes` | 공유사항 등록 | 로그인 | 201 |
| DELETE | `/api/notes/{id}` | 삭제 (soft delete) | 로그인 | 200 |

**공유사항 응답 객체** (`SharedNoteResponse`)

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `id` | number | 공유사항 id |
| `title` | string | 제목 |
| `content` | string | 내용 |
| `category` | string | 카테고리 (자유 문자열) |
| `assignee` | object / null | 담당자 `{ id, name }`. 등록 API로는 지정할 수 없어 현재는 항상 `null` |
| `createdAt` | string | 작성 시각 (ISO-8601, 시간대 없음, 소수 초 자릿수는 값에 따라 달라짐) |

```json
{
  "id": 1,
  "title": "택배",
  "content": "문앞에 택배 받아줘~",
  "category": "부탁",
  "assignee": null,
  "createdAt": "2026-09-28T09:15:30.123456"
}
```

### GET /api/notes — 목록 조회

최신 글이 위로 오도록(`createdAt` 내림차순) 돌려줍니다.

**Query Parameter**

| 이름 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `category` | string | X | 카테고리. 빼면 전체, 정확히 일치하는 것만 조회 (앞뒤 공백도 구분) |

```http
GET /api/notes?category=부탁
Authorization: Bearer <accessToken>
```

**Response 200**

```json
{
  "success": true,
  "data": [
    {
      "id": 3,
      "title": "우유 사 와",
      "content": "퇴근길에 우유 하나만",
      "category": "부탁",
      "assignee": null,
      "createdAt": "2026-09-28T18:02:11.482913"
    },
    {
      "id": 1,
      "title": "택배",
      "content": "문앞에 택배 받아줘~",
      "category": "부탁",
      "assignee": null,
      "createdAt": "2026-09-28T09:15:30.123456"
    }
  ],
  "error": null
}
```

해당 카테고리가 없거나 공유사항이 없으면 `data` 는 빈 배열입니다.

**Errors**: 401

### POST /api/notes — 등록

**Request Body**

| 필드 | 타입 | 필수 | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `title` | string | O | 공백 불가, 최대 100자 | 제목 |
| `content` | string | O | 공백 불가, 최대 5,000자 | 내용 |
| `category` | string | O | 공백 불가, 최대 50자 | 카테고리 |

```json
{
  "title": "택배",
  "content": "문앞에 택배 받아줘~",
  "category": "부탁"
}
```

**Response 201**: `data` 에 생성된 공유사항 응답 객체.

**Errors**: 400 `INVALID_INPUT` · 401

### DELETE /api/notes/{id} — 삭제

데이터는 지우지 않고 `deletedAt` 만 채우며(soft delete), 이후 목록에서 빠지고 다시 삭제하면 404가 납니다.

**Response 200**

```json
{
  "success": true,
  "data": null,
  "error": null
}
```

**Errors**: 401 · 404 `NOTE_NOT_FOUND`

## 대시보드(Dashboard) API

홈 화면에 보여줄 오늘 일정, 미완료 할 일, 미납 지출을 한 번에 돌려줍니다. 인증이 필요하고, 로그인한 사용자 누구나 조회할 수 있습니다. 별도 데이터를 저장하지 않고 일정·할 일·가계부 조회 결과를 모아서 보여줍니다.

| Method | URL | 설명 | 권한 | 성공 상태 |
| --- | --- | --- | --- | --- |
| GET | `/api/dashboard` | 오늘 기준 대시보드 | 로그인 | 200 |

### GET /api/dashboard — 대시보드 조회

"오늘"은 서버 시간대와 관계없이 **한국 시간(Asia/Seoul)** 기준입니다. 요청 파라미터는 없습니다.

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `date` | string | 기준 날짜 (`yyyy-MM-dd`, 한국 시간 오늘) |
| `todaySchedules` | array | 오늘에 조금이라도 걸친 일정. 전날 밤에 시작해 오늘 끝나는 일정도 포함하고, 완료·취소된 일정도 나옵니다. 시작 시각 순. 항목은 [일정 응답 객체](#일정schedule-api) |
| `incompleteTasks` | array | 상태가 `TODO` 인 할 일 전체. 등록 순. 항목은 [할 일 응답 객체](#할-일task-api) |
| `unpaidExpenses` | array | 미납 지출 전체 (기한이 지난 것과 남은 것 모두). 납부 기한 순. 항목은 [지출 응답 객체](#가계부expense-api) |

```http
GET /api/dashboard
Authorization: Bearer <accessToken>
```

**Response 200**

```json
{
  "success": true,
  "data": {
    "date": "2026-10-02",
    "todaySchedules": [
      {
        "id": 3,
        "title": "병원 예약",
        "startTime": "2026-10-02T10:00:00",
        "endTime": "2026-10-02T11:00:00",
        "assignee": { "id": 6, "name": "홍길동" },
        "status": "PLANNED"
      }
    ],
    "incompleteTasks": [
      {
        "id": 1,
        "title": "분리수거",
        "assignee": { "id": 7, "name": "홍길순" },
        "isRecurring": true,
        "status": "TODO"
      }
    ],
    "unpaidExpenses": [
      {
        "id": 2,
        "category": "통신비",
        "amount": 55000.00,
        "dueDate": "2026-09-25",
        "paidStatus": false,
        "memo": null
      }
    ]
  },
  "error": null
}
```

해당하는 항목이 없으면 각 목록은 빈 배열입니다.

**Errors**: 401

## 데이터 모델

모든 엔티티는 공통 필드 `id`, `createdAt`, `updatedAt`, `deletedAt`(soft delete)을 가집니다. `deletedAt` 이 채워진 사용자는 로그인할 수 없고 담당자로 지정할 수 없습니다. 초대코드·일정·지출 내역·할 일·공유사항은 없는 것으로 취급됩니다.

| 엔티티 (테이블) | 주요 필드 | API 여부 |
| --- | --- | --- |
| User (`users`) | `name`, `email`(unique), `password`(BCrypt), `role` | 있음 (인증 API, 구성원 목록) |
| InviteCode (`invite_codes`) | `code`(unique), `maxUses`, `usedCount`, `createdBy`→User | 있음 |
| Schedule (`schedules`) | `title`, `startTime`, `endTime`, `assignee`→User, `status` | 있음 |
| Expense (`expenses`) | `category`, `amount`(decimal), `dueDate`, `paidStatus`, `memo` | 있음 |
| Task (`tasks`) | `title`, `assignee`→User, `recurring`, `status` | 있음 |
| SharedNote (`shared_notes`) | `title`, `content`(text), `category`, `assignee`→User | 있음 |

### Enum

| Enum | 값 |
| --- | --- |
| `Role` | `OWNER`(가족장), `MEMBER`(구성원) |
| `ScheduleStatus` | `PLANNED`, `DONE`, `CANCELED` |
| `TaskStatus` | `TODO`, `DONE` |
