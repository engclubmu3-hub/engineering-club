// ملف اختبار بسيط لمعرفة وش يرجع من القاعدة

const mysql = require('mysql2');

const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '', 
    database: 'engineering_club',
    port: 3306
});

const pool = db.promise();

async function testQuery() {
    try {
        console.log('=== اختبار 1: SELECT * ===');
        const [all] = await pool.query('SELECT * FROM events LIMIT 1');
        console.log('النتيجة:', all);
        console.log('');
        
        console.log('=== اختبار 2: DESCRIBE ===');
        const [desc] = await pool.query('DESCRIBE events');
        console.log('الأعمدة:');
        desc.forEach(col => console.log(`  - ${col.Field} (${col.Type})`));
        console.log('');
        
        console.log('=== اختبار 3: SELECT eventId ===');
        const [events] = await pool.query('SELECT eventId, name FROM events LIMIT 3');
        console.log('الفعاليات:');
        events.forEach(e => console.log(`  ID: ${e.eventId}, Name: ${e.name}`));
        
        process.exit(0);
    } catch (err) {
        console.error('خطأ:', err.message);
        process.exit(1);
    }
}

testQuery();
