-- PFM baseline schema (SRS section 7). Money: DECIMAL(12,2). Business dates: DATE. Audit: TIMESTAMP.
-- Composite (id, user_id) keys let child tables enforce "same owner" at the database level (BR-06).

CREATE TABLE users (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100)  NOT NULL,
    email         VARCHAR(190)  NOT NULL,
    password_hash VARCHAR(100)  NOT NULL,
    currency      VARCHAR(3)    NOT NULL DEFAULT 'INR',
    date_format   VARCHAR(12)   NOT NULL DEFAULT 'dd/MM/yyyy',
    created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE TABLE user_sessions (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    token_hash  VARCHAR(64) NOT NULL,
    expires_at  TIMESTAMP    NOT NULL,
    revoked_at  TIMESTAMP    NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_sessions_token UNIQUE (token_hash),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_sessions_user ON user_sessions (user_id);

CREATE TABLE categories (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    name       VARCHAR(60)  NOT NULL,
    type       VARCHAR(10)  NOT NULL,
    active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_categories_type CHECK (type IN ('INCOME', 'EXPENSE')),
    CONSTRAINT uq_categories_id_user UNIQUE (id, user_id),
    CONSTRAINT uq_categories_user_type_name UNIQUE (user_id, type, name),
    CONSTRAINT fk_categories_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE payment_methods (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    name       VARCHAR(60)  NOT NULL,
    active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_payment_methods_id_user UNIQUE (id, user_id),
    CONSTRAINT uq_payment_methods_user_name UNIQUE (user_id, name),
    CONSTRAINT fk_payment_methods_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE recurring_transactions (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id           BIGINT        NOT NULL,
    type              VARCHAR(10)   NOT NULL,
    amount            DECIMAL(12,2) NOT NULL,
    category_id       BIGINT        NOT NULL,
    payment_method_id BIGINT        NOT NULL,
    description       VARCHAR(255)  NULL,
    frequency         VARCHAR(10)   NOT NULL,
    start_date        DATE          NOT NULL,
    end_date          DATE          NULL,
    next_run_date     DATE          NULL,
    active            BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_recurring_type CHECK (type IN ('INCOME', 'EXPENSE')),
    CONSTRAINT chk_recurring_freq CHECK (frequency IN ('DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY')),
    CONSTRAINT chk_recurring_amount CHECK (amount > 0),
    CONSTRAINT uq_recurring_id_user UNIQUE (id, user_id),
    CONSTRAINT fk_recurring_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_recurring_category FOREIGN KEY (category_id, user_id) REFERENCES categories (id, user_id),
    CONSTRAINT fk_recurring_payment FOREIGN KEY (payment_method_id, user_id) REFERENCES payment_methods (id, user_id)
);
CREATE INDEX idx_recurring_due ON recurring_transactions (active, next_run_date);

CREATE TABLE transactions (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id           BIGINT        NOT NULL,
    type              VARCHAR(10)   NOT NULL,
    amount            DECIMAL(12,2) NOT NULL,
    category_id       BIGINT        NOT NULL,
    payment_method_id BIGINT        NOT NULL,
    txn_date          DATE          NOT NULL,
    description       VARCHAR(255)  NULL,
    notes             VARCHAR(1000) NULL,
    recurring_id      BIGINT        NULL,
    created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_transactions_type CHECK (type IN ('INCOME', 'EXPENSE')),
    CONSTRAINT chk_transactions_amount CHECK (amount > 0),
    CONSTRAINT fk_transactions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_transactions_category FOREIGN KEY (category_id, user_id) REFERENCES categories (id, user_id),
    CONSTRAINT fk_transactions_payment FOREIGN KEY (payment_method_id, user_id) REFERENCES payment_methods (id, user_id),
    CONSTRAINT fk_transactions_recurring FOREIGN KEY (recurring_id) REFERENCES recurring_transactions (id) ON DELETE SET NULL
);
CREATE INDEX idx_transactions_user_date ON transactions (user_id, txn_date, id);
CREATE INDEX idx_transactions_user_type_date ON transactions (user_id, type, txn_date);
CREATE INDEX idx_transactions_user_category ON transactions (user_id, category_id);

CREATE TABLE recurring_execution_log (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    recurring_id    BIGINT       NOT NULL,
    user_id         BIGINT       NOT NULL,
    occurrence_date DATE         NOT NULL,
    transaction_id  BIGINT       NULL,
    status          VARCHAR(10)  NOT NULL,
    message         VARCHAR(255) NULL,
    executed_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_exec_status CHECK (status IN ('CREATED', 'SKIPPED')),
    -- BR-10: one execution per scheduled occurrence, enforced by the database
    CONSTRAINT uq_exec_occurrence UNIQUE (recurring_id, occurrence_date),
    CONSTRAINT fk_exec_recurring FOREIGN KEY (recurring_id) REFERENCES recurring_transactions (id) ON DELETE CASCADE,
    CONSTRAINT fk_exec_transaction FOREIGN KEY (transaction_id) REFERENCES transactions (id) ON DELETE SET NULL
);

CREATE TABLE monthly_budgets (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT        NOT NULL,
    budget_year  INT         NOT NULL,
    budget_month INT         NOT NULL,
    amount     DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_mb_month CHECK (budget_month BETWEEN 1 AND 12),
    CONSTRAINT chk_mb_amount CHECK (amount > 0),
    CONSTRAINT uq_monthly_budget UNIQUE (user_id, budget_year, budget_month),
    CONSTRAINT fk_mb_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE category_budgets (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT        NOT NULL,
    category_id BIGINT        NOT NULL,
    budget_year  INT          NOT NULL,
    budget_month INT          NOT NULL,
    amount      DECIMAL(12,2) NOT NULL,
    created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_cb_month CHECK (budget_month BETWEEN 1 AND 12),
    CONSTRAINT chk_cb_amount CHECK (amount > 0),
    CONSTRAINT uq_category_budget UNIQUE (user_id, category_id, budget_year, budget_month),
    CONSTRAINT fk_cb_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_cb_category FOREIGN KEY (category_id, user_id) REFERENCES categories (id, user_id)
);

CREATE TABLE savings_goals (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT        NOT NULL,
    name          VARCHAR(100)  NOT NULL,
    target_amount DECIMAL(12,2) NOT NULL,
    target_date   DATE          NOT NULL,
    status        VARCHAR(10)   NOT NULL DEFAULT 'ACTIVE',
    created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_goal_status CHECK (status IN ('ACTIVE', 'PAUSED', 'CANCELLED', 'COMPLETED')),
    CONSTRAINT chk_goal_amount CHECK (target_amount > 0),
    CONSTRAINT uq_goals_id_user UNIQUE (id, user_id),
    CONSTRAINT fk_goals_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_goals_user ON savings_goals (user_id, status);

CREATE TABLE savings_goal_contributions (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id           BIGINT        NOT NULL,
    goal_id           BIGINT        NOT NULL,
    amount            DECIMAL(12,2) NOT NULL,
    contribution_date DATE          NOT NULL,
    notes             VARCHAR(255)  NULL,
    created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_contrib_amount CHECK (amount > 0),
    CONSTRAINT fk_contrib_goal FOREIGN KEY (goal_id, user_id) REFERENCES savings_goals (id, user_id) ON DELETE CASCADE
);
CREATE INDEX idx_contrib_goal ON savings_goal_contributions (goal_id, contribution_date);
