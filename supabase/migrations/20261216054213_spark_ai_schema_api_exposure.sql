alter role authenticator set pgrst.db_schemas = 'public,storage,graphql_public,spark_ai';
notify pgrst, 'reload config';
