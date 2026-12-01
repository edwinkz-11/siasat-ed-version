-- DATA DUMMY. Jalankan SESUDAH: npm run db:migrate && npm run db:seed  (sekali saja)
-- PostgreSQL: psql -U postgres -d siasat -f docs/dummy_data.sql
-- MySQL     : mysql -u root -p siasat < docs/dummy_data.sql
-- 20 mahasiswa (NIM 672025101 sampai 672025120), kata sandi: password123
-- Nomor urut genap lunas lewat VA, ganjil belum lunas.
BEGIN;

-- 672025101
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025101','672025101@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025101', p.id, a.id, l.id, 'Eka Putri Lestari', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025101' AND l.code='D003';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025101'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025101'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-101', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-101';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-101';

-- 672025102
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025102','672025102@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025102', p.id, a.id, l.id, 'Fajar Ramadhan', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025102' AND l.code='D001';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025102'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025102'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-102', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-102';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-102';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000102',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-102';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-102' FROM virtual_accounts WHERE va_number='8808000000000102';

-- 672025103
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025103','672025103@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025103', p.id, a.id, l.id, 'Gita Anjelina', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025103' AND l.code='D002';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025103'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025103'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-103', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-103';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-103';

-- 672025104
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025104','672025104@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025104', p.id, a.id, l.id, 'Hendra O''Brien', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025104' AND l.code='D003';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025104'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025104'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-104', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-104';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-104';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000104',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-104';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-104' FROM virtual_accounts WHERE va_number='8808000000000104';

-- 672025105
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025105','672025105@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025105', p.id, a.id, l.id, 'Indah Permatasari', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025105' AND l.code='D001';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025105'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025105'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-105', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-105';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-105';

-- 672025106
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025106','672025106@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025106', p.id, a.id, l.id, 'Joko Susilo', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025106' AND l.code='D002';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025106'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025106'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-106', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-106';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-106';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000106',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-106';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-106' FROM virtual_accounts WHERE va_number='8808000000000106';

-- 672025107
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025107','672025107@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025107', p.id, a.id, l.id, 'Kartika Sari Dewi', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025107' AND l.code='D003';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025107'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025107'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-107', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-107';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-107';

-- 672025108
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025108','672025108@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025108', p.id, a.id, l.id, 'Lukas Siahaan', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025108' AND l.code='D001';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025108'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025108'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-108', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-108';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-108';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000108',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-108';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-108' FROM virtual_accounts WHERE va_number='8808000000000108';

-- 672025109
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025109','672025109@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025109', p.id, a.id, l.id, 'Maya Anggraini', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025109' AND l.code='D002';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025109'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025109'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-109', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-109';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-109';

-- 672025110
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025110','672025110@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025110', p.id, a.id, l.id, 'Nico Hutapea', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025110' AND l.code='D003';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025110'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025110'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-110', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-110';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-110';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000110',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-110';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-110' FROM virtual_accounts WHERE va_number='8808000000000110';

-- 672025111
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025111','672025111@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025111', p.id, a.id, l.id, 'Oktaviani Natalia Kusumawardhani Prawirodiningrat', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025111' AND l.code='D001';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025111'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025111'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-111', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-111';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-111';

-- 672025112
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025112','672025112@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025112', p.id, a.id, l.id, 'Putu Gede Mahendra', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025112' AND l.code='D002';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025112'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025112'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-112', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-112';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-112';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000112',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-112';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-112' FROM virtual_accounts WHERE va_number='8808000000000112';

-- 672025113
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025113','672025113@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025113', p.id, a.id, l.id, 'Qory Amalia', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025113' AND l.code='D003';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025113'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025113'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-113', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-113';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-113';

-- 672025114
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025114','672025114@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025114', p.id, a.id, l.id, 'Rizky Maulana', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025114' AND l.code='D001';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025114'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025114'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-114', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-114';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-114';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000114',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-114';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-114' FROM virtual_accounts WHERE va_number='8808000000000114';

-- 672025115
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025115','672025115@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025115', p.id, a.id, l.id, 'Sinta <b>Uji</b> HTML', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025115' AND l.code='D002';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025115'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025115'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-115', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-115';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-115';

