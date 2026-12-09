import type { Language } from '@/lib/i18n'

export type DoctorLiveStatus = 'AVAILABLE' | 'IN_CLINIC' | 'IN_SURGERY'

export interface DoctorTranslations {
  nav: {
    command: string
    patients: string
    protocols: string
    assistant: string
    profile: string
    logout: string
    openMenu: string
    closeMenu: string
    toggleTheme: string
  }
  status: {
    AVAILABLE: string
    IN_CLINIC: string
    IN_SURGERY: string
    label: string
    updated: string
    updateError: string
  }
  dashboard: {
    title: string
    subtitle: string
    welcomeMessage: string
    welcomeActionPatients: string
    welcomeActionReview: string
    metrics: {
      urgent: string
      attention: string
      active: string
      postOpSensitive: string
    }
    queues: {
      redTitle: string
      redEmpty: string
      yellowTitle: string
      yellowEmpty: string
      greenTitle: string
      greenEmpty: string
      showGreen: string
      hideGreen: string
      reviewUrgent: string
      reviewCase: string
      noCheckInYet: string
    }
    invite: {
      title: string
      subtitle: string
      copyLink: string
      copied: string
      downloadQr: string
      noToken: string
    }
  }
  patients: {
    title: string
    subtitle: string
    addNew: string
    searchPlaceholder: string
    filters: {
      priorityAll: string
      priorityRed: string
      priorityYellow: string
      priorityGreen: string
      stageAll: string
      stagePreOp: string
      stagePostOp: string
      stageGeneral: string
      workplaceAll: string
      languageAll: string
    }
    priorityBadge: {
      RED: string
      YELLOW: string
      GREEN: string
    }
    openRecord: string
    emptyTitle: string
    emptySubtitle: string
    modal: {
      title: string
      subtitle: string
      fullName: string
      fullNamePlaceholder: string
      ageOrBirthDate: string
      agePlaceholder: string
      gender: string
      male: string
      female: string
      treatmentType: string
      treatmentPlaceholder: string
      surgeryDate: string
      generateInvite: string
      submit: string
      submitting: string
      createdTitle: string
      createdSubtitle: string
      copyInvite: string
      inviteCopied: string
      goToRecord: string
      close: string
    }
  }
}

