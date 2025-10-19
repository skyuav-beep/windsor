# 윈저브로커 방판 — 스키마·API·문서·와이어프레임 v0.1

> 본 캔버스는 다음 5개 산출물을 한 곳에 모은 초안입니다.
> 1) Prisma 스키마 초안  2) OpenAPI YAML v0  3) mblockapi.md  4) 엑셀 템플릿 사양  5) 관리자 다크/라이트 토글 UI 와이어프레임

---

## 1) Prisma 스키마 초안 (`prisma/schema.prisma`)
```prisma
// Datasource & generator
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ===== Core Models =====
model User {
  id            String   @id @default(cuid())
  email         String   @unique
  passwordHash  String
  nickname      String
  role          UserRole @default(USER)
  refCode       String   @unique
  referrerId    String?  @db.VarChar(191)
  referrer      User?    @relation("UserReferrer", fields: [referrerId], references: [id])
  referrals     User[]   @relation("UserReferrer")
  usdtAddress   String?
  otpEnabled    Boolean  @default(false)
  otpSecret     String?
  telegramChatId String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  windsorAccounts WindsorAccount[]
  profitEntries   ProfitEntry[]
  bonusPayouts    BonusPayout[] @relation("BonusToUser")
  walletLedgers   WalletLedger[]
  withdrawals     WithdrawalRequest[]

  @@index([referrerId])
}

enum UserRole {
  USER
  MANAGER
  ADMIN
  OWNER
}

model WindsorAccount {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id])
  windsorEmail  String   // Windsor 브로커 가입 이메일(계정 식별자)
  investedAmount Decimal  @db.Decimal(18,6)
  currency      String   // "USD" 기본
  status        AccountStatus @default(PENDING)
  approvedAt    DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@unique([userId, windsorEmail])
  @@index([windsorEmail])
}

enum AccountStatus {
  PENDING
  APPROVED
  REJECTED
}

model ProfitEntry {
  id              String   @id @default(cuid())
  userId          String
  user            User     @relation(fields: [userId], references: [id])
  windsorAccountId String
  windsorAccount  WindsorAccount @relation(fields: [windsorAccountId], references: [id])
  amountUSD       Decimal  @db.Decimal(18,6)
  profitDate      DateTime
  note            String?
  source          ProfitSource @default(MANUAL)
  status          ProfitStatus @default(PROCESSED)
  createdAt       DateTime @default(now())

  bonusPayouts    BonusPayout[]

  @@index([userId, profitDate])
  @@index([windsorAccountId, profitDate])
}

enum ProfitSource { MANUAL EXCEL }

enum ProfitStatus { PENDING PROCESSED FAILED }

// 2단계 분배 구조: level=1,2 고정
model BonusPayout {
  id             String   @id @default(cuid())
  profitEntryId  String
  profitEntry    ProfitEntry @relation(fields: [profitEntryId], references: [id])
  beneficiaryId  String
  beneficiary    User     @relation(name: "BonusToUser", fields: [beneficiaryId], references: [id])
  level          Int      // 1 or 2
  percent        Decimal  @db.Decimal(10,4)
  amountUSD      Decimal  @db.Decimal(18,6)
  status         PayoutStatus @default(PENDING)
  txId           String?
  createdAt      DateTime @default(now())

  @@index([beneficiaryId, level])
  @@index([profitEntryId])
}

enum PayoutStatus { PENDING PAID FAILED }

model WalletLedger {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id])
  type          LedgerType
  direction     LedgerDirection
  amountUSD     Decimal  @db.Decimal(18,6)
  balanceAfter  Decimal  @db.Decimal(18,6)
  refId         String?
  memo          String?
  createdAt     DateTime @default(now())

  @@index([userId, createdAt])
}

enum LedgerType { BONUS ADJUSTMENT WITHDRAWAL }

enum LedgerDirection { CREDIT DEBIT }

model WithdrawalRequest {
  id         String   @id @default(cuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id])
  amountUSD  Decimal  @db.Decimal(18,6)
  network    String   @default("BEP20")
  address    String
  otpVerifiedAt DateTime?
  status     WithdrawalStatus @default(PENDING)
  txHash     String?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([status, createdAt])
}

enum WithdrawalStatus { PENDING PAYING PAID REJECTED }

model Announcement {
  id          String   @id @default(cuid())
  title       String
  body        String
  pinned      Boolean  @default(false)
  publishedAt DateTime?
  createdAt   DateTime @default(now())
}

model Ticket {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  subject   String
  content   String
  status    TicketStatus @default(OPEN)
  adminReply String?
  closedAt  DateTime?
  createdAt DateTime @default(now())

  @@index([userId, status])
}

enum TicketStatus { OPEN ANSWERED CLOSED }

model Setting {
  key      String  @id
  valueJSON Json
  updatedAt DateTime @updatedAt
}

model AdminWallet {
  id          String   @id @default(cuid())
  label       String
  address     String   @unique
  type        WalletType
  balanceCache Decimal? @db.Decimal(38,18)
  canPayout   Boolean  @default(false)
}

enum WalletType { BNB USDT }

model AuditLog {
  id        String   @id @default(cuid())
  actorId   String?
  action    String
  entity    String
  entityId  String?
  diffJSON  Json?
  ip        String?
  ua        String?
  createdAt DateTime @default(now())
}
```

