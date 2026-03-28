const express = require('express');
const path = require('path');
const session = require('express-session');
const mysql = require('mysql2');
const bcrypt = require('bcrypt');
const multer = require('multer');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const port = 3000;

//اعدادات القاعدة 
const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '', 
    database: 'engineering_club',
    port: 3306,
    waitForConnections: true,
    connectionLimit: 10
});

const pool = db.promise();

// اختبار الاتصال
db.getConnection((err, conn) => {
    if (err) console.error(" خطأ في الاتصال بالقاعدة:", err.message);
    else {
        console.log("✅ متصل بنجاح بـ phpMyAdmin (engineering_club)");
        conn.release();
    }
});

// اعدادات الصور
const uploadDir = path.join(__dirname, 'public/images/team/');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// الوسائط
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
    secret: 'secret_key_123',
    resave: true,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 24 }
}));

//(EJS Locals)
app.use((req, res, next) => {
    res.locals.isLoggedIn = !!req.session.isLoggedIn;
    res.locals.userId = req.session.userId || null;
    res.locals.userRole = req.session.userRole || 'guest';
    res.locals.isAdmin = req.session.userRole === 'admin';
    next();
});

// General Routes

app.get('/', (req, res) => res.render('index', { pageTitle: 'الرئيسية', currentPage: 'home' }));

app.get('/login', (req, res) => res.render('login', { pageTitle: 'تسجيل الدخول', currentPage: 'login', error: null }));

// صفحة التسجيل
app.get('/register', (req, res) => {
    res.render('register', { 
        pageTitle: 'التسجيل', 
        currentPage: 'register', 
        error: null 
    });
});

// معالجة التسجيل
app.post('/register', async (req, res) => {
    const { student_id, name, email, password, gender, major } = req.body;
    
    try {
        // التحقق من أن الرقم الجامعي غير مسجل مسبقاً
        const [existing] = await pool.query('SELECT * FROM users WHERE student_id = ?', [student_id]);
        if (existing.length > 0) {
            return res.render('register', { 
                pageTitle: 'التسجيل', 
                currentPage: 'register',
                error: 'الرقم الجامعي مسجل مسبقاً' 
            });
        }
        
        // تشفير كلمة المرور
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // إضافة العضو الجديد مع الجنس والتخصص
        await pool.query(
            'INSERT INTO users (student_id, name, email, gender, major, password, points, role) VALUES (?, ?, ?, ?, ?, ?, 0, "member")',
            [student_id, name, email, gender, major, hashedPassword]
        );
        
        // تسجيل الدخول تلقائياً
        req.session.userId = student_id;
        req.session.isLoggedIn = true;
        req.session.userRole = 'member';
        
        req.session.save(() => res.redirect('/profile'));
    } catch (err) {
        console.error(err);
        res.render('register', { 
            pageTitle: 'التسجيل', 
            currentPage: 'register',
            error: 'حدث خطأ، حاول مرة أخرى' 
        });
    }
});

app.post('/login', async (req, res) => {
    const { student_id, password } = req.body;
    
    // تسجيل دخول الأدمن اليدوي
    if (student_id === 'admin' && password === 'admin') {
        req.session.userId = 'admin';
        req.session.isLoggedIn = true;
        req.session.userRole = 'admin';
        return req.session.save(() => res.redirect('/admin/dashboard'));
    }

    try {
        const [results] = await pool.query('SELECT * FROM users WHERE student_id = ?', [student_id]);
        if (results.length === 0) return res.render('login', { pageTitle: 'تسجيل الدخول', currentPage: 'login', error: 'الرقم الجامعي غير مسجل.' });
        
        const isMatch = await bcrypt.compare(password, results[0].password);
        if (isMatch) {
            req.session.userId = results[0].student_id;
            req.session.isLoggedIn = true;
            req.session.userRole = results[0].role || 'member';
            return req.session.save(() => res.redirect('/profile'));
        }
        res.render('login', { pageTitle: 'تسجيل الدخول', currentPage: 'login', error: 'كلمة المرور غير صحيحة.' });
    } catch (err) { res.status(500).send('خطأ في السيرفر'); }
});

