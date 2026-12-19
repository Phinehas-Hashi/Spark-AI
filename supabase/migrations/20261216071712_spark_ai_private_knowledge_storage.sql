insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'spark-ai-knowledge',
  'spark-ai-knowledge',
  false,
  20971520,
  array[
    'application/pdf',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