### `prisma/seed.ts` (초안)
```ts
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'crypto';
const prisma = new PrismaClient();

async function main(){
  // 기본 설정값(분배율 2단계, 출금 정책, 테마)
  await prisma.setting.upsert({
    where: { key: 'app.config' },
    create: { key: 'app.config', valueJSON: {
      bonus: { mode: 'sync', levels: [{level:1, percent: 0},{level:2, percent: 0}], minUnit: 0.000001 },
      withdraw: { feeUSD: 0, minUSD: 0, dailyCapUSD: 5000 },
      security: { otpRequiredOnPayout: true },
      adminUi: { themeDefault: 'dark' }
    } },
    update: {}
  });

  // 관리자 계정 생성
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
  const passwordHash = process.env.SEED_ADMIN_PW_HASH || 'REPLACE_ME_HASH';
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash,
      nickname: 'Admin',
      role: 'ADMIN',
      refCode: randomBytes(4).toString('hex')
    }
  });
}

main().finally(()=> prisma.$disconnect());
```
prisma
// Datasource & generator
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ===== Core Models =====
model User {
  id            String   @id @default(cuid())
  email         String   @unique
  passwordHash  String
  nickname      String
  role          UserRole @default(USER)
  refCode       String   @unique
  referrerId    String?  @db.VarChar(191)
  referrer      User?    @relation("UserReferrer", fields: [referrerId], references: [id])
  referrals     User[]   @relation("UserReferrer")
  usdtAddress   String?
  otpEnabled    Boolean  @default(false)
  otpSecret     String?
  telegramChatId String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  windsorAccounts WindsorAccount[]
  profitEntries   ProfitEntry[]
  bonusPayouts    BonusPayout[] @relation("BonusToUser")
  walletLedgers   WalletLedger[]
  withdrawals     WithdrawalRequest[]
}

enum UserRole {
  USER
  MANAGER
  ADMIN
  OWNER
}

model WindsorAccount {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id])
  windsorEmail  String   // Windsor 브로커 가입 이메일(계정 식별자)
  investedAmount Decimal  @db.Decimal(18,6)
  currency      String   // "USD" 기본
  status        AccountStatus @default(PENDING)
  approvedAt    DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@unique([userId, windsorEmail])
  @@index([windsorEmail])
}

enum AccountStatus {
  PENDING
  APPROVED
  REJECTED
}

model ProfitEntry {
  id              String   @id @default(cuid())
  userId          String
  user            User     @relation(fields: [userId], references: [id])
  windsorAccountId String
  windsorAccount  WindsorAccount @relation(fields: [windsorAccountId], references: [id])
  amountUSD       Decimal  @db.Decimal(18,6)
  profitDate      DateTime
  note            String?
  source          ProfitSource @default(MANUAL)
  status          ProfitStatus @default(PROCESSED)
  createdAt       DateTime @default(now())

  bonusPayouts    BonusPayout[]

  @@index([userId, profitDate])
}

