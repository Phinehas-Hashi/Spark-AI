create policy knowledge_documents_deny_client_access
on spark_ai.knowledge_documents
for all to anon, authenticated
using (false)
with check (false);

create policy knowledge_chunks_deny_client_access
on spark_ai.knowledge_chunks
for all to anon, authenticated
using (false)
with check (false);
