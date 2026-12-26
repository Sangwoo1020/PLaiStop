-- 지역 질문과 답변 상태, AI 서비스 이름
alter table question add column region_slug text;
alter table answer add column status text;
alter table answer add column measured_at timestamptz;

create table ai_model (
    model_id  text primary key,
    name      text not null,
    provider  text,
    weight    numeric
);

create index answer_entity_entity on answer_entity (entity_id);
create index answer_wet_claim_entity on answer_wet_claim (entity_id);