app.get('/profile', async (req, res) => {
    if (!req.session.isLoggedIn) return res.redirect('/login');
    try {
        const [results] = await pool.query('SELECT * FROM users WHERE student_id = ?', [req.session.userId]);
        const user = results[0] || {};
        
        //  الفعاليات الي حضرها الطالب
        const [attendedEvents] = await pool.query(`
            SELECT e.eventId, e.name, e.date, e.event_time, e.points, e.location, ea.attended_at
            FROM event_attendance ea
            JOIN events e ON ea.event_id = e.eventId
            WHERE ea.student_id = ?
            ORDER BY ea.attended_at DESC
        `, [req.session.userId]);
        
        // حساب الترتيب
        const [ranking] = await pool.query(`
            SELECT COUNT(*) + 1 as rank
            FROM users
            WHERE points > ?
        `, [user.points || 0]);
        
        res.render('profile', { 
            pageTitle: 'ملفي الشخصي', 
            currentPage: 'profile', 
            user: user,
            attendedEvents: attendedEvents,
            userRank: ranking[0].rank,
            isMember: user.role === 'member',
            isAdmin: user.role === 'admin'
        });
    } catch (err) { 
        console.error(err);
        res.redirect('/login'); 
    }
});

//  تعديل الملف الشخصي
app.get('/profile/edit', async (req, res) => {
    if (!req.session.isLoggedIn) return res.redirect('/login');
    try {
        const [results] = await pool.query('SELECT * FROM users WHERE student_id = ?', [req.session.userId]);
        res.render('profile_edit', { 
            pageTitle: 'تعديل الملف الشخصي', 
            currentPage: 'profile', 
            user: results[0] || {},
            message: null 
        });
    } catch (err) { res.redirect('/login'); }
});

// معالجة تعديل الملف الشخصي
app.post('/profile/update', async (req, res) => {
    if (!req.session.isLoggedIn) return res.redirect('/login');
    
    const { name, email } = req.body;
    const studentId = req.session.userId;
    
    try {
        await pool.query(
            'UPDATE users SET name = ?, email = ? WHERE student_id = ?',
            [name, email, studentId]
        );
        
        res.redirect('/profile');
    } catch (err) {
        console.error(err);
        const [results] = await pool.query('SELECT * FROM users WHERE student_id = ?', [studentId]);
        res.render('profile_edit', { 
            pageTitle: 'تعديل الملف الشخصي', 
            currentPage: 'profile', 
            user: results[0] || {},
            message: 'حدث خطأ في التحديث' 
        });
    }
});

app.get('/about', async (req, res) => {
    try {
        const [teamData] = await pool.query('SELECT * FROM club_team ORDER BY id DESC');
        res.render('about', { 
            team: teamData,
            pageTitle: 'من نحن', 
            currentPage: 'about' 
        });
    } catch (err) {
        res.render('about', { team: [], pageTitle: 'من نحن', currentPage: 'about' });
    }
});

// صفحة الإرشادات
app.get('/guidelines', (req, res) => {
    res.render('guidelines', { 
        pageTitle: 'الإرشادات والقوانين', 
        currentPage: 'guidelines' 
    });
});

// صفحة التواصل
app.get('/contact', (req, res) => {
    res.render('contact', { 
        pageTitle: 'تواصل معنا', 
        currentPage: 'contact',
        message: null 
    });
});

// معالجة نموذج التواصل
app.post('/contact', async (req, res) => {
    const { name, email, subject, message } = req.body;
    
    try {
        
        
        console.log('رسالة جديدة:', { name, email, subject, message });
        
        res.render('contact', { 
            pageTitle: 'تواصل معنا', 
            currentPage: 'contact',
            message: 'تم إرسال رسالتك بنجاح! سنتواصل معك قريباً.' 
        });
    } catch (err) {
        console.error(err);
        res.render('contact', { 
            pageTitle: 'تواصل معنا', 
            currentPage: 'contact',
            message: 'حدث خطأ، حاول مرة أخرى.' 
        });
    }
});

