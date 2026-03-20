-- ============================================================
--  ONLINE LIBRARY MANAGEMENT SYSTEM — DATABASE SCHEMA
--  Normalized to 3NF | MySQL 8.0+
-- ============================================================

CREATE DATABASE IF NOT EXISTS library_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE library_db;

-- ──────────────────────────────────────────────────────────────
-- TABLE 1: categories
-- ──────────────────────────────────────────────────────────────
CREATE TABLE categories (
  category_id   INT           AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100)  NOT NULL UNIQUE,
  description   TEXT,
  created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- ──────────────────────────────────────────────────────────────
-- TABLE 2: authors
-- ──────────────────────────────────────────────────────────────
CREATE TABLE authors (
  author_id     INT           AUTO_INCREMENT PRIMARY KEY,
  first_name    VARCHAR(80)   NOT NULL,
  last_name     VARCHAR(80)   NOT NULL,
  bio           TEXT,
  nationality   VARCHAR(60),
  created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_author_name (first_name, last_name)
);

-- ──────────────────────────────────────────────────────────────
-- TABLE 3: books
-- ──────────────────────────────────────────────────────────────
CREATE TABLE books (
  book_id       INT           AUTO_INCREMENT PRIMARY KEY,
  title         VARCHAR(255)  NOT NULL,
  isbn          VARCHAR(20)   UNIQUE,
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
  CONSTRAINT fk_book_author   FOREIGN KEY (author_id)   REFERENCES authors(author_id)   ON DELETE RESTRICT,
  CONSTRAINT fk_book_category FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE RESTRICT
);

-- ──────────────────────────────────────────────────────────────
-- TABLE 4: users
-- ──────────────────────────────────────────────────────────────
CREATE TABLE users (
  user_id       INT           AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)   NOT NULL UNIQUE,
  email         VARCHAR(150)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  full_name     VARCHAR(150)  NOT NULL,
  phone         VARCHAR(20),
  role          ENUM('member','admin') NOT NULL DEFAULT 'member',
  is_active     BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ──────────────────────────────────────────────────────────────
-- TABLE 5: borrow_records
-- ──────────────────────────────────────────────────────────────
CREATE TABLE borrow_records (
  borrow_id     INT           AUTO_INCREMENT PRIMARY KEY,
  user_id       INT           NOT NULL,
  book_id       INT           NOT NULL,
  borrowed_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  due_date      DATE          NOT NULL,
  returned_at   TIMESTAMP     NULL DEFAULT NULL,
  fine_amount   DECIMAL(8,2)  DEFAULT 0.00,
  status        ENUM('borrowed','returned','overdue') NOT NULL DEFAULT 'borrowed',
  CONSTRAINT fk_borrow_user  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_borrow_book  FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE RESTRICT,
  INDEX idx_borrow_user   (user_id),
  INDEX idx_borrow_book   (book_id),
  INDEX idx_borrow_status (status)
);

-- ──────────────────────────────────────────────────────────────
-- TABLE 6: reservations
-- ──────────────────────────────────────────────────────────────
CREATE TABLE reservations (
  reservation_id INT          AUTO_INCREMENT PRIMARY KEY,
  user_id       INT           NOT NULL,
  book_id       INT           NOT NULL,
  reserved_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  expires_at    TIMESTAMP     NOT NULL,
  status        ENUM('pending','fulfilled','cancelled','expired') NOT NULL DEFAULT 'pending',
  CONSTRAINT fk_res_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_res_book FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE CASCADE,
  INDEX idx_res_user (user_id),
  INDEX idx_res_book (book_id)
);

