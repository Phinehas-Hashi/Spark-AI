update spark_ai.workspace_platform_controls
set daily_request_limit = 200,
    monthly_request_limit = 3000,
    monthly_input_token_limit = 1000000,
    monthly_output_token_limit = 250000,
    updated_at = now()
where workspace_key = 'spark-ai';
