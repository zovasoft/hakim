import type { Language } from './i18n'

export const publicTranslations: Record<
  Language,
  {
    brand: string
    nav: {
      login: string
      continuePath: string
    }
    landing: {
      headline: string
      subheadline: string
      cards: {
        patientsTitle: string
        patientsDesc: string
        doctorsTitle: string
        doctorsDesc: string
        chatTitle: string
        chatDesc: string
      }
      privacyNotice: string
      primaryCta: string
      secondaryCta: string
      howItWorksTrigger: string
      howItWorksTitle: string
      howItWorksSubtitle: string
      steps: {
        title: string
        desc: string
      }[]
      footer: {
        copyright: string
        poweredBy: string
        paastaLogoAlt: string
      }
    }
    login: {
      title: string
      subtitle: string
      identifierLabel: string
      identifierPlaceholder: string
      passwordLabel: string
      passwordPlaceholder: string
      showPassword: string
      hidePassword: string
      rememberMe: string
      forgotPassword: string
      invalidCredentials: string
      submit: string
      submitting: string
      noAccountPrefix: string
      registerLink: string
      welcomeSuccess: string
      welcomeSuccessDesc: string
      otpDialog: {
        title: string
        step1Desc: string
        step2Desc: string
        identifierLabel: string
        sendCode: string
        sendingCode: string
        codeLabel: string
        newPasswordLabel: string
        confirmPasswordLabel: string
        resetSubmit: string
        resetting: string
        devCodeNotice: string
        successToast: string
        back: string
      }
    }
    register: {
      title: string
      subtitle: string
      usernameLabel: string
      usernamePlaceholder: string
      usernameHint: string
      passwordLabel: string
      confirmPasswordLabel: string
      submit: string
      submitting: string
      haveAccountPrefix: string
      loginLink: string
      successTitle: string
      successDesc: string
    }
  }
