-- 공식 효율등급 (한국에너지공단, 공공데이터포털 15045272)
create table kea_grade (
    id            bigserial primary key,
    company       text not null,
    maker         text,
    model_raw     text not null,
    model_key     text not null,
    size_raw      text not null,
    size          text,
    width         int,
    aspect        int,
    rim           int,
    load_index    text,
    speed_symbol  text,
    rr_grade      int,
    wet_grade     int,
    changed_on    date
);
create index kea_grade_size_model on kea_grade (size, model_key);

-- GenRank 항목과 합친 고유 모델
create table genrank_entity (
    id               uuid primary key,
    slug             text not null,
    name             text not null,
    category_key     text not null,
    first_seen_week  date
);

create table tire_model (
    id       bigserial primary key,
    slug     text not null unique,
    name_ko  text not null,
    maker    text,
    season   text not null,
    note     text
);

create table tire_model_alias (
    id             bigserial primary key,
    tire_model_id  bigint not null references tire_model (id),
    source         text not null check (source in ('genrank', 'kea')),
    source_key     text not null,
    verified_at    date,
    unique (source, source_key)
);

create table ranking_snapshot (
    week_start    date not null,
    category_key  text not null,
    region_slug   text not null default '',
    entity_id     uuid not null,
    rank          int not null,
    score         numeric,
    primary key (week_start, category_key, region_slug, entity_id)
);
create index ranking_snapshot_rank on ranking_snapshot (week_start, category_key, rank);

-- 질문과 AI 답변 원문
create table question (
    slug          text primary key,
    text          text not null,
    category_key  text not null,
    active        boolean not null default true
);

create table answer (
    id             bigserial primary key,
    question_slug  text not null references question (slug),
    week_start     date not null,
    model_id       text not null,
    response_text  text,
    fetched_at     timestamptz not null default now(),
    unique (question_slug, week_start, model_id)
);

create table answer_entity (
    answer_id  bigint not null references answer (id) on delete cascade,
    entity_id  uuid not null,
    rank       int,
    primary key (answer_id, entity_id)
);

create table answer_citation (
    id         bigserial primary key,
    answer_id  bigint not null references answer (id) on delete cascade,
    url        text not null,
    domain     text,
    title      text
);

create table answer_topic (
    answer_id  bigint not null references answer (id) on delete cascade,
    topic      text not null,
    mentioned  boolean not null,
    quote      text,
    primary key (answer_id, topic)
);

create table answer_wet_claim (
    id         bigserial primary key,
    answer_id  bigint not null references answer (id) on delete cascade,
    entity_id  uuid not null,
    quote      text not null
);

create table region (
    slug                 text primary key,
    name_ko              text not null,
    level                text not null,
    parent_slug          text,
    tire_shop_published  boolean not null default false
);

create table sync_run (
    id           bigserial primary key,
    started_at   timestamptz not null default now(),
    finished_at  timestamptz,
    week_start   date,
    calls_used   int not null default 0,
    status       text not null,
    message      text
);