enum ProfitSource { MANUAL EXCEL }

enum ProfitStatus { PENDING PROCESSED FAILED }

// 2단계 분배 구조: level=1,2 고정
model BonusPayout {
  id             String   @id @default(cuid())
  profitEntryId  String
  profitEntry    ProfitEntry @relation(fields: [profitEntryId], references: [id])
  beneficiaryId  String
  beneficiary    User     @relation(name: "BonusToUser", fields: [beneficiaryId], references: [id])
  level          Int      // 1 or 2
  percent        Decimal  @db.Decimal(10,4)
  amountUSD      Decimal  @db.Decimal(18,6)
  status         PayoutStatus @default(PENDING)
  txId           String?
  createdAt      DateTime @default(now())

  @@index([beneficiaryId, level])
}

enum PayoutStatus { PENDING PAID FAILED }

model WalletLedger {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id])
  type          LedgerType
  direction     LedgerDirection
  amountUSD     Decimal  @db.Decimal(18,6)
  balanceAfter  Decimal  @db.Decimal(18,6)
  refId         String?
  memo          String?
  createdAt     DateTime @default(now())

  @@index([userId, createdAt])
}

enum LedgerType { BONUS ADJUSTMENT WITHDRAWAL }

enum LedgerDirection { CREDIT DEBIT }

model WithdrawalRequest {
  id         String   @id @default(cuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id])
  amountUSD  Decimal  @db.Decimal(18,6)
  network    String   @default("BEP20")
  address    String
  otpVerifiedAt DateTime?
  status     WithdrawalStatus @default(PENDING)
  txHash     String?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([status, createdAt])
}

enum WithdrawalStatus { PENDING PAYING PAID REJECTED }

model Announcement {
  id          String   @id @default(cuid())
  title       String
  body        String
  pinned      Boolean  @default(false)
  publishedAt DateTime?
  createdAt   DateTime @default(now())
}

model Ticket {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  subject   String
  content   String
  status    TicketStatus @default(OPEN)
  adminReply String?
  closedAt  DateTime?
  createdAt DateTime @default(now())
}

enum TicketStatus { OPEN ANSWERED CLOSED }

model Setting {
  key      String  @id
  valueJSON Json
  updatedAt DateTime @updatedAt
}

model AdminWallet {
  id          String   @id @default(cuid())
  label       String
  address     String   @unique
  type        WalletType
  balanceCache Decimal? @db.Decimal(38,18)
  canPayout   Boolean  @default(false)
}

enum WalletType { BNB USDT }

model AuditLog {
  id        String   @id @default(cuid())
  actorId   String?
  action    String
  entity    String
  entityId  String?
  diffJSON  Json?
  ip        String?
  ua        String?
  createdAt DateTime @default(now())
}
```

---

## 2) OpenAPI YAML v0 (`openapi.yaml`)
```yaml
openapi: 3.0.3
info:
  title: Windsor-Referral API
  version: 0.1.0
servers:
  - url: https://api.example.com

