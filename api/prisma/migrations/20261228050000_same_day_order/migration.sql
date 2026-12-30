-- 같은 날짜 안의 순서 (화면에서 끌어서 바꾼 것). 없으면(NULL) 그 날짜 맨 아래
ALTER TABLE "transactions" ADD COLUMN "sort_order" INTEGER;
ALTER TABLE "installments" ADD COLUMN "sort_order" INTEGER;
ALTER TABLE "fixed_expenses" ADD COLUMN "sort_order" INTEGER;
