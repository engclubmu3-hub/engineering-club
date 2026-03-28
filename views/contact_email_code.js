// ===================================================
// كود إرسال الإيميل - أضفه في server.js
// ===================================================

// 1️⃣ في بداية الملف (بعد السطر 8)
const nodemailer = require('nodemailer');
require('dotenv').config();

// 2️⃣ بعد إعداد قاعدة البيانات (بعد السطر 33)

// --- إعداد البريد الإلكتروني ---
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER || 'your-email@gmail.com',
        pass: process.env.EMAIL_PASSWORD || 'your-app-password'
    }
});

// اختبار الاتصال بالبريد
transporter.verify((error, success) => {
    if (error) {
        console.log('❌ خطأ في إعداد البريد الإلكتروني:', error.message);
        console.log('💡 تأكد من إعداد EMAIL_USER و EMAIL_PASSWORD في ملف .env');
    } else {
        console.log('✅ البريد الإلكتروني جاهز للإرسال');
    }
});

// 3️⃣ قبل السطر الأخير (قبل app.listen) - endpoint جديد

// --- معالجة نموذج التواصل ---
app.post('/contact/send', async (req, res) => {
    const { name, email, subject, message } = req.body;

    // التحقق من البيانات
    if (!name || !email || !subject || !message) {
        return res.status(400).json({ 
            success: false, 
            message: 'جميع الحقول مطلوبة' 
        });
    }

    // التحقق من صحة البريد الإلكتروني
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ 
            success: false, 
            message: 'البريد الإلكتروني غير صحيح' 
        });
    }

    try {
        // إعداد محتوى الرسالة
        const mailOptions = {
            from: process.env.EMAIL_FROM || `النادي الهندسي <${process.env.EMAIL_USER}>`,
            to: process.env.CONTACT_EMAIL || process.env.EMAIL_USER,
            replyTo: email, // حتى تقدر ترد مباشرة
            subject: `رسالة جديدة من الموقع: ${subject}`,
            html: `
                <div dir="rtl" style="font-family: 'Tajawal', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9f9f9;">
                    <div style="background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                        <h2 style="color: #0A2F6B; border-bottom: 3px solid #06B6D4; padding-bottom: 10px;">
                            📧 رسالة جديدة من موقع النادي الهندسي
                        </h2>
                        
                        <div style="margin: 20px 0;">
                            <p style="margin: 10px 0;">
                                <strong style="color: #0A2F6B;">👤 الاسم:</strong> 
                                <span style="color: #333;">${name}</span>
                            </p>
                            
                            <p style="margin: 10px 0;">
                                <strong style="color: #0A2F6B;">📧 البريد الإلكتروني:</strong> 
                                <a href="mailto:${email}" style="color: #06B6D4; text-decoration: none;">${email}</a>
                            </p>
                            
                            <p style="margin: 10px 0;">
                                <strong style="color: #0A2F6B;">📝 الموضوع:</strong> 
                                <span style="color: #333;">${subject}</span>
                            </p>
                        </div>

                        <div style="background: #f0f9ff; padding: 20px; border-right: 4px solid #06B6D4; margin: 20px 0; border-radius: 5px;">
                            <p style="margin: 0 0 10px 0;"><strong style="color: #0A2F6B;">💬 الرسالة:</strong></p>
                            <p style="color: #333; line-height: 1.6; margin: 0; white-space: pre-wrap;">${message}</p>
                        </div>

                        <div style="background: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0;">
                            <p style="margin: 0; color: #856404; font-size: 14px;">
                                💡 <strong>للرد على هذه الرسالة:</strong> اضغط "Reply" أو استخدم البريد: ${email}
                            </p>
                        </div>

                        <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
                        
                        <p style="color: #666; font-size: 12px; margin: 0; text-align: center;">
                            🕐 تم الإرسال من موقع النادي الهندسي في ${new Date().toLocaleString('ar-SA')}
                        </p>
                    </div>
                </div>
            `,
            // نسخة نصية للإيميلات التي لا تدعم HTML
            text: `
رسالة جديدة من موقع النادي الهندسي

الاسم: ${name}
البريد الإلكتروني: ${email}
الموضوع: ${subject}

الرسالة:
${message}

---
تم الإرسال في: ${new Date().toLocaleString('ar-SA')}
للرد: ${email}
            `
        };

        // إرسال الرسالة
        const info = await transporter.sendMail(mailOptions);

        console.log(`✅ تم إرسال رسالة من: ${name} (${email}) - Message ID: ${info.messageId}`);

        res.json({ 
            success: true, 
            message: 'تم إرسال رسالتك بنجاح! ✅\nسنتواصل معك قريباً على البريد الإلكتروني.' 
        });

    } catch (error) {
        console.error('❌ خطأ في إرسال البريد:', error);
        
        // رسالة خطأ واضحة
        let errorMessage = 'حدث خطأ في إرسال الرسالة. حاول مرة أخرى.';
        
        if (error.code === 'EAUTH') {
            errorMessage = 'خطأ في إعدادات البريد الإلكتروني. تواصل مع المسؤول.';
            console.error('💡 تحقق من EMAIL_USER و EMAIL_PASSWORD في .env');
        } else if (error.code === 'ECONNECTION') {
            errorMessage = 'خطأ في الاتصال بخادم البريد. تحقق من الإنترنت.';
        }
        
        res.status(500).json({ 
            success: false, 
            message: errorMessage 
        });
    }
});
