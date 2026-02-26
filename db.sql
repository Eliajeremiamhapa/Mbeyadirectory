
-- CREATE DATABASE IF NOT EXISTS mbeya_directory;
-- USE mbeya_directory;

-- 2. Tengeneza Jedwali la Biashara
CREATE TABLE IF NOT EXISTS businesses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    business_name VARCHAR(255) NOT NULL,
    provider_name VARCHAR(255),
    phone_number VARCHAR(20) NOT NULL,
    location VARCHAR(255),
    description TEXT, -- Maelezo haya ni muhimu sana kwa AI
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Ongeza Data ya Mfano (Sample Data)
INSERT INTO businesses (business_name, provider_name, phone_number, location, description) 
VALUES 
('Duka la Dawa Soweto', 'Bwana Juma', '0685645807', 'Soweto, Mbeya', 'Tunauza dawa za binadamu na vifaa tiba masaa 24.'),
('Gereji ya Mwanjelwa', 'Fundi Musa', '0712345678', 'Mwanjelwa', 'Mtaalamu wa kutengeneza magari aina ya Toyota na Nissan.');

-- table users
-- 1. Kutengeneza table ya watumiaji (Users)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    location VARCHAR(100),
    email VARCHAR(100) UNIQUE NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. (Hiari) Kuongeza data za majaribio ili uone muonekano
INSERT INTO users (full_name, location, email, phone_number, password) 
VALUES ('John Doe', 'Mwanjelwa', 'john@example.com', '0712345678', 'password123');

-- ads table
CREATE TABLE IF NOT EXISTS ads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,          -- Kichwa cha tangazo (mf: Ofa ya Pasaka)
    description TEXT,                     -- Maelezo mafupi
    file_path VARCHAR(255) NOT NULL,      -- Njia ya faili (mf: /uploads/matangazo.mp4)
    file_type ENUM('image', 'video') NOT NULL, -- Inatusaidia kujua kama ni picha au video
    link VARCHAR(255),                    -- Link ya kubonyeza (optional)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- admin
CREATE TABLE IF NOT EXISTS admin_profile (
    id INT PRIMARY KEY DEFAULT 1,
    username VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL
);

-- Weka maelezo ya kwanza (Default)
INSERT INTO admin_profile (id, username, password) 
VALUES (1, 'Admin', '123456789') 
ON DUPLICATE KEY UPDATE id=1;