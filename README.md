# 📚 Online Library Management System

A full-stack Library Management System built with **React**, **Node.js/Express**, and **MySQL**.

---

## 🗂 Project Structure

```
library-system/
├── database/
│   └── schema.sql              # Full DB schema, views, procedures, triggers
├── backend/
│   ├── config/
│   │   └── db.js               # MySQL connection pool
│   ├── controllers/
│   │   ├── authController.js   # Register / Login / Me
│   │   ├── bookController.js   # CRUD + search + stats
│   │   ├── borrowController.js # Borrow / Return / History
│   │   └── userController.js   # User management, authors, categories
│   ├── middleware/
│   │   └── auth.js             # JWT authenticate + adminOnly
│   ├── routes/
│   │   ├── auth.js
│   │   ├── books.js
│   │   ├── borrow.js
│   │   └── users.js
│   ├── .env.example
│   ├── package.json
│   └── server.js               # Express entry point
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── api/
    │   │   └── index.js        # Axios instance + all API calls
    │   ├── context/
    │   │   └── AuthContext.js  # Global auth state
    │   └── App.js              # Complete React UI
    └── package.json
```

---

## 🗄 Database Design (3NF)

### Tables

| Table            | Description                              |
|------------------|------------------------------------------|
| `categories`     | Book genres/categories                   |
| `authors`        | Author details                           |
| `books`          | Book catalog (FK → authors, categories) |
| `users`          | Members and admins                       |
| `borrow_records` | Borrow/return history (FK → users, books)|
| `reservations`   | Book reservation queue                   |
| `audit_log`      | System-wide action logging               |

### Entity Relationships

```
categories ──< books >── authors
                 │
                 └──< borrow_records >── users
                 └──< reservations   >── users
users ──< audit_log
```

### MySQL Concepts Used

| Concept             | Where Used                                                   |
|---------------------|--------------------------------------------------------------|
| SELECT / INSERT / UPDATE / DELETE | All controllers                           |
| WHERE / ORDER BY    | Book search, borrow history                                  |
| GROUP BY            | Category stats, user borrow counts                           |
| INNER JOIN          | Books ↔ Authors ↔ Categories                                 |
| LEFT JOIN           | Users with borrow history (includes 0-borrow users)          |
| RIGHT JOIN          | All books with borrow counts                                 |
| COUNT / SUM / AVG   | Dashboard stats, category aggregates                         |
| Subqueries          | Heavy-borrower lookup, above-average copies                  |
| Views               | `vw_book_details`, `vw_active_borrows`, `vw_library_stats`   |
| Indexes             | title, isbn, email, author_id, category_id, status           |
| Stored Procedures   | `sp_borrow_book`, `sp_return_book`, `sp_search_books`        |
| Triggers            | Prevent deleting books with active borrows; audit logging    |
| Events              | Auto-mark overdue borrows daily                              |

---

## 🚀 Setup Instructions

### Prerequisites
- Node.js v18+
- MySQL 8.0+
- npm

### 1. Database Setup

```bash
mysql -u root -p < database/schema.sql
```

### 2. Backend Setup

```bash
cd backend
npm install

# Copy and edit environment variables
cp .env.example .env
# Edit .env with your MySQL credentials

npm run dev     # Development with nodemon
# or
npm start       # Production
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm start       # Runs on http://localhost:3000
```

The frontend proxies API calls to `http://localhost:5000` (configured in package.json).

---

## 🔌 REST API Endpoints

### Auth
| Method | Endpoint              | Auth     | Description          |
|--------|-----------------------|----------|----------------------|
| POST   | `/api/auth/register`  | Public   | Register new user    |
| POST   | `/api/auth/login`     | Public   | Login, returns JWT   |
| GET    | `/api/auth/me`        | JWT      | Get current user     |

### Books
| Method | Endpoint                      | Auth       | Description              |
|--------|-------------------------------|------------|--------------------------|
| GET    | `/api/books`                  | JWT        | List/search books        |
| GET    | `/api/books/:id`              | JWT        | Get single book          |
| GET    | `/api/books/stats/categories` | JWT        | Books grouped by category|
| POST   | `/api/books`                  | Admin      | Add new book             |
| PUT    | `/api/books/:id`              | Admin      | Update book              |
| DELETE | `/api/books/:id`              | Admin      | Delete book              |

