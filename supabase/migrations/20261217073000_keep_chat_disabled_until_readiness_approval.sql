update spark_ai.workspace_platform_controls
   set chat_enabled_override = false,
       updated_at = now()
 where workspace_key = 'spark-ai';
