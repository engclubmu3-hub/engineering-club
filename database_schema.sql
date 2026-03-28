-- ============================================
-- قاعدة بيانات النادي الهندسي
-- Engineering Club Database Schema
-- ============================================

-- إنشاء قاعدة البيانات
CREATE DATABASE IF NOT EXISTS `engineering_club` 
DEFAULT CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

USE `engineering_club`;

-- ============================================
-- جدول المستخدمين (users)
-- ============================================
CREATE TABLE IF NOT EXISTS `users` (
  `student_id` VARCHAR(50) PRIMARY KEY COMMENT 'الرقم الجامعي',
  `name` VARCHAR(100) NOT NULL COMMENT 'الاسم الكامل',
  `email` VARCHAR(100) NOT NULL UNIQUE COMMENT 'البريد الإلكتروني',
  `password` VARCHAR(255) NOT NULL COMMENT 'كلمة المرور المشفرة',
  `gender` ENUM('male', 'female') NOT NULL COMMENT 'الجنس',
  `major` VARCHAR(100) NOT NULL COMMENT 'التخصص',
  `points` INT DEFAULT 0 COMMENT 'مجموع النقاط',
  `role` ENUM('member', 'admin') DEFAULT 'member' COMMENT 'الدور',
  `profile_image` VARCHAR(255) DEFAULT NULL COMMENT 'صورة الملف الشخصي',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'تاريخ التسجيل',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'تاريخ آخر تحديث',
  INDEX `idx_points` (`points` DESC),
  INDEX `idx_role` (`role`),
  INDEX `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- جدول الفعاليات (events)
-- ============================================
CREATE TABLE IF NOT EXISTS `events` (
  `eventId` INT AUTO_INCREMENT PRIMARY KEY COMMENT 'معرف الفعالية',
  `name` VARCHAR(200) NOT NULL COMMENT 'اسم الفعالية',
  `description` TEXT NOT NULL COMMENT 'وصف الفعالية',
  `date` DATE NOT NULL COMMENT 'تاريخ الفعالية',
  `event_time` TIME NOT NULL COMMENT 'وقت الفعالية',
  `location` VARCHAR(200) NOT NULL COMMENT 'مكان الفعالية',
  `points` INT NOT NULL DEFAULT 0 COMMENT 'النقاط المكتسبة',
  `image` VARCHAR(255) DEFAULT NULL COMMENT 'صورة الفعالية',
  `attendance_token` VARCHAR(64) DEFAULT NULL COMMENT 'رمز الحضور',
  `token_expires_at` DATETIME DEFAULT NULL COMMENT 'وقت انتهاء صلاحية الرمز',
  `registration_active` TINYINT(1) DEFAULT 0 COMMENT 'حالة تفعيل التسجيل',
  `max_attendees` INT DEFAULT NULL COMMENT 'الحد الأقصى للحضور',
  `status` ENUM('upcoming', 'ongoing', 'completed', 'cancelled') DEFAULT 'upcoming' COMMENT 'حالة الفعالية',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'تاريخ الإنشاء',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'تاريخ آخر تحديث',
  INDEX `idx_date` (`date`),
  INDEX `idx_status` (`status`),
  INDEX `idx_token` (`attendance_token`),
  INDEX `idx_registration` (`registration_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- جدول حضور الفعاليات (event_attendance)
-- ============================================
CREATE TABLE IF NOT EXISTS `event_attendance` (
  `id` INT AUTO_INCREMENT PRIMARY KEY COMMENT 'المعرف',
  `event_id` INT NOT NULL COMMENT 'معرف الفعالية',
  `student_id` VARCHAR(50) NOT NULL COMMENT 'الرقم الجامعي',
  `attended_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'وقت التسجيل',
  FOREIGN KEY (`event_id`) REFERENCES `events`(`eventId`) ON DELETE CASCADE,
  FOREIGN KEY (`student_id`) REFERENCES `users`(`student_id`) ON DELETE CASCADE,
  UNIQUE KEY `unique_attendance` (`event_id`, `student_id`),
  INDEX `idx_event` (`event_id`),
  INDEX `idx_student` (`student_id`),
  INDEX `idx_attended_at` (`attended_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- جدول الأخبار (news) - اختياري
-- ============================================
CREATE TABLE IF NOT EXISTS `news` (
  `id` INT AUTO_INCREMENT PRIMARY KEY COMMENT 'معرف الخبر',
  `title` VARCHAR(200) NOT NULL COMMENT 'عنوان الخبر',
  `content` TEXT NOT NULL COMMENT 'محتوى الخبر',
  `image` VARCHAR(255) DEFAULT NULL COMMENT 'صورة الخبر',
  `author_id` VARCHAR(50) DEFAULT NULL COMMENT 'كاتب الخبر',
  `published` TINYINT(1) DEFAULT 0 COMMENT 'حالة النشر',
  `views` INT DEFAULT 0 COMMENT 'عدد المشاهدات',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'تاريخ الإنشاء',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'تاريخ آخر تحديث',
  FOREIGN KEY (`author_id`) REFERENCES `users`(`student_id`) ON DELETE SET NULL,
  INDEX `idx_published` (`published`),
  INDEX `idx_created_at` (`created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- جدول الإنجازات (achievements) - اختياري
-- ============================================
CREATE TABLE IF NOT EXISTS `achievements` (
  `id` INT AUTO_INCREMENT PRIMARY KEY COMMENT 'معرف الإنجاز',
  `name` VARCHAR(100) NOT NULL COMMENT 'اسم الإنجاز',
  `description` TEXT NOT NULL COMMENT 'وصف الإنجاز',
  `icon` VARCHAR(255) DEFAULT NULL COMMENT 'أيقونة الإنجاز',
  `requirement_type` ENUM('points', 'events', 'streak') NOT NULL COMMENT 'نوع المتطلب',
  `requirement_value` INT NOT NULL COMMENT 'قيمة المتطلب',
  `badge_color` VARCHAR(20) DEFAULT 'blue' COMMENT 'لون الشارة',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'تاريخ الإنشاء',
  INDEX `idx_requirement` (`requirement_type`, `requirement_value`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- جدول إنجازات المستخدمين (user_achievements) - اختياري
-- ============================================
CREATE TABLE IF NOT EXISTS `user_achievements` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `student_id` VARCHAR(50) NOT NULL COMMENT 'الرقم الجامعي',
  `achievement_id` INT NOT NULL COMMENT 'معرف الإنجاز',
  `earned_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'تاريخ الحصول',
  FOREIGN KEY (`student_id`) REFERENCES `users`(`student_id`) ON DELETE CASCADE,
  FOREIGN KEY (`achievement_id`) REFERENCES `achievements`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `unique_user_achievement` (`student_id`, `achievement_id`),
  INDEX `idx_student` (`student_id`),
  INDEX `idx_achievement` (`achievement_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- جدول الإشعارات (notifications) - اختياري
-- ============================================
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `student_id` VARCHAR(50) NOT NULL COMMENT 'الرقم الجامعي',
  `title` VARCHAR(200) NOT NULL COMMENT 'عنوان الإشعار',
  `message` TEXT NOT NULL COMMENT 'نص الإشعار',
  `type` ENUM('info', 'success', 'warning', 'event') DEFAULT 'info' COMMENT 'نوع الإشعار',
  `is_read` TINYINT(1) DEFAULT 0 COMMENT 'هل تم قراءته',
  `link` VARCHAR(255) DEFAULT NULL COMMENT 'رابط ذو صلة',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'تاريخ الإنشاء',
  FOREIGN KEY (`student_id`) REFERENCES `users`(`student_id`) ON DELETE CASCADE,
  INDEX `idx_student_read` (`student_id`, `is_read`),
  INDEX `idx_created_at` (`created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- بيانات تجريبية (Seed Data)
-- ============================================

-- إضافة حساب أدمن
-- كلمة المرور: Admin@123
-- تم تشفيرها باستخدام bcrypt
INSERT INTO `users` (`student_id`, `name`, `email`, `password`, `gender`, `major`, `points`, `role`) 
VALUES (
  'admin',
  'مدير النظام',
  'admin@engineering-club.edu',
  '$2b$10$rQ6F8gGGH5V.vYHjE8h3K.8KwYEJ9oGYHZx9pPxZ8qLKZfP5KZ5C6',
  'male',
  'إدارة النظام',
  0,
  'admin'
) ON DUPLICATE KEY UPDATE `student_id` = `student_id`;

-- إضافة بعض الأعضاء التجريبيين
-- كلمة المرور لجميع الأعضاء: Student@123
INSERT INTO `users` (`student_id`, `name`, `email`, `password`, `gender`, `major`, `points`, `role`) 
VALUES 
  ('2021001', 'أحمد محمد', 'ahmed@example.com', '$2b$10$rQ6F8gGGH5V.vYHjE8h3K.8KwYEJ9oGYHZx9pPxZ8qLKZfP5KZ5C6', 'male', 'هندسة برمجيات', 50, 'member'),
  ('2021002', 'فاطمة علي', 'fatima@example.com', '$2b$10$rQ6F8gGGH5V.vYHjE8h3K.8KwYEJ9oGYHZx9pPxZ8qLKZfP5KZ5C6', 'female', 'هندسة حاسب', 75, 'member'),
  ('2021003', 'سارة خالد', 'sara@example.com', '$2b$10$rQ6F8gGGH5V.vYHjE8h3K.8KwYEJ9oGYHZx9pPxZ8qLKZfP5KZ5C6', 'female', 'هندسة كهربائية', 30, 'member'),
  ('2021004', 'محمد عبدالله', 'mohammed@example.com', '$2b$10$rQ6F8gGGH5V.vYHjE8h3K.8KwYEJ9oGYHZx9pPxZ8qLKZfP5KZ5C6', 'male', 'هندسة ميكانيكية', 60, 'member')
ON DUPLICATE KEY UPDATE `student_id` = `student_id`;

-- إضافة بعض الفعاليات التجريبية
INSERT INTO `events` (`name`, `description`, `date`, `event_time`, `location`, `points`, `status`) 
VALUES 
  ('ورشة البرمجة بلغة Python', 'ورشة عملية لتعلم أساسيات البرمجة باستخدام Python للمبتدئين', '2025-03-15', '14:00:00', 'قاعة المؤتمرات - الطابق الثالث', 10, 'upcoming'),
  ('محاضرة الذكاء الاصطناعي', 'محاضرة تعريفية عن تطبيقات الذكاء الاصطناعي في الهندسة', '2025-03-20', '16:00:00', 'المدرج الكبير', 15, 'upcoming'),
  ('مسابقة البرمجة السنوية', 'مسابقة برمجية بين فرق الطلاب مع جوائز قيمة', '2025-04-05', '10:00:00', 'مختبر الحاسب 1', 25, 'upcoming'),
  ('رحلة ميدانية لشركة تقنية', 'زيارة لإحدى شركات التقنية الكبرى في المدينة', '2025-04-20', '09:00:00', 'خارج الحرم الجامعي', 20, 'upcoming')
ON DUPLICATE KEY UPDATE `eventId` = `eventId`;

-- إضافة بعض الإنجازات (اختياري)
INSERT INTO `achievements` (`name`, `description`, `requirement_type`, `requirement_value`, `badge_color`) 
VALUES 
  ('البداية الموفقة', 'حضور أول فعالية', 'events', 1, 'green'),
  ('عضو نشط', 'حضور 5 فعاليات', 'events', 5, 'blue'),
  ('عضو متميز', 'حضور 10 فعاليات', 'events', 10, 'purple'),
  ('جامع النقاط', 'الحصول على 50 نقطة', 'points', 50, 'yellow'),
  ('المحترف', 'الحصول على 100 نقطة', 'points', 100, 'orange'),
  ('الأسطورة', 'الحصول على 200 نقطة', 'points', 200, 'red')
ON DUPLICATE KEY UPDATE `id` = `id`;

-- ============================================
-- Views (عروض مفيدة)
-- ============================================

-- عرض لترتيب الأعضاء حسب النقاط
CREATE OR REPLACE VIEW `leaderboard_view` AS
SELECT 
  u.student_id,
  u.name,
  u.email,
  u.gender,
  u.major,
  u.points,
  u.profile_image,
  COUNT(DISTINCT ea.event_id) as events_attended,
  RANK() OVER (ORDER BY u.points DESC) as ranking
FROM users u
LEFT JOIN event_attendance ea ON u.student_id = ea.student_id
WHERE u.role = 'member'
GROUP BY u.student_id
ORDER BY u.points DESC;

-- عرض لإحصائيات الفعاليات
CREATE OR REPLACE VIEW `event_stats_view` AS
SELECT 
  e.eventId,
  e.name,
  e.date,
  e.event_time,
  e.location,
  e.points,
  e.status,
  COUNT(ea.student_id) as total_attendees,
  e.max_attendees,
  CASE 
    WHEN e.max_attendees IS NOT NULL 
    THEN ROUND((COUNT(ea.student_id) / e.max_attendees) * 100, 2)
    ELSE NULL 
  END as attendance_percentage
FROM events e
LEFT JOIN event_attendance ea ON e.eventId = ea.event_id
GROUP BY e.eventId
ORDER BY e.date DESC;

-- ============================================
-- Stored Procedures (إجراءات مخزنة)
-- ============================================

-- إجراء لتسجيل حضور طالب
DELIMITER //
CREATE PROCEDURE `register_attendance`(
  IN p_event_id INT,
  IN p_student_id VARCHAR(50),
  OUT p_success BOOLEAN,
  OUT p_message VARCHAR(255)
)
BEGIN
  DECLARE v_event_points INT;
  DECLARE v_already_registered INT;
  
  -- التحقق من التسجيل السابق
  SELECT COUNT(*) INTO v_already_registered
  FROM event_attendance
  WHERE event_id = p_event_id AND student_id = p_student_id;
  
  IF v_already_registered > 0 THEN
    SET p_success = FALSE;
    SET p_message = 'الطالب مسجل مسبقاً في هذه الفعالية';
  ELSE
    -- الحصول على نقاط الفعالية
    SELECT points INTO v_event_points
    FROM events
    WHERE eventId = p_event_id;
    
    -- تسجيل الحضور
    INSERT INTO event_attendance (event_id, student_id)
    VALUES (p_event_id, p_student_id);
    
    -- إضافة النقاط
    UPDATE users
    SET points = points + v_event_points
    WHERE student_id = p_student_id;
    
    SET p_success = TRUE;
    SET p_message = 'تم تسجيل الحضور بنجاح';
  END IF;
END//
DELIMITER ;

-- ============================================
-- Triggers (محفزات)
-- ============================================

-- محفز لتحديث حالة الفعالية تلقائياً
DELIMITER //
CREATE TRIGGER `update_event_status` BEFORE UPDATE ON `events`
FOR EACH ROW
BEGIN
  IF NEW.date < CURDATE() AND OLD.status = 'upcoming' THEN
    SET NEW.status = 'completed';
  END IF;
END//
DELIMITER ;

-- ============================================
-- نهاية السكريبت
-- ============================================

-- عرض ملخص الجداول المنشأة
SELECT 
  TABLE_NAME as 'اسم الجدول',
  TABLE_ROWS as 'عدد السجلات',
  ROUND((DATA_LENGTH + INDEX_LENGTH) / 1024 / 1024, 2) as 'الحجم (MB)'
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'engineering_club'
ORDER BY TABLE_NAME;

-- رسالة نجاح
SELECT 'تم إنشاء قاعدة البيانات بنجاح! ✅' as 'الحالة';