// صفحة الأخبار
app.get('/news', (req, res) => {
    res.render('news', { 
        pageTitle: 'أخبار النادي', 
        currentPage: 'news'
    });
});

//Admin Dashboard

// صفحة Debug للتشخيص
app.get('/admin/debug', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/login');

    try {
        const [eventsRaw] = await pool.query('SELECT * FROM events ORDER BY date DESC');
        const events = eventsRaw.map(event => ({
            ...event,
            id: event.eventId
        }));

        res.render('debug_admin', {
            events: events,
            pageTitle: 'التشخيص',
            currentPage: 'admin'
        });
    } catch (err) {
        console.error(err);
        res.send('خطأ: ' + err.message);
    }
});

app.get('/admin/dashboard', async (req, res) => {
    // التحقق من صلاحيات الأدمن
    if (req.session.userRole !== 'admin') {
        return res.redirect('/login');
    }

    try {
        const [totalUsersRows] = await pool.query('SELECT COUNT(*) as count FROM users');
        const [totalEventsRows] = await pool.query('SELECT COUNT(*) as count FROM events');
        const [topU] = await pool.query('SELECT student_id, name, points FROM users ORDER BY points DESC LIMIT 5');
        
        // جلب الفعاليات - استخدام eventId وتحويله لـ id
        const [eventsRaw] = await pool.query(`
            SELECT eventId, name, date, event_time, points, 
                   COALESCE(location, 'غير محدد') as location, 
                   COALESCE(description, 'لا يوجد وصف') as description,
                   attendance_token, token_expires_at, 
                   COALESCE(registration_active, 0) as registration_active
            FROM events 
            ORDER BY date DESC, event_time DESC
        `);
        
        // تحويل eventId إلى id بشكل صريح
        const events = eventsRaw.map(event => ({
            ...event,
            id: event.eventId,
            eventId: event.eventId // الاحتفاظ بـ eventId أيضاً
        }));
        
        // تشخيص
        console.log('📊 عدد الفعاليات:', events.length);
        if (events.length > 0) {
            console.log('📝 أول فعالية:', {
                eventId: events[0].eventId,
                id: events[0].id,
                name: events[0].name,
                date: events[0].date,
                time: events[0].event_time
            });
        }
        
        const [team] = await pool.query('SELECT * FROM club_team ORDER BY id DESC');
        const [currentUser] = await pool.query('SELECT * FROM users WHERE student_id = ?', [req.session.userId]);

        res.render('admin', {
            totalUsers: totalUsersRows[0].count,
            totalEvents: totalEventsRows[0].count,
            averagePoints: 0,
            topUsers: topU,
            events: events,
            team: team,
            user: currentUser[0] || { student_id: 'admin' },
            pageTitle: 'لوحة التحكم',
            currentPage: 'admin'
        });
    } catch (err) {
        console.error('خطأ في لوحة التحكم:', err);
        res.status(500).send("خطأ في السيرفر: " + err.message);
    }
});

