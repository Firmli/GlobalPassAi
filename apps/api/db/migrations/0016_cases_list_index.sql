-- The case list is ordered by last change. Without this index every list request of staff sorted all cases of the portal.
ALTER TABLE cases ADD KEY ix_cases_tenant_updated (tenant_id, updated_at);
