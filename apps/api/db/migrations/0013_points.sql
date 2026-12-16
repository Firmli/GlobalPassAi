-- Saved points scores (one per student and points system) and invitation rounds shown on the points statistics page.
CREATE TABLE points_scores (
  id CHAR(36) NOT NULL PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  client_id CHAR(36) NOT NULL,
  `system` CHAR(2) NOT NULL,
  score INT NOT NULL,
  answers JSON NOT NULL,
  saved_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY ux_points_client_system (tenant_id, client_id, `system`),
  CONSTRAINT fk_points_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_points_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE points_rounds (
  id CHAR(36) NOT NULL PRIMARY KEY,
  `system` CHAR(2) NOT NULL,
  visa VARCHAR(16) NULL,
  round_date DATE NOT NULL,
  min_score INT NOT NULL,
  max_score INT NULL,
  invited INT UNSIGNED NULL,
  note VARCHAR(200) NULL,
  is_demo TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  KEY ix_rounds_system (`system`, round_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
