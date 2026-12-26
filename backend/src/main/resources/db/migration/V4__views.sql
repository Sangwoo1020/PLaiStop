-- 고유 모델의 최신 주 AI 추천 순위(여러 표기 가운데 가장 높은 순위와 그 GenRank 항목)
create view model_rank as
select distinct on (a.tire_model_id)
       a.tire_model_id, rs.rank, rs.week_start, e.slug as genrank_slug, e.name as genrank_name
from tire_model_alias a
join genrank_entity e on e.id::text = a.source_key
join ranking_snapshot rs on rs.entity_id = e.id
where a.source = 'genrank'
  and rs.category_key = 'products-vehicles-tires' and rs.region_slug = ''
  and rs.week_start = (select max(week_start) from ranking_snapshot
                       where category_key = 'products-vehicles-tires' and region_slug = '')
order by a.tire_model_id, rs.rank;

-- 고유 모델의 공식 젖은 노면 등급별 규격 수
create view model_wet_counts as
select a.tire_model_id,
       count(*) filter (where g.wet_grade = 1) as g1,
       count(*) filter (where g.wet_grade = 2) as g2,
       count(*) filter (where g.wet_grade = 3) as g3,
       count(*) filter (where g.wet_grade = 4) as g4,
       count(*) as total
from tire_model_alias a
join kea_grade g on g.model_key = a.source_key
where a.source = 'kea'
group by a.tire_model_id;

-- AI가 빗길을 말하며 함께 부른 타이어(문장 인용)와, 대조표에 있으면 그 고유 모델
create view wet_claim as
select c.id, c.quote, c.entity_id, e.name as entity_name, e.slug as entity_slug,
       a.question_slug, q.text as question_text, a.week_start, a.model_id, m.name as model_name,
       al.tire_model_id
from answer_wet_claim c
join answer a on a.id = c.answer_id
join question q on q.slug = a.question_slug
join genrank_entity e on e.id = c.entity_id
left join ai_model m on m.model_id = a.model_id
left join tire_model_alias al on al.source = 'genrank' and al.source_key = c.entity_id::text;