components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
  schemas:
    UserProfile:
      type: object
      properties:
        id: { type: string }
        email: { type: string }
        nickname: { type: string }
        role: { type: string, enum: [USER,MANAGER,ADMIN,OWNER] }
        usdtAddress: { type: string, nullable: true }
        otpEnabled: { type: boolean }
        telegramChatId: { type: string, nullable: true }
    WindsorAccount:
      type: object
      properties:
        id: { type: string }
        userId: { type: string }
        windsorEmail: { type: string }
        investedAmount: { type: string }
        currency: { type: string }
        status: { type: string, enum: [PENDING,APPROVED,REJECTED] }
        approvedAt: { type: string, format: date-time, nullable: true }
    ProfitEntry:
      type: object
      properties:
        id: { type: string }
        userId: { type: string }
        windsorAccountId: { type: string }
        amountUSD: { type: string }
        profitDate: { type: string, format: date }
        note: { type: string, nullable: true }
        source: { type: string, enum: [MANUAL,EXCEL] }
        status: { type: string, enum: [PENDING,PROCESSED,FAILED] }
    BonusPayout:
      type: object
      properties:
        id: { type: string }
        profitEntryId: { type: string }
        beneficiaryId: { type: string }
        level: { type: integer, enum: [1,2] }
        percent: { type: string }
        amountUSD: { type: string }
        status: { type: string, enum: [PENDING,PAID,FAILED] }
        txId: { type: string, nullable: true }
    WithdrawalRequest:
      type: object
      properties:
        id: { type: string }
        amountUSD: { type: string }
        network: { type: string, example: BEP20 }
        address: { type: string }
        status: { type: string, enum: [PENDING,PAYING,PAID,REJECTED] }
        txHash: { type: string, nullable: true }
    Settings:
      type: object
      properties:
        bonus:
          type: object
          properties:
            mode: { type: string, enum: [sync,async] }
            levels:
              type: array
              items:
                type: object
                properties: { level: {type: integer}, percent: {type: number} }
            minUnit: { type: number }
        withdraw:
          type: object
          properties:
            feeUSD: { type: number }
            minUSD: { type: number }
            dailyCapUSD: { type: number }
        security:
          type: object
          properties:
            otpRequiredOnPayout: { type: boolean }
        adminUi:
          type: object
          properties: { themeDefault: { type: string, enum: [dark,light] } }
    LoginResponse:
      type: object
      properties: { accessToken: { type: string } }
    Pagination:
      type: object
      properties: { page: {type: integer}, size: {type: integer}, total: {type: integer} }
security:
  - bearerAuth: []

