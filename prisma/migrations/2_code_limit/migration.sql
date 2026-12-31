-- How many emails an address was sent, so nobody can flood it or keep guessing codes.
-- CreateTable
CREATE TABLE "accounts"."code_limit" (
    "email" TEXT NOT NULL,
    "sent" INTEGER NOT NULL,
    "first_sent_at" TIMESTAMPTZ(6) NOT NULL,
    "sent_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "code_limit_pkey" PRIMARY KEY ("email")
);

alter table accounts.code_limit enable row level security;
revoke all on accounts.code_limit from public, anon, authenticated;