### Borrow
| Method | Endpoint                  | Auth       | Description                  |
|--------|---------------------------|------------|------------------------------|
| POST   | `/api/borrow`             | JWT        | Borrow a book                |
| POST   | `/api/borrow/return/:id`  | JWT        | Return a book                |
| GET    | `/api/borrow/my`          | JWT        | My borrow history            |
| GET    | `/api/borrow/all`         | Admin      | All active borrows           |
| GET    | `/api/borrow/stats`       | Admin      | Library statistics           |

### Users
| Method | Endpoint                  | Auth       | Description               |
|--------|---------------------------|------------|---------------------------|
| GET    | `/api/users`              | Admin      | List all members          |
| GET    | `/api/users/:id`          | JWT        | Get user by ID            |
| PUT    | `/api/users/:id/status`   | Admin      | Toggle active/suspended   |
| GET    | `/api/users/categories`   | JWT        | List all categories       |
| GET    | `/api/users/authors`      | JWT        | List all authors          |
| POST   | `/api/users/authors`      | Admin      | Add new author            |

---

## 🔐 Authentication

- Passwords hashed with **bcryptjs** (10 salt rounds)
- Authentication via **JWT** (Bearer token)
- Token stored in `localStorage` on the frontend
- Two roles: `member` and `admin`
- Admin-only routes protected by `adminOnly` middleware

---

## 💡 Key SQL Query Examples

### INNER JOIN — Book catalog with author & category
```sql
SELECT b.title, CONCAT(a.first_name,' ',a.last_name) AS author, c.name AS category
FROM books b
INNER JOIN authors    a ON b.author_id   = a.author_id
INNER JOIN categories c ON b.category_id = c.category_id;
```

### LEFT JOIN — All users with borrow counts
```sql
SELECT u.full_name, COUNT(br.borrow_id) AS total_borrows
FROM users u
LEFT JOIN borrow_records br ON u.user_id = br.user_id
GROUP BY u.user_id, u.full_name
ORDER BY total_borrows DESC;
```

### Subquery — Users with more than 2 borrows
```sql
SELECT full_name, email FROM users
WHERE user_id IN (
  SELECT user_id FROM borrow_records
  GROUP BY user_id HAVING COUNT(*) > 2
);
```

### Stored Procedure Call
```sql
CALL sp_borrow_book(1, 3, 14, @result);
SELECT @result;
-- Returns: SUCCESS or ERROR: message
```

### View Usage
```sql
SELECT * FROM vw_book_details WHERE available_copies > 0;
SELECT * FROM vw_library_stats;
SELECT * FROM vw_active_borrows WHERE days_overdue > 0;
```

---

## 🖥 Frontend Features

| Page            | Features                                                        |
|-----------------|-----------------------------------------------------------------|
| **Login**       | Email/password auth, JWT storage, admin detection               |
| **Register**    | Full name, username, email, password, phone                     |
| **Books**       | Grid view, search, category filter, availability filter         |
| **Book Detail** | Borrow modal with loan duration selector, due date preview      |
| **My Borrows**  | Borrow history table, return action, overdue/fine display       |
| **Admin Panel** | Member management, stats overview, book CRUD                    |
| **Dashboard**   | Stats cards, recent borrows, category distribution chart        |

---

## 📋 Sample Credentials (Demo Mode)

| Role   | Email              | Notes                        |
|--------|--------------------|------------------------------|
| Admin  | admin@library.com  | Use any email with "admin"   |
| Member | john@example.com   | Use any other email          |

> In production, connect the frontend `api/index.js` to the real Express backend and remove the demo mode from `AuthPage`.

---

## 🛠 Tech Stack Summary

| Layer      | Technology                        |
|------------|-----------------------------------|
| Database   | MySQL 8.0 (mysql2/promise driver) |
| Backend    | Node.js + Express 4               |
| Auth       | JWT + bcryptjs                    |
| Frontend   | React 18 + React Router 6         |
| HTTP Client| Axios                             |
| Styling    | Custom CSS (no framework)         |