-- 672025116
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025116','672025116@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025116', p.id, a.id, l.id, 'Teguh Prasetyo', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025116' AND l.code='D003';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025116'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025116'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-116', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-116';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-116';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000116',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-116';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-116' FROM virtual_accounts WHERE va_number='8808000000000116';

-- 672025117
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025117','672025117@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025117', p.id, a.id, l.id, 'Ulfa Hidayah', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025117' AND l.code='D001';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025117'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025117'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-117', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-117';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-117';

-- 672025118
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025118','672025118@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025118', p.id, a.id, l.id, 'Vina Melati', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025118' AND l.code='D002';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025118'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025118'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-118', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-118';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-118';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000118',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-118';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-118' FROM virtual_accounts WHERE va_number='8808000000000118';

-- 672025119
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025119','672025119@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025119', p.id, a.id, l.id, 'Wahyu Nugroho', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025119' AND l.code='D003';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025119'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025119'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-119', 'REGISTRATION', CURRENT_DATE, 2650000, 'UNPAID', NULL;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-119';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-119';

-- 672025120
INSERT INTO accounts (username,email,password_hash,role) VALUES ('672025120','672025120@student.siasat.test','$2b$10$kRt2lXFvPh51.XGbl9F2P.RDVA.Venj/v36QA8QHKdnpRCITqQNBq','STUDENT');
INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025120', p.id, a.id, l.id, 'Yosua Pardede', 2025, 'ACTIVE' FROM study_programs p, accounts a, lecturers l WHERE p.code='672' AND a.username='672025120' AND l.code='D001';
INSERT INTO reregistrations (student_id,academic_period_id,semester_number,max_credits,status,registered_at) SELECT (SELECT id FROM students WHERE nim='672025120'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 3, 21, 'COMPLETED', CURRENT_TIMESTAMP;
INSERT INTO invoices (student_id,academic_period_id,invoice_number,invoice_type,due_date,total_amount,status,paid_at) SELECT (SELECT id FROM students WHERE nim='672025120'), (SELECT id FROM academic_periods WHERE is_active = TRUE), 'INV-DUMMY-120', 'REGISTRATION', CURRENT_DATE, 2650000, 'PAID', CURRENT_TIMESTAMP;
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'SPP / BPP',2500000 FROM invoices WHERE invoice_number='INV-DUMMY-120';
INSERT INTO invoice_items (invoice_id,component_name,amount) SELECT id,'Layanan kemahasiswaan',150000 FROM invoices WHERE invoice_number='INV-DUMMY-120';
INSERT INTO virtual_accounts (invoice_id,va_number,amount,expired_at,status) SELECT id,'8808000000000120',2650000,CURRENT_TIMESTAMP,'PAID' FROM invoices WHERE invoice_number='INV-DUMMY-120';
INSERT INTO payments (virtual_account_id,paid_at,amount,channel,bank_reference) SELECT id,CURRENT_TIMESTAMP,2650000,'ATM','REF-DUMMY-120' FROM virtual_accounts WHERE va_number='8808000000000120';
COMMIT;

-- Periksa hasil: total 53.000.000, lunas 26.500.000
SELECT status, COUNT(*) AS jumlah, SUM(total_amount) AS total FROM invoices WHERE invoice_number LIKE 'INV-DUMMY-%' GROUP BY status;

-- Harus ditolak (NIM duplikat). Hapus tanda komentar untuk mencoba.
-- INSERT INTO students (nim,study_program_id,account_id,advisor_id,name,intake_year,academic_status) SELECT '672025101',study_program_id,account_id,advisor_id,'Dobel',2025,'ACTIVE' FROM students WHERE nim='672025101';

-- Cari bentrok DOSEN pada data lama (hasil kosong berarti bersih)
SELECT l.name, a.class_id AS kelas_1, b.class_id AS kelas_2, a.day_of_week FROM class_schedules a
JOIN class_schedules b ON b.id > a.id AND b.day_of_week = a.day_of_week AND a.start_time < b.end_time AND b.start_time < a.end_time
JOIN classes ka ON ka.id = a.class_id JOIN classes kb ON kb.id = b.class_id AND kb.academic_period_id = ka.academic_period_id
JOIN class_lecturers x ON x.class_id = a.class_id JOIN class_lecturers y ON y.class_id = b.class_id AND y.lecturer_id = x.lecturer_id
JOIN lecturers l ON l.id = x.lecturer_id;
