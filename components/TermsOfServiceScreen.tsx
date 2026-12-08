import React, { useEffect } from 'react';
import { ArrowLeft, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TRANSLATIONS } from '../constants';
import { getStoredLanguage } from '../utils/storage';

export const TermsOfServiceScreen: React.FC = () => {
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
            <FileText className="text-indigo-400" size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{t.termsOfService}</h1>
            <p className="text-xs text-zinc-400">{t.appTitle}</p>
          </div>
        </div>

        {isArabic ? (
          <div className="space-y-5 text-sm text-zinc-300 leading-relaxed">
            <p>
              باستخدامك للمركز الإعلامي لكنيسة القديسة رفقة، فإنك توافق على الالتزام بشروط الاستخدام التالية.
            </p>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">1. الاستخدام المقبول</h2>
              <p>
                المنصة مخصصة لنشر ومشاهدة العظات والقداسات ودراسات الكتاب المقدس والمناسبات الكنسية. يجب أن تلتزم التعليقات والتفاعلات بالاحترام واللياقة.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">2. الحسابات والإدارة</h2>
              <p>
                تحتفظ إدارة الكنيسة بالحق في تعديل أو إزالة أي تعليقات مخالفة أو تعليق الحسابات التي تسيء استخدام الخدمة.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">3. المحتوى</h2>
              <p>
                يتم تضمين مقاطع الفيديو عبر يوتيوب وتظل خاضعة لشروط خدمة يوتيوب وحقوق الملكية الفكرية لأصحابها.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-5 text-sm text-zinc-300 leading-relaxed">
            <p>
              By accessing and using St. Refka Church Media Center, you agree to abide by these Terms of Service.
            </p>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">1. Acceptable Use</h2>
              <p>
                This platform is provided for sharing and viewing sermons, liturgies, Bible studies, and church events. All comments and community interactions must remain respectful and appropriate.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">2. Accounts & Moderation</h2>
              <p>
                Church administrators reserve the right to moderate or remove inappropriate comments and manage user access in accordance with community standards.
              </p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-white mb-2">3. Third-Party Media</h2>
              <p>
                Video playback is embedded via YouTube and remains subject to YouTube&apos;s Terms of Service and applicable copyright ownership.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
