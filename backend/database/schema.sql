-- =====================================================
-- Notes App Database Schema
-- 10Pearls SHINE Internship - Cohort 10
-- =====================================================

-- Create database
CREATE DATABASE IF NOT EXISTS notes_app_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_general_ci;

USE notes_app_db;

-- =====================================================
-- Users Table
-- Stores user accounts and hashed passwords
-- =====================================================

CREATE TABLE IF NOT EXISTS users (
    id INT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password VARCHAR(255) NOT NULL,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY email (email)

) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_general_ci;

-- =====================================================
-- Notes Table
-- Stores private notes belonging to registered users
-- =====================================================

CREATE TABLE IF NOT EXISTS notes (
    id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    content LONGTEXT DEFAULT NULL,
    is_pinned TINYINT UNSIGNED NOT NULL DEFAULT 0,
    category VARCHAR(60) DEFAULT NULL,
    tags_json TEXT NULL,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY fk_notes_user (user_id),

    CONSTRAINT fk_notes_user
        FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE CASCADE

) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_general_ci;

-- =====================================================
-- End of database schema
-- =====================================================
