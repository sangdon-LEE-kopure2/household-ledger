-- 선결제 추가, 비고(note) 삭제
-- 일시불 비고가 "선결제"·"현금"이던 줄은 선결제로 옮긴다 (예전 시트에서 합계에서 빼던 값). 그 밖의 비고는 버린다.

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN "prepaid" BOOLEAN NOT NULL DEFAULT false;
UPDATE "transactions" SET "prepaid" = true WHERE btrim("note") IN ('선결제', '현금');
ALTER TABLE "transactions" DROP COLUMN "note";

-- AlterTable
ALTER TABLE "installments" DROP COLUMN "note",
ADD COLUMN "prepaid_periods" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "fixed_expenses" DROP COLUMN "note",
ADD COLUMN "prepaid_periods" TEXT[] DEFAULT ARRAY[]::TEXT[];
