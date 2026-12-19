update spark_ai.workspace_model_policy
set allowed_model_ids = array[
  'nvidia/nemotron-3.5-lightning-free',
  'recursive/flint-v1.1',
  'reflection/beam-contributor',
  'groq/openai/gpt-oss-120b',
  'subquadratic/subq-savant-1.4'
]::text[],
    pricing_policy = 'free_only',
    paid_models_allowed = false,
    paid_fallbacks_allowed = false,
    external_execution_enabled = false,
    updated_at = now()
where workspace_key = 'spark-ai';
