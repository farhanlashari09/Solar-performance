CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT,
  google_sub TEXT UNIQUE,
  is_verified INTEGER NOT NULL DEFAULT 0,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  created_at TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer'
);

CREATE TABLE IF NOT EXISTS verification_codes (
  email TEXT PRIMARY KEY COLLATE NOCASE,
  code TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  is_verified INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS solar_systems (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  capacity_kw REAL NOT NULL DEFAULT 0,
  inverter_brand TEXT NOT NULL DEFAULT '',
  inverter_model TEXT NOT NULL DEFAULT '',
  installation_date TEXT NOT NULL DEFAULT '',
  connection_method TEXT NOT NULL DEFAULT 'Not connected',
  connection_status TEXT NOT NULL DEFAULT 'unavailable',
  monitoring_status TEXT NOT NULL DEFAULT 'unlinked',
  panel_count INTEGER NOT NULL DEFAULT 0,
  panel_type TEXT NOT NULL DEFAULT '',
  battery_capacity_kwh REAL NOT NULL DEFAULT 0,
  telemetry_json TEXT,
  created_at TEXT,
  extra_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS service_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  system_id TEXT REFERENCES solar_systems(id) ON DELETE SET NULL,
  technician_id TEXT,
  technician_name TEXT,
  problem_category TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  preferred_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Requested',
  created_at TEXT NOT NULL,
  extra_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS service_request_status_events (
  id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS telemetry_readings (
  id INTEGER PRIMARY KEY,
  system_id TEXT NOT NULL REFERENCES solar_systems(id) ON DELETE CASCADE,
  recorded_at TEXT NOT NULL,
  ac_power_watts REAL NOT NULL,
  dc_voltage REAL NOT NULL,
  mppt1_watts REAL NOT NULL,
  mppt2_watts REAL NOT NULL,
  irradiance_wm2 REAL,
  cloud_cover_pct REAL,
  weather_condition TEXT,
  diagnostic_status TEXT NOT NULL,
  diagnostic_message TEXT NOT NULL,
  weather_unavailable INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS technicians (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  data_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  system_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  date TEXT NOT NULL,
  severity TEXT NOT NULL,
  explanation TEXT NOT NULL,
  suggested_action TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  action_route TEXT,
  PRIMARY KEY (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_solar_systems_user_id ON solar_systems(user_id);
CREATE INDEX IF NOT EXISTS idx_service_requests_user_id ON service_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_service_requests_system_id ON service_requests(system_id);
CREATE INDEX IF NOT EXISTS idx_status_events_request_id ON service_request_status_events(request_id);
CREATE INDEX IF NOT EXISTS idx_telemetry_system_recorded ON telemetry_readings(system_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_expiry ON sessions(user_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_alerts_user_read ON alerts(user_id, is_read);