// إدارة الفعاليات
app.post('/admin/add-event', async (req, res) => {
    const { name, date, event_time, points, location, description, attendance_code } = req.body;
    
    try {
        if (!name || !date || !points) {
            return res.status(400).send("يرجى ملء جميع الحقول المطلوبة");
        }
        
        // إنشاء كود حضور إذا كان فارغاً
        let finalCode = attendance_code;
        if (!finalCode || finalCode.trim() === '') {
            const randomNum = Math.floor(1000 + Math.random() * 9000);
            finalCode = `ENG${randomNum}`;
        }
        
        await pool.query(
            'INSERT INTO events (name, date, event_time, points, location, description, attendance_code) VALUES (?, ?, ?, ?, ?, ?, ?)', 
            [name, date, event_time || '00:00:00', points, location || 'غير محدد', description || 'لا يوجد وصف', finalCode]
        );
        
        res.redirect('/admin/dashboard');
    } catch (err) { 
        console.error(err);
        res.status(500).send("خطأ في إضافة الفعالية: " + err.message); 
    }
});
// --- تسجيل الحضور باستخدام كود سري ---
app.post('/events/attend-with-code', async (req, res) => {
    // التحقق من تسجيل الدخول
    if (!req.session.isLoggedIn) {
        return res.json({ success: false, message: '❌ يجب تسجيل الدخول أولاً' });
    }

    const { eventId, code } = req.body;
    const studentId = req.session.userId;

    if (!eventId || !code) {
        return res.json({ success: false, message: '❌ يرجى إدخال الكود' });
    }

    try {
        console.log(`📝 محاولة تسجيل: الطالب ${studentId} في الفعالية ${eventId} بالكود ${code}`);

        // 1. التحقق من صحة الكود
        const [events] = await pool.query(
            'SELECT * FROM events WHERE eventId = ? AND attendance_code = ?',
            [eventId, code.toUpperCase()]
        );

        if (events.length === 0) {
            return res.json({ success: false, message: '❌ الكود غير صحيح لهذه الفعالية' });
        }

        const event = events[0];

        // 2. التحقق من عدم تسجيل الحضور مسبقاً
        const [existing] = await pool.query(
            'SELECT * FROM event_attendance WHERE event_id = ? AND student_id = ?',
            [eventId, studentId]
        );

        if (existing.length > 0) {
            return res.json({ success: false, message: '⚠️ لقد سجلت حضورك في هذه الفعالية مسبقاً' });
        }

        // 3. التحقق من أن الفعالية لم تنته (اختياري)
        const eventDate = new Date(event.date);
        const now = new Date();
        
        if (eventDate < now) {
            const [hours, minutes] = (event.event_time || '00:00').split(':');
            const eventDateTime = new Date(eventDate);
            eventDateTime.setHours(parseInt(hours), parseInt(minutes), 0);
            
            if (eventDateTime < now) {
                return res.json({ success: false, message: '⚠️ انتهت فعالية هذا الحدث' });
            }
        }

        // 4. تسجيل الحضور
        await pool.query(
            'INSERT INTO event_attendance (event_id, student_id) VALUES (?, ?)',
            [eventId, studentId]
        );

        // 5. إضافة النقاط
        await pool.query(
            'UPDATE users SET points = points + ? WHERE student_id = ?',
            [event.points, studentId]
        );

        // 6. جلب النقاط الجديدة
        const [userPoints] = await pool.query(
            'SELECT points FROM users WHERE student_id = ?',
            [studentId]
        );

        console.log(`✅ نجاح: تم إضافة ${event.points} نقطة للطالب ${studentId}`);

        res.json({ 
            success: true, 
            message: `🎉 تم تسجيل حضورك بنجاح!\n📌 الفعالية: ${event.name}\n⭐ حصلت على ${event.points} نقطة\n🏆 مجموع نقاطك الآن: ${userPoints[0].points} نقطة`,
            points: event.points,
            totalPoints: userPoints[0].points
        });

    } catch (err) {
        console.error('❌ خطأ في تسجيل الحضور:', err);
        res.json({ success: false, message: '❌ حدث خطأ في السيرفر: ' + err.message });
    }
});
app.post('/admin/delete-event/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM events WHERE eventId = ?', [req.params.id]);
        res.redirect('/admin/dashboard');
    } catch (err) { res.status(500).send("خطأ في حذف الفعالية"); }
});

// أرشفة فعالية
app.post('/admin/archive-event/:id', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/login');
    try {
        await pool.query('UPDATE events SET archived = 1 WHERE eventId = ?', [req.params.id]);
        res.redirect('/admin/dashboard');
    } catch (err) { 
        console.error(err);
        res.status(500).send("خطأ في الأرشفة"); 
    }
});

// إلغاء أرشفة فعالية
app.post('/admin/unarchive-event/:id', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/login');
    try {
        await pool.query('UPDATE events SET archived = 0 WHERE eventId = ?', [req.params.id]);
        res.redirect('/admin/dashboard');
    } catch (err) { 
        console.error(err);
        res.status(500).send("خطأ في إلغاء الأرشفة"); 
    }
});

