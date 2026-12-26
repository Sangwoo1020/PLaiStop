-- 대조표의 분류(매칭, 브랜드·시리즈, 겨울용, 판매점, 미매칭)를 GenRank 항목에 남긴다.
alter table genrank_entity add column kind text;