export const doctorTranslations: Record<Language, DoctorTranslations> = {
  fa: {
    nav: {
      command: 'میز کار فوری (خانه)',
      patients: 'بیماران من',
      protocols: 'پروتکل‌ها و هشدارها',
      assistant: 'دستیار و مترجم بالینی',
      profile: 'پروفایل و محل‌های کار',
      logout: 'خروج از حساب',
      openMenu: 'باز کردن منو',
      closeMenu: 'بستن منو',
      toggleTheme: 'تغییر حالت روشن و تاریک',
    },
    status: {
      AVAILABLE: 'در دسترس',
      IN_CLINIC: 'در مطب',
      IN_SURGERY: 'در اتاق عمل',
      label: 'وضعیت فعلی پزشک',
      updated: 'وضعیت حضور شما به‌روزرسانی شد',
      updateError: 'خطا در تغییر وضعیت حضور',
    },
    dashboard: {
      title: 'میز کار فوری و تریاژ بالینی',
      subtitle: 'پایش لحظه‌ای بیماران اولویت‌دار، وضعیت پس از عمل و دعوت سریع بیماران',
      welcomeMessage: 'پنل پزشکی حکیم آماده است. بیماران نیازمند توجه فوری در بالای صف نمایش داده می‌شوند.',
      welcomeActionPatients: 'مشاهده بیماران من',
      welcomeActionReview: 'پروتکل‌ها و هشدارها',
      metrics: {
        urgent: 'نیاز به بررسی فوری',
        attention: 'نیازمند توجه امروز',
        active: 'بیماران فعال',
        postOpSensitive: 'در بازه حساس پس از عمل',
      },
      queues: {
        redTitle: 'فوری (اولویت قرمز)',
        redEmpty: 'در حال حاضر هیچ بیماری در وضعیت قرمز قرار ندارد.',
        yellowTitle: 'نیازمند توجه امروز (اولویت زرد)',
        yellowEmpty: 'موردی با اولویت زرد برای امروز ثبت نشده است.',
        greenTitle: 'مسیر عادی (اولویت سبز)',
        greenEmpty: 'بیماری در مسیر عادی ثبت نشده است.',
        showGreen: 'نمایش بیماران مسیر عادی',
        hideGreen: 'جمع‌کردن لیست عادی',
        reviewUrgent: 'بررسی فوری پرونده',
        reviewCase: 'بررسی پرونده',
        noCheckInYet: 'بدون چک‌این اخیر',
      },
      invite: {
        title: 'اتصال سریع بیمار',
        subtitle: 'بیمار با اسکن QR یا باز کردن لینک زیر به پرونده شما متصل می‌شود.',
        copyLink: 'کپی لینک',
        copied: 'کپی شد!',
        downloadQr: 'دانلود QR',
        noToken: 'کد دعوت در حال آماده‌سازی است...',
      },
    },
    patients: {
      title: 'بیماران من',
      subtitle: 'جستجو، فیلتر بالینی و ثبت سریع بیماران تحت نظر',
      addNew: 'افزودن بیمار جدید',
      searchPlaceholder: 'جستجو بر اساس نام، کد پرونده یا نوع جراحی/درمان...',
      filters: {
        priorityAll: 'همه اولویت‌ها',
        priorityRed: 'قرمز (فوری)',
        priorityYellow: 'زرد (نیازمند توجه)',
        priorityGreen: 'سبز (عادی)',
        stageAll: 'همه مراحل مراقبت',
        stagePreOp: 'قبل از عمل',
        stagePostOp: 'پس از عمل',
        stageGeneral: 'پایش عمومی',
        workplaceAll: 'همه محل‌های کار',
        languageAll: 'همه زبان‌ها',
      },
      priorityBadge: {
        RED: 'فوری',
        YELLOW: 'نیازمند توجه',
        GREEN: 'عادی',
      },
      openRecord: 'ورود به پرونده',
      emptyTitle: 'بیماری با این مشخصات یافت نشد',
      emptySubtitle: 'فیلترها را تغییر دهید یا یک بیمار جدید اضافه کنید.',
      modal: {
        title: 'افزودن بیمار جدید',
        subtitle: 'تنها اطلاعات ضروری برای تشکیل سریع پرونده و ایجاد لینک دعوت را وارد کنید.',
        fullName: 'نام و نام خانوادگی',
        fullNamePlaceholder: 'مثلاً: سارا محمدی',
        ageOrBirthDate: 'سن یا سال تولد',
        agePlaceholder: 'مثلاً: ۳۴ سال یا ۱۳۷۰/۰۵/۱۲',
        gender: 'جنسیت',
        male: 'مرد',
        female: 'زن',
        treatmentType: 'نوع جراحی یا درمان',
        treatmentPlaceholder: 'مثلاً: رینوپلاستی، اسلیو معده، زانو',
        surgeryDate: 'تاریخ جراحی (اختیاری)',
        generateInvite: 'ایجاد و کپی لینک دعوت برای بیمار',
        submit: 'ثبت بیمار',
        submitting: 'در حال ثبت...',
        createdTitle: 'پرونده بیمار ایجاد شد',
        createdSubtitle: 'می‌توانید لینک دعوت زیر را برای بیمار ارسال کنید یا وارد پرونده شوید.',
        copyInvite: 'کپی لینک دعوت',
        inviteCopied: 'لینک کپی شد!',
        goToRecord: 'ورود به پرونده',
        close: 'بستن',
      },
    },
  },
  ar: {
    nav: {
      command: 'لوحة الطوارئ (الرئيسية)',
      patients: 'مرضاي',
      protocols: 'البروتوكولات والتنبيهات',
      assistant: 'المساعد والمترجم السريري',
      profile: 'الملف الشخصي والعيادات',
      logout: 'تسجيل الخروج',
      openMenu: 'فتح القائمة',
      closeMenu: 'إغلاق القائمة',
      toggleTheme: 'تبديل المظهر',
    },
    status: {
      AVAILABLE: 'متاح',
      IN_CLINIC: 'في العيادة',
      IN_SURGERY: 'في غرفة العمليات',
      label: 'حالة الطبيب الحالية',
      updated: 'تم تحديث حالة التواجد',
      updateError: 'تعذر تحديث حالة التواجد',
    },
    dashboard: {
      title: 'لوحة الطوارئ والفرز السريري',
      subtitle: 'متابعة فورية للمرضى ذوي الأولوية وحالات ما بعد الجراحة',
      welcomeMessage: 'لوحة الطبيب جاهزة. يظهر المرضى ذوو الأولوية القصوى في أعلى القائمة.',
      welcomeActionPatients: 'عرض مرضاي',
      welcomeActionReview: 'البروتوكولات والتنبيهات',
      metrics: {
        urgent: 'يتطلب مراجعة فورية',
        attention: 'يحتاج متابعة اليوم',
        active: 'المرضى النشطون',
        postOpSensitive: 'فترة حساسة بعد الجراحة',
      },
      queues: {
        redTitle: 'طارئ (أولوية حمراء)',
        redEmpty: 'لا يوجد مرضى في الحالة الحمراء حالياً.',
        yellowTitle: 'يحتاج متابعة اليوم (أولوية صفراء)',
        yellowEmpty: 'لا توجد حالات صفراء لليوم.',
        greenTitle: 'المسار الطبيعي (أولوية خضراء)',
        greenEmpty: 'لا يوجد مرضى في المسار الطبيعي.',
        showGreen: 'عرض المسار الطبيعي',
        hideGreen: 'إخفاء المسار الطبيعي',
        reviewUrgent: 'مراجعة فورية للملف',
        reviewCase: 'مراجعة الملف',
        noCheckInYet: 'لا يوجد تسجيل يومي حديث',
      },
      invite: {
        title: 'ربط سريع للمريض',
        subtitle: 'يمسح المريض رمز QR أو يفتح الرابط للاتصال بملفك.',
        copyLink: 'نسخ الرابط',
        copied: 'تم النسخ!',
        downloadQr: 'تحميل QR',
        noToken: 'جاري تجهيز رمز الدعوة...',
      },
    },
    patients: {
      title: 'مرضاي',
      subtitle: 'البحث والتصفية السريرية وإضافة المرضى بسرعة',
      addNew: 'إضافة مريض جديد',
      searchPlaceholder: 'ابحث بالاسم أو الرقم أو نوع الجراحة/العلاج...',
      filters: {
        priorityAll: 'كل الأولويات',
        priorityRed: 'أحمر (طارئ)',
        priorityYellow: 'أصفر (متابعة)',
        priorityGreen: 'أخضر (طبيعي)',
        stageAll: 'كل مراحل الرعاية',
        stagePreOp: 'قبل الجراحة',
        stagePostOp: 'بعد الجراحة',
        stageGeneral: 'متابعة عامة',
        workplaceAll: 'كل العيادات',
        languageAll: 'كل اللغات',
      },
      priorityBadge: {
        RED: 'طارئ',
        YELLOW: 'متابعة',
        GREEN: 'طبيعي',
      },
      openRecord: 'فتح الملف',
      emptyTitle: 'لم يتم العثور على مرضى',
      emptySubtitle: 'عدّل عوامل التصفية أو أضف مريضاً جديداً.',
      modal: {
        title: 'إضافة مريض جديد',
        subtitle: 'أدخل البيانات الأساسية فقط لإنشاء الملف ورابط الدعوة.',
        fullName: 'الاسم الكامل',
        fullNamePlaceholder: 'مثال: سارة محمد',
        ageOrBirthDate: 'العمر أو تاريخ الميلاد',
        agePlaceholder: 'مثال: 34 سنة',
        gender: 'الجنس',
        male: 'ذكر',
        female: 'أنثى',
        treatmentType: 'نوع الجراحة أو العلاج',
        treatmentPlaceholder: 'مثال: تجميل الأنف، تكميم المعدة',
        surgeryDate: 'تاريخ الجراحة (اختياري)',
        generateInvite: 'إنشاء ونسخ رابط الدعوة للمريض',
        submit: 'حفظ المريض',
        submitting: 'جاري الحفظ...',
        createdTitle: 'تم إنشاء ملف المريض',
        createdSubtitle: 'يمكنك نسخ رابط الدعوة وإرساله للمريض الآن.',
        copyInvite: 'نسخ رابط الدعوة',
        inviteCopied: 'تم النسخ!',
        goToRecord: 'فتح الملف',
        close: 'إغلاق',
      },
    },
  },
  en: {
    nav: {
      command: 'Urgent Command (Home)',
      patients: 'My Patients',
      protocols: 'Protocols & Alerts',
      assistant: 'Clinical Assistant & Translator',
      profile: 'Profile & Workplaces',
      logout: 'Sign Out',
      openMenu: 'Open navigation',
      closeMenu: 'Close navigation',
      toggleTheme: 'Toggle theme',
    },
    status: {
      AVAILABLE: 'Available',
      IN_CLINIC: 'In Clinic',
      IN_SURGERY: 'In Surgery',
      label: 'Live Status',
      updated: 'Live status updated',
      updateError: 'Failed to update status',
    },
    dashboard: {
      title: 'Triage & Daily Command',
      subtitle: 'Real-time prioritization, post-op monitoring, and fast patient onboarding',
      welcomeMessage: 'Your Hakim clinical command center is ready. High-priority patients appear at the top.',
      welcomeActionPatients: 'View My Patients',
      welcomeActionReview: 'Protocols & Alerts',
      metrics: {
        urgent: 'Urgent Review',
        attention: 'Needs Attention Today',
        active: 'Active Patients',
        postOpSensitive: 'Post-Op <= 14 Days',
      },
      queues: {
        redTitle: 'Urgent (Red Priority)',
        redEmpty: 'No patients are currently in Red priority.',
        yellowTitle: 'Needs Attention Today (Yellow)',
        yellowEmpty: 'No Yellow priority items for today.',
        greenTitle: 'Normal Pathway (Green)',
        greenEmpty: 'No patients in the normal pathway.',
        showGreen: 'Show Normal Pathway',
        hideGreen: 'Collapse Normal List',
        reviewUrgent: 'Urgent Chart Review',
        reviewCase: 'Open Chart',
        noCheckInYet: 'No recent check-in',
      },
      invite: {
        title: 'Quick Patient Connection',
        subtitle: 'Patients can scan this QR code or open the link to connect.',
        copyLink: 'Copy Link',
        copied: 'Copied!',
        downloadQr: 'Download QR',
        noToken: 'Preparing invite token...',
      },
    },
    patients: {
      title: 'My Patients',
      subtitle: 'Search, clinical filtering, and fast patient intake',
      addNew: 'Add New Patient',
      searchPlaceholder: 'Search by name, ID, or surgery/treatment type...',
      filters: {
        priorityAll: 'All Priorities',
        priorityRed: 'Red (Urgent)',
        priorityYellow: 'Yellow (Attention)',
        priorityGreen: 'Green (Normal)',
        stageAll: 'All Care Stages',
        stagePreOp: 'Pre-Op',
        stagePostOp: 'Post-Op',
        stageGeneral: 'General Monitoring',
        workplaceAll: 'All Workplaces',
        languageAll: 'All Languages',
      },
      priorityBadge: {
        RED: 'Urgent',
        YELLOW: 'Attention',
        GREEN: 'Normal',
      },
      openRecord: 'Open Chart',
      emptyTitle: 'No matching patients found',
      emptySubtitle: 'Adjust your filters or add a new patient.',
      modal: {
        title: 'Add New Patient',
        subtitle: 'Enter only essential details to create the chart and invite link.',
        fullName: 'Full Name',
        fullNamePlaceholder: 'e.g. Sara Mohammadi',
        ageOrBirthDate: 'Age or Birth Date',
        agePlaceholder: 'e.g. 34',
        gender: 'Gender',
        male: 'Male',
        female: 'Female',
        treatmentType: 'Surgery / Treatment Type',
        treatmentPlaceholder: 'e.g. Rhinoplasty, Sleeve Gastrectomy',
        surgeryDate: 'Surgery Date (Optional)',
        generateInvite: 'Generate & copy patient invite link',
        submit: 'Create Patient',
        submitting: 'Creating...',
        createdTitle: 'Patient Chart Created',
        createdSubtitle: 'Share the invite link below or open the patient chart.',
        copyInvite: 'Copy Invite Link',
        inviteCopied: 'Copied!',
        goToRecord: 'Open Chart',
        close: 'Close',
      },
    },
  },
}

