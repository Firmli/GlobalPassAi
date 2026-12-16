-- The document reader's provider and keys, changed by the super admin in the app instead of in .env. Keys are stored encrypted.
CREATE TABLE reader_settings (
  id CHAR(36) NOT NULL PRIMARY KEY,
  provider VARCHAR(16) NOT NULL,
  openai_key_enc TEXT NULL,
  anthropic_key_enc TEXT NULL,
  model VARCHAR(64) NULL,
  token_budget INT UNSIGNED NULL,
  updated_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per attempt to read a document, so the super admin can see what has been used.
CREATE TABLE reader_usage (
  id CHAR(36) NOT NULL PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  doc_key VARCHAR(64) NOT NULL,
  provider VARCHAR(16) NOT NULL,
  model VARCHAR(64) NOT NULL,
  ok TINYINT(1) NOT NULL,
  error_kind VARCHAR(24) NULL,
  input_tokens INT UNSIGNED NULL,
  output_tokens INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  KEY ix_reader_usage_tenant (tenant_id, created_at),
  CONSTRAINT fk_reader_usage_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
