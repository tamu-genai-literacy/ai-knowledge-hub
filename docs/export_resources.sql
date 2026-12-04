-- AI Knowledge Hub: read-only export of the published resources.
-- Run in Supabase > SQL Editor, then use "Download CSV" on the result and save it as
--   AI knowledge hub/supabase_export.csv
-- It selects no user data (no uploader, accounts, ratings or comments).

select
  d.id,
  d.title,
  d.file_url,
  d.content_type,
  d.tags,
  d.summary,
  d.publication_date,
  d.created_at,
  s.ai_summary_short,
  s.ai_summary_text,
  s.model_name      as ai_model,
  p.skill_level     as difficulty,
  p.model_name      as precheck_model
from documents d
left join lateral (
  select ai_summary_short, ai_summary_text, model_name
  from document_ai_summaries x
  where x.document_id = d.id
  order by x.prompt_version desc
  limit 1
) s on true
left join lateral (
  select skill_level, model_name
  from document_ai_precheck y
  where y.document_id = d.id
  order by y.prompt_version desc
  limit 1
) p on true
where d.status = 'verified'
  and d.visibility = true
order by d.created_at;