// فتح التسجيل (بدون تايمر)
app.post('/admin/open-registration/:id', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/login');
    try {
        await pool.query('UPDATE events SET registration_active = 1 WHERE eventId = ?', [req.params.id]);
        res.json({ success: true, message: 'تم فتح التسجيل' });
    } catch (err) { 
        console.error(err);
        res.json({ success: false, message: err.message }); 
    }
});

// إغلاق التسجيل
app.post('/admin/close-registration/:id', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/login');
    try {
        await pool.query('UPDATE events SET registration_active = 0 WHERE eventId = ?', [req.params.id]);
        res.json({ success: true, message: 'تم إغلاق التسجيل' });
    } catch (err) { 
        console.error(err);
        res.json({ success: false, message: err.message }); 
    }
});

// إدارة المستخدمين
app.get('/admin/users/edit/:id', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/login');
    try {
        const [rows] = await pool.query('SELECT * FROM users WHERE student_id = ?', [req.params.id]);
        res.render('admin_edit_user', { 
            user: rows[0], 
            pageTitle: 'تعديل العضو', 
            currentPage: 'admin' 
        });
    } catch (err) { res.redirect('/admin/dashboard'); }
});

app.post('/admin/update-user', async (req, res) => {
    const { student_id, name, email, points, role } = req.body;
    try {
        await pool.query('UPDATE users SET name=?, email=?, points=?, role=? WHERE student_id=?', 
        [name, email, points, role, student_id]);
        res.redirect('/admin/dashboard');
    } catch (err) { res.status(500).send("خطأ في تحديث بيانات العضو"); }
});

// إدارة الهيكل التنظيمي
app.post('/admin/add-team-member', upload.single('image_file'), async (req, res) => {
    const { member_name, member_role, category } = req.body;
    const imageUrl = req.file ? `/images/team/${req.file.filename}` : '/images/placeholder.jpg';

    try {
        await pool.query(
            'INSERT INTO club_team (member_name, member_role, category, image_url) VALUES (?, ?, ?, ?)', 
            [member_name, member_role, category, imageUrl]
        );
        res.redirect('/admin/dashboard');
    } catch (err) { res.status(500).send("خطأ في إضافة عضو الهيكل"); }
});

app.post('/admin/delete-team-member/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM club_team WHERE id = ?', [req.params.id]);
        res.redirect('/admin/dashboard');
    } catch (err) { res.status(500).send("خطأ في حذف العضو"); }
});

// --- 6. الفعاليات والنتائج ---