> = {
  fa: {
    brand: 'حکیم',
    nav: {
      login: 'ورود',
      continuePath: 'ادامه مسیر در حکیم',
    },
    landing: {
      headline: 'همراه هوشمند تو در مسیر جراحی و مراقبت‌های بعد از درمان',
      subheadline:
        'حکیم با پرسش‌های هوشمند، یادآوری‌های به‌موقع و بررسی علائم، مسیر مراقبت را ساده و شفاف می‌کند؛ به زبان‌های فارسی، عربی و انگلیسی.',
      cards: {
        patientsTitle: 'برای بیماران',
        patientsDesc: 'پاسخ سریع، یادآوری مراقبت‌ها و توجه به علائم روزانه بدون سردرگمی',
        doctorsTitle: 'برای جراحان و پزشکان',
        doctorsDesc: 'دید شفاف‌تر از وضعیت بیماران و نظم بیشتر در پیگیری‌های بعد از عمل',
        chatTitle: 'تجربه ساده و مکالمه‌محور',
        chatDesc: 'به‌جای فرم‌های خسته‌کننده، مثل یک گفت‌وگوی طبیعی شروع کنید',
      },
      privacyNotice:
        'اطلاعات شما محرمانه می‌ماند و حکیم برای پشتیبانی و همراهی مراقبتی طراحی شده است، نه جایگزین تشخیص مستقیم پزشک.',
      primaryCta: 'شروع گفت‌وگو / ثبت‌نام',
      secondaryCta: 'قبلاً حساب داشتم؛ ورود',
      howItWorksTrigger: 'حکیم چطور کار می‌کند؟',
      howItWorksTitle: 'مسیر مراقبت در حکیم در ۳ گام ساده',
      howItWorksSubtitle: 'طراحی‌شده برای آرامش بیمار و شفافیت کامل برای پزشک معالج',
      steps: [
        {
          title: '۱. آشنایی مکالمه‌محور',
          desc: 'بدون فرم‌های طولانی، در چند پرسش ساده وضعیت یا نقش درمانی خود را مشخص می‌کنید.',
        },
        {
          title: '۲. همراهی روزانه و یادآوری‌ها',
          desc: 'دستورالعمل‌های قبل و بعد از عمل، تغذیه و یادآوری‌های مهم به زبان ساده در دسترس شماست.',
        },
        {
          title: '۳. بررسی علائم و ارتباط شفاف با پزشک',
          desc: 'علائم روزانه و نتایج آزمایش‌ها با نظارت پزشک بررسی می‌شود تا هیچ هشداری نادیده گرفته نشود.',
        },
      ],
      footer: {
        copyright: '© ۱۴۰۵ حکیم — تمامی حقوق محفوظ است.',
        poweredBy: 'قدرت‌گرفته از پاستاکلود',
        paastaLogoAlt: 'لوگوی پاستاکلود',
      },
    },
    login: {
      title: 'خوش برگشتی به حکیم',
      subtitle: 'برای ادامه مسیر مراقبت و گفت‌وگو، وارد حسابت شو.',
      identifierLabel: 'نام کاربری یا شماره موبایل',
      identifierPlaceholder: 'مثلاً ali.rezaei یا ۰۹۱۲۳۴۵۶۷۸۹',
      passwordLabel: 'رمز عبور',
      passwordPlaceholder: 'رمز عبور خود را وارد کنید',
      showPassword: 'نمایش رمز عبور',
      hidePassword: 'مخفی کردن رمز عبور',
      rememberMe: 'مرا به خاطر بسپار',
      forgotPassword: 'رمز عبورت رو فراموش کردی؟',
      invalidCredentials:
        'نام کاربری یا رمز عبور مطابقت ندارد. دوباره امتحان کن یا رمزت رو بازیابی کن.',
      submit: 'ورود به حکیم',
      submitting: 'در حال ورود...',
      noAccountPrefix: 'هنوز حساب نداری؟',
      registerLink: 'ثبت‌نام و شروع گفت‌وگو',
      welcomeSuccess: 'خوش آمدید',
      welcomeSuccessDesc: 'با موفقیت وارد حساب خود شدید.',
      otpDialog: {
        title: 'بازیابی رمز عبور',
        step1Desc: 'نام کاربری، شماره موبایل یا ایمیل خود را وارد کنید تا کد ۶ رقمی ارسال شود.',
        step2Desc: 'کد تایید ۶ رقمی و رمز عبور جدید را وارد کنید.',
        identifierLabel: 'نام کاربری، موبایل یا ایمیل',
        sendCode: 'ارسال کد تایید',
        sendingCode: 'در حال ارسال...',
        codeLabel: 'کد تایید ۶ رقمی',
        newPasswordLabel: 'رمز عبور جدید (حداقل ۶ کاراکتر)',
        confirmPasswordLabel: 'تکرار رمز عبور جدید',
        resetSubmit: 'تغییر رمز عبور',
        resetting: 'در حال ثبت...',
        devCodeNotice: 'کد آزمایشی (محیط توسعه):',
        successToast: 'رمز عبور شما با موفقیت تغییر یافت. اکنون می‌توانید وارد شوید.',
        back: 'تغییر شناسه',
      },
    },
    register: {
      title: 'ساخت حساب در حکیم',
      subtitle: 'تنها در چند ثانیه ثبت‌نام کنید و گفت‌وگو را شروع کنید.',
      usernameLabel: 'نام کاربری (انگلیسی)',
      usernamePlaceholder: 'مثلاً sara_1995',
      usernameHint: '۳ تا ۳۰ کاراکتر؛ حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط',
      passwordLabel: 'رمز عبور',
      confirmPasswordLabel: 'تکرار رمز عبور',
      submit: 'ثبت‌نام و ادامه',
      submitting: 'در حال ساخت حساب...',
      haveAccountPrefix: 'قبلاً حساب داشتی؟',
      loginLink: 'ورود به حکیم',
      successTitle: 'حساب شما ساخته شد',
      successDesc: 'اکنون مسیر آشنایی کوتاه را شروع می‌کنیم.',
    },
  },
  ar: {
    brand: 'حکیم',
    nav: {
      login: 'تسجيل الدخول',
      continuePath: 'متابعة المسار في حكيم',
    },
    landing: {
      headline: 'رفيقك الذكي في رحلة الجراحة والرعاية بعد العلاج',
      subheadline:
        'يبسّط حكيم مسار الرعاية عبر الأسئلة الذكية، التذكيرات في وقتها ومتابعة الأعراض؛ باللغات الفارسية والعربية والإنجليزية.',
      cards: {
        patientsTitle: 'للمرضى',
        patientsDesc: 'إجابات سريعة، تذكيرات بالرعاية ومتابعة الأعراض اليومية دون حيرة',
        doctorsTitle: 'للجراحين والأطباء',
        doctorsDesc: 'رؤية أوضح لحالة المرضى وتنظيم أدق للمتابعة بعد العمليات',
        chatTitle: 'تجربة بسيطة ومحادثة طبيعية',
        chatDesc: 'بدلاً من النماذج المرهقة، ابدأ وكأنك في محادثة طبيعية',
      },
      privacyNotice:
        'تبقى بياناتك سرية تماماً، وقد صُمم حكيم للدعم والمرافقة الصحية وليس بديلاً عن التشخيص الطبي المباشر.',
      primaryCta: 'بدء المحادثة / التسجيل',
      secondaryCta: 'لدي حساب بالفعل؛ دخول',
      howItWorksTrigger: 'كيف يعمل حكيم؟',
      howItWorksTitle: 'مسار الرعاية في حكيم خلال ٣ خطوات بسيطة',
      howItWorksSubtitle: 'مصمم لراحة المريض ووضوح المتابعة للطبيب المعالج',
      steps: [
        {
          title: '١. تعارف عبر المحادثة',
          desc: 'دون استمارات طويلة، حدد حالتك أو دورك الصحي خلال بضع أسئلة بسيطة.',
        },
        {
          title: '٢. مرافقة يومية وتذكيرات',
          desc: 'إرشادات ما قبل وبعد العملية والتغذية والتذكيرات المهمة بلغة واضحة.',
        },
        {
          title: '٣. متابعة الأعراض والتواصل مع الطبيب',
          desc: 'تُراجع الأعراض اليومية ونتائج الفحوصات بإشراف الطبيب لضمان عدم إغفال أي تنبيه.',
        },
      ],
      footer: {
        copyright: '© ٢٠٢٦ حكيم — جميع الحقوق محفوظة.',
        poweredBy: 'بدعم من باستا كلاود',
        paastaLogoAlt: 'شعار باستا كلاود',
      },
    },
    login: {
      title: 'أهلاً بعودتك إلى حكيم',
      subtitle: 'سجّل دخولك لمتابعة مسار الرعاية والمحادثة.',
      identifierLabel: 'اسم المستخدم أو رقم الجوال',
      identifierPlaceholder: 'مثال: ali.rezaei أو 09123456789',
      passwordLabel: 'كلمة المرور',
      passwordPlaceholder: 'أدخل كلمة المرور',
      showPassword: 'إظهار كلمة المرور',
      hidePassword: 'إخفاء كلمة المرور',
      rememberMe: 'تذكرني',
      forgotPassword: 'هل نسيت كلمة المرور؟',
      invalidCredentials:
        'اسم المستخدم أو كلمة المرور غير متطابقين. حاول مرة أخرى أو استعد كلمة المرور.',
      submit: 'الدخول إلى حكيم',
      submitting: 'جارٍ الدخول...',
      noAccountPrefix: 'ليس لديك حساب بعد؟',
      registerLink: 'التسجيل وبدء المحادثة',
      welcomeSuccess: 'أهلاً بك',
      welcomeSuccessDesc: 'تم تسجيل الدخول بنجاح.',
      otpDialog: {
        title: 'استعادة كلمة المرور',
        step1Desc: 'أدخل اسم المستخدم أو رقم الجوال أو البريد لإرسال رمز من ٦ أرقام.',
        step2Desc: 'أدخل رمز التحقق وكلمة المرور الجديدة.',
        identifierLabel: 'اسم المستخدم أو الجوال أو البريد',
        sendCode: 'إرسال الرمز',
        sendingCode: 'جارٍ الإرسال...',
        codeLabel: 'رمز التحقق (٦ أرقام)',
        newPasswordLabel: 'كلمة المرور الجديدة (٦ أحرف على الأقل)',
        confirmPasswordLabel: 'تأكيد كلمة المرور الجديدة',
        resetSubmit: 'تغيير كلمة المرور',
        resetting: 'جارٍ الحفظ...',
        devCodeNotice: 'رمز تجريبي (بيئة التطوير):',
        successToast: 'تم تغيير كلمة المرور بنجاح. يمكنك الدخول الآن.',
        back: 'تغيير المعرّف',
      },
    },
    register: {
      title: 'إنشاء حساب في حكيم',
      subtitle: 'سجّل خلال ثوانٍ وابدأ محادثتك الصحية.',
      usernameLabel: 'اسم المستخدم (بالإنجليزية)',
      usernamePlaceholder: 'مثال: sara_1995',
      usernameHint: '٣ إلى ٣٠ حرفاً؛ أحرف إنجليزية وأرقام ونقطة وشرطة',
      passwordLabel: 'كلمة المرور',
      confirmPasswordLabel: 'تأكيد كلمة المرور',
      submit: 'التسجيل والمتابعة',
      submitting: 'جارٍ إنشاء الحساب...',
      haveAccountPrefix: 'لديك حساب بالفعل؟',
      loginLink: 'تسجيل الدخول',
      successTitle: 'تم إنشاء حسابك',
      successDesc: 'لنبدأ الآن جولة التعارف السريعة.',
    },
  },
  en: {
    brand: 'Hakim',
    nav: {
      login: 'Sign in',
      continuePath: 'Continue in Hakim',
    },
    landing: {
      headline: 'Your intelligent companion for surgery and post-treatment care',
      subheadline:
        'Hakim simplifies your care journey with smart check-ins, timely reminders, and symptom tracking — in Persian, Arabic, and English.',
      cards: {
        patientsTitle: 'For Patients',
        patientsDesc: 'Fast answers, care reminders, and daily symptom check-ins without confusion',
        doctorsTitle: 'For Surgeons & Doctors',
        doctorsDesc: 'Clearer visibility into patient status and structured post-op follow-ups',
        chatTitle: 'Simple & Conversational',
        chatDesc: 'Instead of tedious forms, start naturally just like a real conversation',
      },
      privacyNotice:
        'Your information stays confidential. Hakim is designed for care support and guidance, not as a replacement for direct physician diagnosis.',
      primaryCta: 'Start Chat / Register',
      secondaryCta: 'Already have an account? Sign in',
      howItWorksTrigger: 'How does Hakim work?',
      howItWorksTitle: 'Your Hakim care path in 3 simple steps',
      howItWorksSubtitle: 'Built for patient peace of mind and clear clinical follow-up',
      steps: [
        {
          title: '1. Conversational Onboarding',
          desc: 'Skip long forms—share your care context or clinical role in a few natural prompts.',
        },
        {
          title: '2. Daily Guidance & Reminders',
          desc: 'Pre/post-op instructions, nutrition plans, and timely reminders in clear language.',
        },
        {
          title: '3. Symptom Tracking & Doctor Sync',
          desc: 'Daily symptoms and lab results are reviewed with physician oversight so warning signs are never missed.',
        },
      ],
      footer: {
        copyright: '© 2026 Hakim — All rights reserved.',
        poweredBy: 'Powered by Paasta Cloud',
        paastaLogoAlt: 'Paasta Cloud logo',
      },
    },
    login: {
      title: 'Welcome back to Hakim',
      subtitle: 'Sign in to continue your care journey and conversation.',
      identifierLabel: 'Username or mobile number',
      identifierPlaceholder: 'e.g. ali.rezaei or 09123456789',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      rememberMe: 'Remember me',
      forgotPassword: 'Forgot your password?',
      invalidCredentials:
        'Username or password does not match. Try again or reset your password.',
      submit: 'Sign in to Hakim',
      submitting: 'Signing in...',
      noAccountPrefix: "Don't have an account yet?",
      registerLink: 'Register & start chatting',
      welcomeSuccess: 'Welcome back',
      welcomeSuccessDesc: 'You have signed in successfully.',
      otpDialog: {
        title: 'Reset Password',
        step1Desc: 'Enter your username, phone number, or email to receive a 6-digit code.',
        step2Desc: 'Enter the 6-digit verification code and your new password.',
        identifierLabel: 'Username, phone, or email',
        sendCode: 'Send verification code',
        sendingCode: 'Sending...',
        codeLabel: '6-digit verification code',
        newPasswordLabel: 'New password (min 6 characters)',
        confirmPasswordLabel: 'Confirm new password',
        resetSubmit: 'Reset password',
        resetting: 'Saving...',
        devCodeNotice: 'Dev test code:',
        successToast: 'Your password has been updated. You can now sign in.',
        back: 'Change identifier',
      },
    },
    register: {
      title: 'Create your Hakim account',
      subtitle: 'Sign up in seconds and start your guided care conversation.',
      usernameLabel: 'Username (English)',
      usernamePlaceholder: 'e.g. sara_1995',
      usernameHint: '3–30 chars: English letters, numbers, dots, hyphens, underscores',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Confirm password',
      submit: 'Register & Continue',
      submitting: 'Creating account...',
      haveAccountPrefix: 'Already have an account?',
      loginLink: 'Sign in',
      successTitle: 'Account created',
      successDesc: "Let's begin your brief onboarding.",
    },
  },
}