-- ──────────────────────────────────────────────────────────────
-- TABLE 7: audit_log
-- ──────────────────────────────────────────────────────────────
CREATE TABLE audit_log (
  log_id        INT           AUTO_INCREMENT PRIMARY KEY,
  user_id       INT,
  action        VARCHAR(100)  NOT NULL,
  table_name    VARCHAR(60)   NOT NULL,
  record_id     INT,
  description   TEXT,
  logged_at     TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

-- ============================================================
--  INDEXES
-- ============================================================
CREATE INDEX idx_books_title    ON books(title);
CREATE INDEX idx_books_isbn     ON books(isbn);
CREATE INDEX idx_books_author   ON books(author_id);
CREATE INDEX idx_books_category ON books(category_id);
CREATE INDEX idx_users_email    ON users(email);
CREATE INDEX idx_users_role     ON users(role);

-- ============================================================
--  VIEWS
-- ============================================================

-- View 1: Full book details with author & category
CREATE OR REPLACE VIEW vw_book_details AS
SELECT
  b.book_id,
  b.title,
  b.isbn,
  CONCAT(a.first_name, ' ', a.last_name) AS author_name,
  a.nationality,
  c.name          AS category,
  b.publisher,
  b.publish_year,
  b.total_copies,
  b.available_copies,
  b.description,
  b.cover_url,
  (b.total_copies - b.available_copies) AS borrowed_count
FROM books b
  INNER JOIN authors    a ON b.author_id   = a.author_id
  INNER JOIN categories c ON b.category_id = c.category_id;

-- View 2: Active borrows with user & book info
CREATE OR REPLACE VIEW vw_active_borrows AS
SELECT
  br.borrow_id,
  u.user_id,
  u.full_name    AS borrower,
  u.email,
  b.book_id,
  b.title        AS book_title,
  br.borrowed_at,
  br.due_date,
  DATEDIFF(CURDATE(), br.due_date) AS days_overdue,
  br.status
FROM borrow_records br
  INNER JOIN users u ON br.user_id = u.user_id
  INNER JOIN books b ON br.book_id = b.book_id
WHERE br.status IN ('borrowed','overdue');

-- View 3: Library statistics
CREATE OR REPLACE VIEW vw_library_stats AS
SELECT
  (SELECT COUNT(*) FROM books)                            AS total_books,
  (SELECT SUM(total_copies) FROM books)                   AS total_copies,
  (SELECT SUM(available_copies) FROM books)               AS available_copies,
  (SELECT COUNT(*) FROM users WHERE role='member')        AS total_members,
  (SELECT COUNT(*) FROM borrow_records WHERE status='borrowed') AS active_borrows,
  (SELECT COUNT(*) FROM borrow_records WHERE status='overdue')  AS overdue_borrows;

-- ============================================================
--  STORED PROCEDURES
-- ============================================================

DELIMITER $$

-- Procedure 1: Borrow a book
CREATE PROCEDURE sp_borrow_book(
  IN  p_user_id   INT,
  IN  p_book_id   INT,
  IN  p_days      INT,
  OUT p_result    VARCHAR(100)
)
BEGIN
  DECLARE v_avail INT DEFAULT 0;
  DECLARE v_active INT DEFAULT 0;

  START TRANSACTION;

  SELECT available_copies INTO v_avail
  FROM books WHERE book_id = p_book_id FOR UPDATE;

  SELECT COUNT(*) INTO v_active
  FROM borrow_records
  WHERE user_id = p_user_id AND book_id = p_book_id AND status = 'borrowed';

  IF v_avail <= 0 THEN
    SET p_result = 'ERROR: No copies available';
    ROLLBACK;
  ELSEIF v_active > 0 THEN
    SET p_result = 'ERROR: Already borrowed by user';
    ROLLBACK;
  ELSE
    INSERT INTO borrow_records (user_id, book_id, due_date, status)
    VALUES (p_user_id, p_book_id, DATE_ADD(CURDATE(), INTERVAL p_days DAY), 'borrowed');

    UPDATE books
    SET available_copies = available_copies - 1
    WHERE book_id = p_book_id;

    SET p_result = 'SUCCESS';
    COMMIT;
  END IF;
END$$

-- Procedure 2: Return a book
CREATE PROCEDURE sp_return_book(
  IN  p_borrow_id INT,
  OUT p_fine      DECIMAL(8,2),
  OUT p_result    VARCHAR(100)
)
BEGIN
  DECLARE v_book_id   INT;
  DECLARE v_due_date  DATE;
  DECLARE v_status    VARCHAR(20);
  DECLARE v_days_late INT DEFAULT 0;

  SELECT book_id, due_date, status
  INTO v_book_id, v_due_date, v_status
  FROM borrow_records WHERE borrow_id = p_borrow_id;

  IF v_status = 'returned' THEN
    SET p_result = 'ERROR: Already returned';
    SET p_fine = 0;
  ELSE
    SET v_days_late = GREATEST(0, DATEDIFF(CURDATE(), v_due_date));
    SET p_fine = v_days_late * 5.00;  -- $5 per day fine

    UPDATE borrow_records
    SET returned_at = NOW(),
        fine_amount = p_fine,
        status      = 'returned'
    WHERE borrow_id = p_borrow_id;

    UPDATE books
    SET available_copies = available_copies + 1
    WHERE book_id = v_book_id;

    SET p_result = 'SUCCESS';
  END IF;
END$$

-- Procedure 3: Search books
CREATE PROCEDURE sp_search_books(IN p_keyword VARCHAR(255))
BEGIN
  SELECT * FROM vw_book_details
  WHERE title       LIKE CONCAT('%', p_keyword, '%')
     OR author_name LIKE CONCAT('%', p_keyword, '%')
     OR category    LIKE CONCAT('%', p_keyword, '%')
     OR isbn        = p_keyword
  ORDER BY title;
END$$

DELIMITER ;

-- ============================================================
--  TRIGGERS
-- ============================================================

DELIMITER $$

-- Trigger 1: Auto-mark borrows as overdue
CREATE EVENT IF NOT EXISTS ev_mark_overdue
ON SCHEDULE EVERY 1 DAY
STARTS CURRENT_TIMESTAMP
DO
  UPDATE borrow_records
  SET status = 'overdue'
  WHERE status = 'borrowed' AND due_date < CURDATE();$$

-- Trigger 2: Log new user registrations
CREATE TRIGGER trg_after_user_insert
AFTER INSERT ON users
FOR EACH ROW
BEGIN
  INSERT INTO audit_log (user_id, action, table_name, record_id, description)
  VALUES (NEW.user_id, 'INSERT', 'users', NEW.user_id,
          CONCAT('New user registered: ', NEW.username));
END$$

-- Trigger 3: Log book deletions
CREATE TRIGGER trg_before_book_delete
BEFORE DELETE ON books
FOR EACH ROW
BEGIN
  INSERT INTO audit_log (action, table_name, record_id, description)
  VALUES ('DELETE', 'books', OLD.book_id,
          CONCAT('Book deleted: ', OLD.title, ' (ISBN: ', IFNULL(OLD.isbn,'N/A'), ')'));
END$$

-- Trigger 4: Prevent deleting book with active borrows
CREATE TRIGGER trg_prevent_book_delete
BEFORE DELETE ON books
FOR EACH ROW
BEGIN
  DECLARE v_count INT;
  SELECT COUNT(*) INTO v_count
  FROM borrow_records
  WHERE book_id = OLD.book_id AND status IN ('borrowed','overdue');
  IF v_count > 0 THEN
    SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Cannot delete book with active borrows';
  END IF;
END$$

DELIMITER ;

-- ============================================================
--  SAMPLE DATA
-- ============================================================

INSERT INTO categories (name, description) VALUES
  ('Fiction',       'Novels and short stories'),
  ('Science',       'Science and technology books'),
  ('History',       'Historical accounts and biographies'),
  ('Programming',   'Software development books'),
  ('Philosophy',    'Philosophical works'),
  ('Mathematics',   'Mathematics and statistics'),
  ('Self-Help',     'Personal development books');

INSERT INTO authors (first_name, last_name, nationality) VALUES
  ('George',    'Orwell',       'British'),
  ('J.K.',      'Rowling',      'British'),
  ('Robert',    'Martin',       'American'),
  ('Yuval',     'Harari',       'Israeli'),
  ('Frank',     'Herbert',      'American'),
  ('Dostoevsky','Fyodor',       'Russian'),
  ('Donald',    'Knuth',        'American');

INSERT INTO books (title, isbn, author_id, category_id, publisher, publish_year, total_copies, available_copies, description) VALUES
  ('1984',                      '978-0451524935', 1, 1, 'Signet Classic',      1949, 5, 5, 'Dystopian novel about totalitarianism'),
  ('Harry Potter and the Sorcerer''s Stone', '978-0590353427', 2, 1, 'Scholastic', 1997, 4, 4, 'A boy discovers he is a wizard'),
  ('Clean Code',                '978-0132350884', 3, 4, 'Prentice Hall',       2008, 3, 3, 'A handbook of agile software craftsmanship'),
  ('Sapiens',                   '978-0062316097', 4, 3, 'Harper',              2011, 6, 6, 'A brief history of humankind'),
  ('Dune',                      '978-0441013593', 5, 1, 'Ace Books',           1965, 4, 4, 'Epic science fiction novel'),
  ('The Art of Computer Programming','978-0201896831',7,4,'Addison-Wesley',    1968, 2, 2, 'Comprehensive programming algorithms');

INSERT INTO users (username, email, password_hash, full_name, role) VALUES
  ('admin',    'admin@library.com',   '$2b$10$examplehash1', 'Library Admin',    'admin'),
  ('john_doe', 'john@example.com',    '$2b$10$examplehash2', 'John Doe',         'member'),
  ('jane_doe', 'jane@example.com',    '$2b$10$examplehash3', 'Jane Smith',       'member');

-- ============================================================
--  EXAMPLE QUERIES (Demonstrating all required MySQL concepts)
-- ============================================================

-- 1. SELECT with WHERE & ORDER BY
SELECT title, available_copies, publish_year
FROM books
WHERE available_copies > 0
ORDER BY publish_year DESC;

-- 2. INNER JOIN — books with author names
SELECT b.title, CONCAT(a.first_name,' ',a.last_name) AS author, c.name AS category
FROM books b
INNER JOIN authors    a ON b.author_id   = a.author_id
INNER JOIN categories c ON b.category_id = c.category_id;

-- 3. LEFT JOIN — all users and their borrows (including those with none)
SELECT u.full_name, COUNT(br.borrow_id) AS total_borrows
FROM users u
LEFT JOIN borrow_records br ON u.user_id = br.user_id
GROUP BY u.user_id, u.full_name
ORDER BY total_borrows DESC;

-- 4. RIGHT JOIN — all books and how many times borrowed
SELECT b.title, COUNT(br.borrow_id) AS times_borrowed
FROM borrow_records br
RIGHT JOIN books b ON br.book_id = b.book_id
GROUP BY b.book_id, b.title
ORDER BY times_borrowed DESC;

-- 5. GROUP BY with Aggregates
SELECT c.name AS category,
       COUNT(b.book_id)        AS book_count,
       SUM(b.total_copies)     AS total_copies,
       AVG(b.publish_year)     AS avg_publish_year
FROM categories c
INNER JOIN books b ON c.category_id = b.category_id
GROUP BY c.category_id, c.name
HAVING book_count > 0
ORDER BY book_count DESC;

-- 6. Subquery — users who have borrowed more than 2 books
SELECT full_name, email
FROM users
WHERE user_id IN (
  SELECT user_id
  FROM borrow_records
  GROUP BY user_id
  HAVING COUNT(*) > 2
);

-- 7. Correlated subquery — books with above-average copies
SELECT title, total_copies
FROM books
WHERE total_copies > (SELECT AVG(total_copies) FROM books);

-- 8. UPDATE with JOIN
UPDATE borrow_records br
INNER JOIN books b ON br.book_id = b.book_id
SET br.status = 'overdue'
WHERE br.due_date < CURDATE() AND br.status = 'borrowed';

-- 9. DELETE (soft approach via UPDATE)
UPDATE users SET is_active = FALSE WHERE user_id = 99;

-- 10. Using a View
SELECT * FROM vw_book_details WHERE available_copies > 0;

-- 11. Using a Stored Procedure
CALL sp_search_books('Orwell');
