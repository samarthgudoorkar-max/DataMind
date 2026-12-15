-- Supabase Row Level Security (RLS) policies for DataMind.
-- Apply in Supabase SQL Editor after running Alembic migrations.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE dataset_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE analysis_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_charts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ml_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Users: users can read and update only their own profile row
CREATE POLICY users_select_own ON users
    FOR SELECT USING (auth.uid() = id);
CREATE POLICY users_update_own ON users
    FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Datasets: strict owner isolation
CREATE POLICY datasets_owner_all ON datasets
    FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Dataset versions: inherit access through parent dataset ownership
CREATE POLICY dataset_versions_owner_all ON dataset_versions
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM datasets d
            WHERE d.id = dataset_versions.dataset_id
              AND d.owner_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM datasets d
            WHERE d.id = dataset_versions.dataset_id
              AND d.owner_id = auth.uid()
        )
    );

-- Analysis jobs
CREATE POLICY analysis_jobs_owner_all ON analysis_jobs
    FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Chat sessions
CREATE POLICY chat_sessions_owner_all ON chat_sessions
    FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Chat messages: inherit access through parent session ownership
CREATE POLICY chat_messages_owner_all ON chat_messages
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM chat_sessions s
            WHERE s.id = chat_messages.session_id
              AND s.owner_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM chat_sessions s
            WHERE s.id = chat_messages.session_id
              AND s.owner_id = auth.uid()
        )
    );

-- Saved charts
CREATE POLICY saved_charts_owner_all ON saved_charts
    FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- ML models
CREATE POLICY ml_models_owner_all ON ml_models
    FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Reports
CREATE POLICY reports_owner_all ON reports
    FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Audit logs: users can read their own audit events; backend service role inserts
CREATE POLICY audit_logs_select_own ON audit_logs
    FOR SELECT USING (auth.uid() = owner_id);
