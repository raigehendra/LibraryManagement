-- ============================================================
--  ONLINE LIBRARY MANAGEMENT SYSTEM — DATABASE SCHEMA
--  Normalized to 3NF | MySQL
-- ============================================================

CREATE DATABASE IF NOT EXISTS library_db;
USE library_db;

-- ─────────────────────────────────────────
-- TABLE 1: categories
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
    category_id   INT           AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100)  NOT NULL UNIQUE,
    description   TEXT,
    created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- TABLE 2: authors
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS authors (
    author_id     INT           AUTO_INCREMENT PRIMARY KEY,
    first_name    VARCHAR(80)   NOT NULL,
    last_name     VARCHAR(80)   NOT NULL,
    bio           TEXT,
    nationality   VARCHAR(60),
    created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_author_name (first_name, last_name)
);

-- ─────────────────────────────────────────
-- TABLE 3: users
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    user_id       INT           AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(50)   NOT NULL UNIQUE,
    email         VARCHAR(120)  NOT NULL UNIQUE,
    password_hash VARCHAR(255)  NOT NULL,
    full_name     VARCHAR(120)  NOT NULL,
    phone         VARCHAR(20),
    role          ENUM('admin','member') NOT NULL DEFAULT 'member',
    is_active     TINYINT(1)    NOT NULL DEFAULT 1,
    created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- TABLE 4: books
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS books (
    book_id       INT           AUTO_INCREMENT PRIMARY KEY,
    isbn          VARCHAR(20)   NOT NULL UNIQUE,
    title         VARCHAR(255)  NOT NULL,
    author_id     INT           NOT NULL,
    category_id   INT           NOT NULL,
    publisher     VARCHAR(150),
    publish_year  YEAR,
    total_copies  INT           NOT NULL DEFAULT 1 CHECK (total_copies >= 0),
    available_copies INT        NOT NULL DEFAULT 1 CHECK (available_copies >= 0),
    description   TEXT,
    cover_url     VARCHAR(500),
    created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_books_author   FOREIGN KEY (author_id)   REFERENCES authors(author_id)   ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_books_category FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- ─────────────────────────────────────────
-- TABLE 5: borrow_records
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS borrow_records (
    borrow_id     INT           AUTO_INCREMENT PRIMARY KEY,
    user_id       INT           NOT NULL,
    book_id       INT           NOT NULL,
    borrowed_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    due_date      DATE          NOT NULL,
    returned_at   TIMESTAMP     NULL,
    status        ENUM('borrowed','returned','overdue') NOT NULL DEFAULT 'borrowed',
    fine_amount   DECIMAL(8,2)  NOT NULL DEFAULT 0.00,
    CONSTRAINT fk_borrow_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_borrow_book FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- ─────────────────────────────────────────
-- TABLE 6: reservations
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reservations (
    reservation_id INT          AUTO_INCREMENT PRIMARY KEY,
    user_id        INT          NOT NULL,
    book_id        INT          NOT NULL,
    reserved_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at     TIMESTAMP    NOT NULL,
    status         ENUM('pending','fulfilled','cancelled','expired') NOT NULL DEFAULT 'pending',
    CONSTRAINT fk_res_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_res_book FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE CASCADE ON UPDATE CASCADE,
    UNIQUE KEY uq_active_reservation (user_id, book_id, status)
);

-- ─────────────────────────────────────────
-- TABLE 7: audit_log
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_log (
    log_id        INT           AUTO_INCREMENT PRIMARY KEY,
    action        VARCHAR(100)  NOT NULL,
    table_name    VARCHAR(60)   NOT NULL,
    record_id     INT,
    performed_by  INT,
    details       TEXT,
    performed_at  TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);


-- ============================================================
--  INDEXES
-- ============================================================
CREATE INDEX idx_books_title       ON books(title);
CREATE INDEX idx_books_author      ON books(author_id);
CREATE INDEX idx_books_category    ON books(category_id);
CREATE INDEX idx_borrow_user       ON borrow_records(user_id);
CREATE INDEX idx_borrow_book       ON borrow_records(book_id);
CREATE INDEX idx_borrow_status     ON borrow_records(status);
CREATE INDEX idx_users_email       ON users(email);
CREATE INDEX idx_users_role        ON users(role);


-- ============================================================
--  VIEWS
-- ============================================================

-- View 1: Active borrows with full details
CREATE OR REPLACE VIEW vw_active_borrows AS
SELECT
    br.borrow_id,
    u.username,
    u.full_name         AS member_name,
    u.email,
    b.title             AS book_title,
    CONCAT(a.first_name, ' ', a.last_name) AS author_name,
    br.borrowed_at,
    br.due_date,
    br.status,
    DATEDIFF(CURDATE(), br.due_date) AS days_overdue
FROM borrow_records br
INNER JOIN users u  ON br.user_id = u.user_id