paths:
  /auth/register:
    post:
      summary: Register user (Turnstile)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, password, nickname, turnstileToken]
              properties:
                email: { type: string, format: email }
                password: { type: string, minLength: 8 }
                nickname: { type: string }
                usdtAddress: { type: string }
                refCode: { type: string }
                turnstileToken: { type: string }
      responses:
        '204': { description: Registered. Verify email required }

  /auth/verify-email:
    post:
      summary: Verify email code
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, code]
              properties:
                email: { type: string }
                code: { type: string }
      responses:
        '200': { description: Verified }

  /auth/login:
    post:
      summary: Login (Turnstile)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, password, turnstileToken]
              properties:
                email: { type: string }
                password: { type: string }
                turnstileToken: { type: string }
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema: { $ref: '#/components/schemas/LoginResponse' }

  /auth/otp/setup:
    post:
      security: [{ bearerAuth: [] }]
      summary: Create TOTP secret and QR URI
      responses: { '200': { description: OK } }
  /auth/otp/verify:
    post:
      security: [{ bearerAuth: [] }]
      summary: Verify TOTP code
      requestBody:
        required: true
        content: { application/json: { schema: { type: object, properties: { code: { type: string } }, required: [code] } } }
      responses: { '204': { description: Verified } }

  /me:
    get:
      security: [{ bearerAuth: [] }]
      summary: Get my profile
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema: { $ref: '#/components/schemas/UserProfile' }
    patch:
      security: [{ bearerAuth: [] }]
      summary: Update my profile (usdtAddress, telegramChatId)
      requestBody:
        required: false
        content:
          application/json:
            schema:
              type: object
              properties:
                nickname: { type: string }
                usdtAddress: { type: string }
                telegramChatId: { type: string }
      responses: { '200': { description: Updated } }

  /referrals/tree:
    get:
      security: [{ bearerAuth: [] }]
      summary: Get 2-level referral tree
      responses: { '200': { description: OK } }

  /windsor-accounts:
    post:
      security: [{ bearerAuth: [] }]
      summary: Register Windsor account (windsorEmail) & investment
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [windsorEmail, investedAmount]
              properties:
                windsorEmail: { type: string, format: email }
                investedAmount: { type: number }
                currency: { type: string, example: USD }
                note: { type: string }
      responses:
        '201':
          description: Created
          content:
            application/json:
              schema: { $ref: '#/components/schemas/WindsorAccount' }
    get:
      security: [{ bearerAuth: [] }]
      summary: List Windsor accounts (filter by status)
      parameters:
        - in: query
          name: status
          schema: { type: string, enum: [PENDING,APPROVED,REJECTED] }
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                type: array
                items: { $ref: '#/components/schemas/WindsorAccount' }
  /windsor-accounts/{id}:
    patch:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Approve/Reject
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [status]
              properties:
                status: { type: string, enum: [APPROVED,REJECTED] }
      responses: { '200': { description: Updated } }

  /profits:
    post:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Create profit entry (manual)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, windsorEmail, amountUSD, profitDate]
              properties:
                email: { type: string, format: email }
                windsorEmail: { type: string, format: email }
                amountUSD: { type: number }
                profitDate: { type: string, format: date }
                note: { type: string }
      responses:
        '201':
          description: Created
          content:
            application/json:
              schema: { $ref: '#/components/schemas/ProfitEntry' }
  /profits/import:
    post:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Import profits by Excel
      responses: { '202': { description: Accepted for async processing } }
  /bonus-payouts:
    get:
      security: [{ bearerAuth: [] }]
      summary: List bonus payouts (beneficiary)
      parameters:
        - in: query
          name: level
          schema: { type: integer, enum: [1,2] }
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                type: array
                items: { $ref: '#/components/schemas/BonusPayout' }

  /withdrawals:
    post:
      security: [{ bearerAuth: [] }]
      summary: Create withdrawal request (OTP required)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [amountUSD, address]
              properties:
                amountUSD: { type: number }
                address: { type: string }
      responses: { '201': { description: Created } }
    get:
      security: [{ bearerAuth: [] }]
      summary: List my withdrawals
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                type: array
                items: { $ref: '#/components/schemas/WithdrawalRequest' }
  /withdrawals/{id}/pay:
    post:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Payout via mblockapi (idempotent)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [fromWalletId]
              properties:
                fromWalletId: { type: string }
      responses: { '200': { description: Paid } }

  /admin-wallets:
    get:
      security: [{ bearerAuth: [] }]
      summary: (Admin) List payout wallets & balance
      responses: { '200': { description: OK } }

  /announcements:
    get:
      summary: List announcements
      responses: { '200': { description: OK } }
    post:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Create announcement
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [title, body]
              properties:
                title: { type: string }
                body: { type: string }
      responses: { '201': { description: Created } }

  /tickets:
    get:
      security: [{ bearerAuth: [] }]
      summary: List my tickets (Admin: all)
      responses: { '200': { description: OK } }
    post:
      security: [{ bearerAuth: [] }]
      summary: Create ticket
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [subject, content]
              properties:
                subject: { type: string }
                content: { type: string }
      responses: { '201': { description: Created } }

  /settings:
    get:
      security: [{ bearerAuth: [] }]
      summary: Get system settings
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Settings' }
    put:
      security: [{ bearerAuth: [] }]
      summary: Update settings (bonus levels, fees, min withdrawal, mode)
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/Settings' }
      responses: { '200': { description: Updated } }