app.get('/events', async (req, res) => {
    try {
        const [all] = await pool.query(`
            SELECT eventId as id, name, date, event_time, points, location, description,
                   attendance_token, registration_active, token_expires_at, archived
            FROM events 
            WHERE archived = 0
            ORDER BY date DESC, event_time DESC
        `);
        
        const now = new Date();
        
        // فصل الفعاليات حسب التاريخ والوقت
        const upcomingEvents = all.filter(e => {
            const eventDate = new Date(e.date);
            
            // إذا كان التاريخ في المستقبل → فعالية قادمة
            if (eventDate.toDateString() > now.toDateString()) {
                return true;
            }
            
            // إذا كان نفس اليوم، نتحقق من الوقت
            if (eventDate.toDateString() === now.toDateString()) {
                if (e.event_time && e.event_time !== '00:00:00') {
                    const [hours, minutes] = e.event_time.split(':');
                    const eventDateTime = new Date(eventDate);
                    eventDateTime.setHours(parseInt(hours), parseInt(minutes), 0);
                    
                    // الفعالية قادمة إذا الوقت لم ينتهي بعد
                    return eventDateTime > now;
                }
                // إذا ما فيه وقت محدد، نعتبرها قادمة
                return true;
            }
            
            return false;
        });
        
        const pastEvents = all.filter(e => !upcomingEvents.includes(e));
        
        res.render('events', { 
            pageTitle: 'الفعاليات', 
            currentPage: 'events',
            upcomingEvents: upcomingEvents,
            pastEvents: pastEvents,
            isLoggedIn: req.session.isLoggedIn || false,
            isAdmin: req.session.userRole === 'admin',
            userRole: req.session.userRole || 'guest'
        });
    } catch (err) { 
        console.error(err);
        res.status(500).send("خطأ في عرض الفعاليات"); 
    }
});
// --- تسجيل الحضور المباشر (من صفحة الفعاليات) ---
app.post('/events/attend/:eventId', async (req, res) => {
    // التحقق من تسجيل الدخول
    if (!req.session.isLoggedIn) {
        return res.json({ success: false, message: 'يجب تسجيل الدخول أولاً' });
    }

    const eventId = req.params.eventId;
    const studentId = req.session.userId;

    try {
        // 1. جلب معلومات الفعالية
        const [events] = await pool.query(
            'SELECT * FROM events WHERE eventId = ? AND archived = 0',
            [eventId]
        );

        if (events.length === 0) {
            return res.json({ success: false, message: 'الفعالية غير موجودة' });
        }

        const event = events[0];

        // 2. التحقق من أن الفعالية قائمة (ليست سابقة)
        const eventDate = new Date(event.date);
        const now = new Date();
        
        if (eventDate < now && event.event_time !== '00:00:00') {
            const [hours, minutes] = event.event_time.split(':');
            const eventDateTime = new Date(eventDate);
            eventDateTime.setHours(parseInt(hours), parseInt(minutes), 0);
            
            if (eventDateTime < now) {
                return res.json({ success: false, message: 'انتهت فعالية هذا الحدث' });
            }
        }

        // 3. التحقق من عدم تسجيل الحضور مسبقاً
        const [existing] = await pool.query(
            'SELECT * FROM event_attendance WHERE event_id = ? AND student_id = ?',
            [eventId, studentId]
        );

        if (existing.length > 0) {
            return res.json({ success: false, message: 'لقد سجلت حضورك في هذه الفعالية مسبقاً' });
        }

        // 4. تسجيل الحضور
        await pool.query(
            'INSERT INTO event_attendance (event_id, student_id) VALUES (?, ?)',
            [eventId, studentId]
        );

        // 5. إضافة النقاط
        await pool.query(
            'UPDATE users SET points = points + ? WHERE student_id = ?',
            [event.points, studentId]
        );

        // 6. إرجاع نجاح
        res.json({ 
            success: true, 
            message: `✅ تم تسجيل حضورك بنجاح! حصلت على ${event.points} نقطة.` 
        });

    } catch (err) {
        console.error('خطأ في تسجيل الحضور:', err);
        res.json({ success: false, message: 'حدث خطأ في السيرفر' });
    }
});
app.get('/leaderboard', async (req, res) => {
    try {
        const [users] = await pool.query('SELECT name, points FROM users ORDER BY points DESC LIMIT 10');
        res.render('leaderboard', { 
            pageTitle: 'لوحة الصدارة', 
            currentPage: 'leaderboard',
            leaderboard: users, 
            currentUserPoints: 0 
        });
    } catch (err) { res.status(500).send("خطأ في عرض لوحة الصدارة"); }
});

// --- 7. نظام تسجيل الحضور المحمي بـ QR Code ---

// تفعيل التسجيل لفعالية (الأدمن فقط)
app.post('/admin/event/:id/activate-registration', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.status(403).send('غير مصرح');

    const eventId = req.params.id;
    const { duration } = req.body;

    try {
        const attendanceToken = crypto.randomBytes(16).toString('hex');
        const expiresAt = new Date(Date.now() + (duration * 60 * 1000));

        await pool.query(
            'UPDATE events SET attendance_token = ?, token_expires_at = ?, registration_active = 1 WHERE eventId = ?',
            [attendanceToken, expiresAt, eventId]
        );

        res.json({
            success: true,
            token: attendanceToken,
            expiresAt: expiresAt,
            attendanceUrl: `/events/attend-with-token/${attendanceToken}`
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'خطأ في تفعيل التسجيل' });
    }
});

