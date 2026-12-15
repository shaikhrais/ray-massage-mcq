PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('teacher','student')),password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS classes(id TEXT PRIMARY KEY,teacher_id TEXT NOT NULL REFERENCES users(id),name TEXT NOT NULL,code_hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS enrollments(student_id TEXT NOT NULL REFERENCES users(id),class_id TEXT NOT NULL REFERENCES classes(id),PRIMARY KEY(student_id,class_id));
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY,student_id TEXT NOT NULL REFERENCES users(id),class_id TEXT NOT NULL REFERENCES classes(id),started_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS submissions(id TEXT PRIMARY KEY,attempt_id TEXT NOT NULL UNIQUE REFERENCES attempts(id),student_id TEXT NOT NULL REFERENCES users(id),class_id TEXT NOT NULL REFERENCES classes(id),student_name TEXT NOT NULL,score INTEGER NOT NULL,total INTEGER NOT NULL,answers TEXT NOT NULL,answer_key TEXT NOT NULL,submitted_at INTEGER NOT NULL,duration_ms INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS auth_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS submission_class_date ON submissions(class_id,submitted_at DESC);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS password_resets(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at INTEGER NOT NULL,claim TEXT);
CREATE INDEX IF NOT EXISTS reset_expiry ON password_resets(expires_at);
CREATE TABLE IF NOT EXISTS study_materials(id TEXT PRIMARY KEY,class_id TEXT NOT NULL REFERENCES classes(id),teacher_id TEXT NOT NULL REFERENCES users(id),title TEXT NOT NULL,content TEXT NOT NULL,link TEXT NOT NULL DEFAULT '',published INTEGER NOT NULL DEFAULT 1,updated_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS materials_class ON study_materials(class_id,published,updated_at DESC);
CREATE TABLE IF NOT EXISTS submission_feedback(submission_id TEXT PRIMARY KEY REFERENCES submissions(id),teacher_id TEXT NOT NULL REFERENCES users(id),notes TEXT NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS study_material_files(material_id TEXT PRIMARY KEY REFERENCES study_materials(id),kind TEXT NOT NULL,filename TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS study_file_chunks(material_id TEXT NOT NULL REFERENCES study_materials(id),chunk_index INTEGER NOT NULL,data BLOB NOT NULL,PRIMARY KEY(material_id,chunk_index));
CREATE TABLE IF NOT EXISTS submission_marks(submission_id TEXT PRIMARY KEY REFERENCES submissions(id),bookmarks TEXT NOT NULL,favourites TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS correction_summaries(submission_id TEXT PRIMARY KEY REFERENCES submissions(id),teacher_id TEXT NOT NULL,scope TEXT NOT NULL,items TEXT NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS redo_requests(submission_id TEXT PRIMARY KEY REFERENCES submissions(id),teacher_id TEXT NOT NULL,student_id TEXT NOT NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'requested',requested_at INTEGER NOT NULL,completed_submission_id TEXT,completed_at INTEGER);
CREATE INDEX IF NOT EXISTS redo_student_status ON redo_requests(student_id,status);
CREATE TABLE IF NOT EXISTS attempt_redos(attempt_id TEXT PRIMARY KEY REFERENCES attempts(id),submission_id TEXT NOT NULL REFERENCES submissions(id));
CREATE TABLE IF NOT EXISTS exam_sessions(attempt_id TEXT PRIMARY KEY REFERENCES attempts(id),status TEXT NOT NULL DEFAULT 'paused',active_ms INTEGER NOT NULL DEFAULT 0,active_since INTEGER,last_seen INTEGER,breaks_used INTEGER NOT NULL DEFAULT 0,break_until INTEGER,pause_reason TEXT NOT NULL DEFAULT 'Ready to start',interruptions INTEGER NOT NULL DEFAULT 0,client_id TEXT,revision INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS exams(id TEXT PRIMARY KEY,title TEXT NOT NULL,questions TEXT NOT NULL,created_by TEXT REFERENCES users(id),created_at INTEGER NOT NULL,published INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS attempt_exams(attempt_id TEXT PRIMARY KEY REFERENCES attempts(id),exam_id TEXT NOT NULL REFERENCES exams(id));
CREATE INDEX IF NOT EXISTS attempts_by_exam ON attempt_exams(exam_id,attempt_id);

CREATE TABLE IF NOT EXISTS exam_sections(exam_id TEXT PRIMARY KEY REFERENCES exams(id),section TEXT NOT NULL,source_title TEXT NOT NULL DEFAULT '');
