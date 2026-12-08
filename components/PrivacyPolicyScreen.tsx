import React, { useEffect } from 'react';
import { ArrowLeft, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TRANSLATIONS } from '../constants';
import { getStoredLanguage } from '../utils/storage';

export const PrivacyPolicyScreen: React.FC = () => {
  const language = getStoredLanguage();
  const t = TRANSLATIONS[language];
  const isArabic = language === 'ar';

  useEffect(() => {
    document.documentElement.dir = isArabic ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [isArabic, language]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-zinc-900/60 border border-zinc-800 rounded-3xl p-6 sm:p-10 shadow-2xl">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300 mb-6"
        >
          <ArrowLeft size={16} className="rtl:rotate-180" />
          {t.backToSignIn}
        </Link>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
            <Shield className="text-indigo-400" size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{t.privacyPolicy}</h1>
            <p className="text-xs text-zinc-400">{t.appTitle}</p>
          </div>
        </div>

        {isArabic ? (
          <div className="space-y-5 text-sm text-zinc-300 leading-relaxed">
            <p>
              يحترم المركز الإعلامي لكنيسة القديسة رفقة خصوصيتك ويلتزم بحماية بياناتك الشخصية.
            </p>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">1. البيانات التي نجمعها</h2>
              <p>
                عند إنشاء حساب أو تسجيل الدخول (بما في ذلك تسجيل الدخول عبر Google)، نجمع اسمك الكامل وعنوان بريدك الإلكتروني لإنشاء ملفك الشخصي وإدارة تفاعلاتك مثل المفضلة والإعجابات والتعليقات.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">2. كيف نستخدم بياناتك</h2>
              <p>
                نستخدم بياناتك حصرياً لتشغيل خدمات المكتبة الإعلامية والمصادقة وحفظ التفضيلات وإدارة صلاحيات الأعضاء والمسؤولين. لا نبيع بياناتك أو نشاركها مع أطراف ثالثة لأغراض إعلانية.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">3. التخزين والأمان</h2>
              <p>
                تُخزن البيانات بشكل آمن باستخدام Supabase مع سياسات أمان على مستوى الصفوف (RLS) وتشفير الاتصال عبر HTTPS.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">4. حقوقك وحذف الحساب</h2>
              <p>
                يمكنك تحديث اسمك أو تغيير كلمة المرور من الإعدادات، أو طلب حذف حسابك وبياناتك بالتواصل مع إدارة الكنيسة.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-5 text-sm text-zinc-300 leading-relaxed">
            <p>
              St. Refka Church Media Center respects your privacy and is committed to protecting your personal information.
            </p>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">1. Information We Collect</h2>
              <p>
                When you register or sign in (including via Google Sign-In), we collect your full name and email address to create your account profile and enable features such as favorites, likes, and comments.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">2. How We Use Information</h2>
              <p>
                Your information is used strictly to authenticate access to the church media library, personalize your saved favorites and settings, and support community interactions. We never sell or share your personal data for advertising.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">3. Data Storage & Security</h2>
              <p>
                Account and engagement data are stored securely via Supabase using HTTPS encryption and Row-Level Security policies.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">4. Your Rights</h2>
              <p>
                You may update your display name or password in Settings at any time, or contact church administrators to request account and data deletion.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
