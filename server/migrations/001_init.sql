CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL,
  password_hash CHAR(60) NOT NULL,
  role ENUM('client', 'admin') NOT NULL DEFAULT 'client',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE refresh_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  rotated_at DATETIME(3) NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Money is stored in euro cents, lengths in centimetres.
CREATE TABLE fabrics (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(60) NOT NULL,
  weave VARCHAR(20) NOT NULL,
  fibre ENUM('linen', 'cotton', 'wool', 'silk') NOT NULL,
  content VARCHAR(80) NOT NULL,
  gsm SMALLINT UNSIGNED NOT NULL,
  width_cm SMALLINT UNSIGNED NOT NULL,
  about VARCHAR(400) NOT NULL,
  care VARCHAR(200) NOT NULL,
  uses VARCHAR(120) NOT NULL,
  metre_cents INT UNSIGNED NOT NULL
);

CREATE TABLE colours (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fabric_id INT UNSIGNED NOT NULL,
  slug VARCHAR(40) NOT NULL,
  name VARCHAR(40) NOT NULL,
  family ENUM('blue', 'white', 'red', 'green', 'yellow', 'dark') NOT NULL,
  warp CHAR(7) NOT NULL,
  weft CHAR(7) NOT NULL,
  UNIQUE KEY one_name (fabric_id, slug),
  FOREIGN KEY (fabric_id) REFERENCES fabrics (id)
);

-- A roll on the shelf. left_cm is what nobody has bought yet.
CREATE TABLE rolls (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  colour_id INT UNSIGNED NOT NULL,
  label VARCHAR(12) NOT NULL UNIQUE,
  full_cm SMALLINT UNSIGNED NOT NULL,
  left_cm SMALLINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY by_colour (colour_id, left_cm),
  CHECK (left_cm <= full_cm),
  FOREIGN KEY (colour_id) REFERENCES colours (id)
);

CREATE TABLE orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) NOT NULL UNIQUE,
  user_id INT UNSIGNED NULL,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  address VARCHAR(200) NOT NULL,
  status ENUM('new', 'cut', 'sent', 'cancelled') NOT NULL DEFAULT 'new',
  goods_cents INT UNSIGNED NOT NULL,
  shipping_cents INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME NULL,
  KEY by_user (user_id, id),
  KEY by_status (status, id),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
);

-- One piece of cloth. It always comes from one roll. Samples have no roll.
CREATE TABLE cuts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  colour_id INT UNSIGNED NOT NULL,
  roll_id INT UNSIGNED NULL,
  cm SMALLINT UNSIGNED NOT NULL,
  kind ENUM('length', 'remnant', 'sample') NOT NULL,
  cents INT UNSIGNED NOT NULL,
  cut_at DATETIME NULL,
  KEY by_roll (roll_id),
  FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  FOREIGN KEY (colour_id) REFERENCES colours (id),
  FOREIGN KEY (roll_id) REFERENCES rolls (id)
);