```
yaml
openapi: 3.0.3
info:
  title: Windsor-Referral API
  version: 0.1.0
servers:
  - url: https://api.example.com

components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
  schemas:
    LoginResponse:
      type: object
      properties: { accessToken: { type: string } }
    Pagination:
      type: object
      properties: { page: {type: integer}, size: {type: integer}, total: {type: integer} }
security:
  - bearerAuth: []

paths:
  /auth/register:
    post:
      summary: Register user (Turnstile)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, password, nickname]
              properties:
                email: { type: string, format: email }
                password: { type: string, minLength: 8 }
                nickname: { type: string }
                usdtAddress: { type: string }
                refCode: { type: string }
                turnstileToken: { type: string }
      responses:
        '204': { description: Registered. Verify email required }

  /auth/verify-email:
    post:
      summary: Verify email code
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, code]
              properties:
                email: { type: string }
                code: { type: string }
      responses:
        '200': { description: Verified }

  /auth/login:
    post:
      summary: Login (Turnstile)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, password, turnstileToken]
              properties:
                email: { type: string }
                password: { type: string }
                turnstileToken: { type: string }
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema: { $ref: '#/components/schemas/LoginResponse' }

  /auth/otp/setup:
    post:
      security: [{ bearerAuth: [] }]
      summary: Create TOTP secret and QR URI
      responses: { '200': { description: OK } }
  /auth/otp/verify:
    post:
      security: [{ bearerAuth: [] }]
      summary: Verify TOTP code
      requestBody:
        required: true
        content: { application/json: { schema: { type: object, properties: { code: { type: string } }, required: [code] } } }
      responses: { '204': { description: Verified } }

  /me:
    get:
      security: [{ bearerAuth: [] }]
      summary: Get my profile
      responses: { '200': { description: OK } }
    patch:
      security: [{ bearerAuth: [] }]
      summary: Update my profile (usdtAddress, telegramChatId)
      responses: { '200': { description: Updated } }

  /referrals/tree:
    get:
      security: [{ bearerAuth: [] }]
      summary: Get 2-level referral tree
      responses: { '200': { description: OK } }

  /windsor-accounts:
    post:
      security: [{ bearerAuth: [] }]
      summary: Register Windsor account (windsorEmail) & investment
      responses: { '201': { description: Created } }
    get:
      security: [{ bearerAuth: [] }]
      summary: List Windsor accounts (filter by status)
      responses: { '200': { description: OK } }
  /windsor-accounts/{id}:
    patch:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Approve/Reject
      responses: { '200': { description: Updated } }

  /profits:
    post:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Create profit entry (manual)
      responses: { '201': { description: Created } }
  /profits/import:
    post:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Import profits by Excel
      responses: { '202': { description: Accepted for async processing } }
  /bonus-payouts:
    get:
      security: [{ bearerAuth: [] }]
      summary: List bonus payouts (beneficiary)
      responses: { '200': { description: OK } }

  /withdrawals:
    post:
      security: [{ bearerAuth: [] }]
      summary: Create withdrawal request (OTP required)
      responses: { '201': { description: Created } }
    get:
      security: [{ bearerAuth: [] }]
      summary: List my withdrawals
      responses: { '200': { description: OK } }
  /withdrawals/{id}/pay:
    post:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Payout via mblockapi (idempotent)
      responses: { '200': { description: Paid } }

  /admin-wallets:
    get:
      security: [{ bearerAuth: [] }]
      summary: (Admin) List payout wallets & balance
      responses: { '200': { description: OK } }

  /announcements:
    get:
      summary: List announcements
      responses: { '200': { description: OK } }
    post:
      security: [{ bearerAuth: [] }]
      summary: (Admin) Create announcement
      responses: { '201': { description: Created } }

  /tickets:
    get:
      security: [{ bearerAuth: [] }]
      summary: List my tickets (Admin: all)
      responses: { '200': { description: OK } }
    post:
      security: [{ bearerAuth: [] }]
      summary: Create ticket
      responses: { '201': { description: Created } }

  /settings:
    get:
      security: [{ bearerAuth: [] }]
      summary: Get system settings
      responses: { '200': { description: OK } }
    put:
      security: [{ bearerAuth: [] }]
      summary: Update settings (bonus levels, fees, min withdrawal, mode)
      responses: { '200': { description: Updated } }
```

---

## 3) `mblockapi.md` (연동 문서 초안)
```md
# mblockapi 연동 문서 (초안)

## 인증
- Header: `X-API-Key: <api_key>`
- Base URL: `<MBLOCK_BASE_URL>`
- 멱등성: 출금/송금 요청 시 `Idempotency-Key: <withdrawalId>` 헤더 사용 권장
- 타임아웃/재시도: 30s 타임아웃, 429/5xx 지수 백오프

## 엔드포인트
### 1) 지갑 생성
POST /wallets
Body: { "label": "payout-wallet" }
Res: { "walletId": "...", "address": "0x..." }

### 2) 잔액 조회
GET /wallets/{walletId}/balance?asset=BNB|USDT
Res: { "asset": "USDT", "balance": "123.456789" }

### 3) 가스 추정(USDT 송금)
POST /tx/estimate
Body: { "fromWalletId": "...", "to": "0x...", "asset": "USDT", "amount": "100" }
Res: { "estimatedGasBNB": "0.001234" }

### 4) USDT 송금 (멱등)
POST /tx/send
Headers: Idempotency-Key: <withdrawalId>
Body: { "fromWalletId": "...", "to": "0x...", "asset": "USDT", "amount": "100" }
Res: { "txHash": "0x..." }

## 에러 포맷(예시)
{
  "error": {
    "code": "INSUFFICIENT_FUNDS", // RATE_LIMIT, INVALID_ADDRESS, NETWORK_ERROR ...
    "message": "...",
    "retryAfter": 10
  }
}

## 보안/운영 권고
- 출금 전 OTP 검증 필수, 관리자 액션 감사로그
- 일일 지급 캡, 화이트리스트 주소(선택), 다중 승인(옵션)
- 실패 트랜잭션 자동 재시도 + 수동 재처리 버튼
```

