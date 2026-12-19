update spark_ai.workspace_model_policy
   set allowed_model_ids = ARRAY['nvidia/nemotron-3.5-lightning-free']::text[],
       updated_at = now()
 where workspace_key = 'spark-ai';