export function formatRelativePostOpDay(
  surgeryDate: string | Date | null | undefined,
  lang: Language,
): string | null {
  if (!surgeryDate) return null
  const date = typeof surgeryDate === 'string' ? new Date(surgeryDate) : surgeryDate
  if (Number.isNaN(date.getTime())) return null

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfSurgery = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfSurgery) / (1000 * 60 * 60 * 24))

  if (lang === 'en') {
    if (diffDays === 0) return 'Surgery Day'
    if (diffDays > 0) return `Post-op Day ${diffDays}`
    return `${Math.abs(diffDays)} days to surgery`
  }

  const formattedNum = Math.abs(diffDays).toLocaleString(lang === 'ar' ? 'ar-SA' : 'fa-IR')
  if (lang === 'ar') {
    if (diffDays === 0) return 'يوم الجراحة'
    if (diffDays > 0) return `اليوم ${formattedNum} بعد الجراحة`
    return `قبل الجراحة بـ ${formattedNum} يوم`
  }

  if (diffDays === 0) return 'روز عمل'
  if (diffDays > 0) return `روز ${formattedNum} بعد از عمل`
  return `${formattedNum} روز تا عمل`
}

export function formatRelativeTimestamp(
  input: string | Date | null | undefined,
  lang: Language,
): string {
  if (!input) return ''
  const date = typeof input === 'string' ? new Date(input) : input
  if (Number.isNaN(date.getTime())) return ''

  const diffMs = Date.now() - date.getTime()
  const diffMins = Math.max(0, Math.floor(diffMs / 60000))
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  const locale = lang === 'en' ? 'en-US' : lang === 'ar' ? 'ar-SA' : 'fa-IR'

  if (diffMins < 1) {
    return lang === 'en' ? 'Just now' : lang === 'ar' ? 'الآن' : 'هم‌اکنون'
  }
  if (diffMins < 60) {
    const n = diffMins.toLocaleString(locale)
    return lang === 'en' ? `${n}m ago` : lang === 'ar' ? `منذ ${n} د` : `${n} دقیقه پیش`
  }
  if (diffHours < 24) {
    const n = diffHours.toLocaleString(locale)
    return lang === 'en' ? `${n}h ago` : lang === 'ar' ? `منذ ${n} س` : `${n} ساعت پیش`
  }
  if (diffDays < 7) {
    const n = diffDays.toLocaleString(locale)
    return lang === 'en' ? `${n}d ago` : lang === 'ar' ? `منذ ${n} ي` : `${n} روز پیش`
  }
  return date.toLocaleDateString(locale)
}