---

## 4) 엑셀 템플릿 사양 (`profits_import.xlsx`)
- 컬럼(헤더 고정): `email`, `windsor_email`, `profit_amount_usd`, `profit_date(YYYY-MM-DD)`, `memo`
- 제약: 이메일·윈저 이메일 모두 유효/존재, 음수 금지, 날짜 형식, 중복 라인 차단 옵션
- 처리: 유효 라인만 큐 적재 → 분배(동기/비동기 설정) → 결과 리포트(xlsx)

---

## 5) 관리자 다크/라이트 토글 UI 와이어프레임 (개요)
```txt
┌──────────────────────── Admin Topbar ────────────────────────┐
│ Windsor Admin                                  [☀/🌙 Toggle] │
└───┬───────────────────────────────────────────────────────┬──┘
    │ Sidebar (dark bg)                                     │
    │  • Dashboard                                          │
    │  • Users                                              │
    │  • Tree                                               │
    │  • Profits & Bonus                                    │
    │  • Withdrawals                                        │
    │  • Announcements                                      │
    │  • Tickets                                            │
    │  • Settings (Theme: Dark/Light, Bonus %, Fees, Min)   │
    └────────────────── Content (cards, tables) ─────────────┘
```

### 토글 동작 요건
- HTML `data-theme="dark|light"` 토글 → Tailwind preset 두 테마 지원
- 로컬스토리지 `adminTheme` 저장, 시스템 모드 감지(`prefers-color-scheme`) 기본값
- Settings 페이지에서 **기본 테마 값**을 전역 설정으로 저장 → 관리자 최초 진입 시 우선 적용

### 예시(의사 코드)
```ts
// packages/ui/theme.ts
export const applyTheme = (theme: 'dark'|'light') => {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('adminTheme', theme);
};

// apps/web/admin/layout.tsx (토글)
import { useEffect, useState } from 'react';

function ThemeToggle(){
  const [t,setT] = useState<'dark'|'light'>(()=> (localStorage.getItem('adminTheme') as 'dark'|'light') || 'dark');
  useEffect(()=> applyTheme(t), [t]);
  return <button onClick={()=> setT(t==='dark'?'light':'dark')}>{t==='dark'?'🌙':'☀'}</button>;
}

// Tailwind 예시 (globals.css)
// [data-theme="dark"] { /* 다크 변수들 */ }
// [data-theme="light"] { /* 라이트 변수들 */ }
```

---

## 6) (신규) React 미니 데모 코드
```tsx
// apps/web/app/admin/page.tsx
import React from 'react';

export default function AdminHome(){
  return (
    <main className="p-6 grid gap-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Windsor Admin</h1>
        {/* ThemeToggle 컴포넌트는 위 의사코드 참고 */}
      </header>
      <section className="grid md:grid-cols-3 gap-4">
        <div className="rounded-2xl p-4 shadow">보너스 합계</div>
        <div className="rounded-2xl p-4 shadow">출금 대기</div>
        <div className="rounded-2xl p-4 shadow">조직 카운트</div>
      </section>
      <section className="rounded-2xl p-4 shadow">
        <h2 className="text-xl mb-2">최근 활동</h2>
        <div className="text-sm opacity-80">로그/분배/출금 이벤트 로그 테이블</div>
      </section>
    </main>
  );
}
```