// إيقاف التسجيل لفعالية
app.post('/admin/event/:id/deactivate-registration', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.status(403).send('غير مصرح');

    try {
        await pool.query(
            'UPDATE events SET registration_active = 0, attendance_token = NULL, token_expires_at = NULL WHERE eventId = ?',
            [req.params.id]
        );
        res.json({ success: true, message: 'تم إيقاف التسجيل بنجاح' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'خطأ في إيقاف التسجيل' });
    }
});

// صفحة إدارة التسجيل (QR Code والتحكم بالتفعيل)
app.get('/admin/event/:id/manage-registration', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/login');

    try {
        const [event] = await pool.query('SELECT * FROM events WHERE eventId = ?', [req.params.id]);
        
        if (!event || event.length === 0) {
            return res.status(404).send('الفعالية غير موجودة');
        }

        const [attendeeCount] = await pool.query(
            'SELECT COUNT(*) as count FROM event_attendance WHERE event_id = ?',
            [req.params.id]
        );

        res.render('event_registration_control', {
            event: event[0],
            attendeeCount: attendeeCount[0].count,
            pageTitle: 'إدارة التسجيل',
            currentPage: 'admin'
        });
    } catch (err) {
        console.error(err);
        res.redirect('/admin/dashboard');
    }
});

// تسجيل الحضور باستخدام الرابط/QR
app.get('/events/attend-with-token/:token', async (req, res) => {
    if (!req.session.isLoggedIn) {
        return res.redirect('/login');
    }

    const token = req.params.token;
    const studentId = req.session.userId;

    try {
        const [events] = await pool.query(
            'SELECT * FROM events WHERE attendance_token = ? AND registration_active = 1',
            [token]
        );

        if (events.length === 0) {
            return res.send(`
                <html dir="rtl">
                <head>
                    <meta charset="UTF-8">
                    <script src="https://cdn.tailwindcss.com"></script>
                    <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700&display=swap" rel="stylesheet">
                </head>
                <body class="bg-gray-100 flex items-center justify-center min-h-screen" style="font-family: 'Tajawal', sans-serif;">
                    <div class="bg-white p-8 rounded-lg shadow-lg text-center max-w-md">
                        <div class="text-6xl mb-4">❌</div>
                        <h1 class="text-2xl font-bold text-red-600 mb-4">رابط غير صالح</h1>
                        <p class="text-gray-600 mb-6">هذا الرابط غير صحيح أو تم إيقافه</p>
                        <a href="/events" class="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg inline-block">
                            العودة للفعاليات
                        </a>
                    </div>
                </body>
                </html>
            `);
        }

        const event = events[0];

        if (new Date() > new Date(event.token_expires_at)) {
            return res.send(`
                <html dir="rtl">
                <head>
                    <meta charset="UTF-8">
                    <script src="https://cdn.tailwindcss.com"></script>
                    <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700&display=swap" rel="stylesheet">
                </head>
                <body class="bg-gray-100 flex items-center justify-center min-h-screen" style="font-family: 'Tajawal', sans-serif;">
                    <div class="bg-white p-8 rounded-lg shadow-lg text-center max-w-md">
                        <div class="text-6xl mb-4">⏰</div>
                        <h1 class="text-2xl font-bold text-orange-600 mb-4">انتهى وقت التسجيل</h1>
                        <p class="text-gray-600 mb-6">عذراً، انتهت مدة التسجيل لهذه الفعالية</p>
                        <a href="/events" class="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg inline-block">
                            العودة للفعاليات
                        </a>
                    </div>
                </body>
                </html>
            `);
        }

        const [existing] = await pool.query(
            'SELECT * FROM event_attendance WHERE event_id = ? AND student_id = ?',
            [event.eventId, studentId]
        );

        if (existing.length > 0) {
            return res.send(`
                <html dir="rtl">
                <head>
                    <meta charset="UTF-8">
                    <script src="https://cdn.tailwindcss.com"></script>
                    <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700&display=swap" rel="stylesheet">
                </head>
                <body class="bg-gray-100 flex items-center justify-center min-h-screen" style="font-family: 'Tajawal', sans-serif;">
                    <div class="bg-white p-8 rounded-lg shadow-lg text-center max-w-md">
                        <div class="text-6xl mb-4">✅</div>
                        <h1 class="text-2xl font-bold text-blue-600 mb-4">سجلت حضورك مسبقاً</h1>
                        <p class="text-gray-600 mb-6">لقد سجلت حضورك في هذه الفعالية من قبل</p>
                        <a href="/profile" class="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg inline-block">
                            عرض ملفي الشخصي
                        </a>
                    </div>
                </body>
                </html>
            `);
        }

        await pool.query(
            'INSERT INTO event_attendance (event_id, student_id) VALUES (?, ?)',
            [event.eventId, studentId]
        );

        await pool.query(
            'UPDATE users SET points = points + ? WHERE student_id = ?',
            [event.points, studentId]
        );

        res.send(`
            <html dir="rtl">
            <head>
                <meta charset="UTF-8">
                <script src="https://cdn.tailwindcss.com"></script>
                <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700&display=swap" rel="stylesheet">
            </head>
            <body class="bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center min-h-screen" style="font-family: 'Tajawal', sans-serif;">
                <div class="bg-white p-8 rounded-lg shadow-2xl text-center max-w-md">
                    <div class="text-6xl mb-4">🎉</div>
                    <h1 class="text-3xl font-bold text-green-600 mb-4">تم تسجيل حضورك بنجاح!</h1>
                    <p class="text-xl text-gray-700 mb-2">الفعالية: <strong>${event.name}</strong></p>
                    <p class="text-lg text-green-600 font-bold mb-6">حصلت على ${event.points} نقطة! ⭐</p>
                    <div class="space-y-3">
                        <a href="/profile" class="block bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg">
                            عرض ملفي الشخصي
                        </a>
                        <a href="/events" class="block bg-gray-500 hover:bg-gray-600 text-white px-6 py-3 rounded-lg">
                            العودة للفعاليات
                        </a>
                    </div>
                </div>
            </body>
            </html>
        `);

    } catch (err) {
        console.error(err);
        res.status(500).send('خطأ في السيرفر');
    }
});

// عرض قائمة الحاضرين
app.get('/admin/event-attendance/:id', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.redirect('/login');

    try {
        const [event] = await pool.query('SELECT * FROM events WHERE eventId = ?', [req.params.id]);
        
        if (!event || event.length === 0) {
            return res.status(404).send('الفعالية غير موجودة');
        }

        const [attendees] = await pool.query(`
            SELECT u.student_id, u.name, u.email, ea.attended_at 
            FROM event_attendance ea 
            JOIN users u ON ea.student_id = u.student_id 
            WHERE ea.event_id = ?
            ORDER BY ea.attended_at DESC
        `, [req.params.id]);

        res.render('event_attendance', {
            event: event[0],
            attendees: attendees,
            pageTitle: 'قائمة الحضور',
            currentPage: 'admin'
        });
    } catch (err) {
        console.error(err);
        res.redirect('/admin/dashboard');
    }
});

// حذف تسجيل حضور
app.post('/admin/remove-attendance/:eventId/:studentId', async (req, res) => {
    if (req.session.userRole !== 'admin') return res.status(403).send('غير مصرح');

    try {
        const [event] = await pool.query('SELECT points FROM events WHERE eventId = ?', [req.params.eventId]);
        
        await pool.query(
            'DELETE FROM event_attendance WHERE event_id = ? AND student_id = ?',
            [req.params.eventId, req.params.studentId]
        );

        await pool.query(
            'UPDATE users SET points = points - ? WHERE student_id = ?',
            [event[0].points, req.params.studentId]
        );

        res.redirect(`/admin/event-attendance/${req.params.eventId}`);
    } catch (err) {
        console.error(err);
        res.status(500).send('خطأ في حذف الحضور');
    }
});

// --- 8. تسجيل الخروج ---
app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

app.listen(port, () => console.log(`🚀 السيرفر يعمل على http://localhost:${port}`));
