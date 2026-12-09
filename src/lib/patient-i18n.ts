import type { Language } from '@/lib/i18n'

export const patientTranslations: Record<
  Language,
  {
    nav: {
      today: string
      chat: string
      health: string
      records: string
      care: string
      logout: string
      toggleTheme: string
    }
    hub: {
      title: string
      subtitle: string
      independentTitle: string
      independentSubtitle: string
      connectedDoctorPrefix: string
      checkInTitle: string
      checkInSubtitle: string
      moodLabel: string
      moods: { id: string; label: string }[]
      painLabel: string
      tempLabel: string
      tempPlaceholder: string
      symptomsLabel: string
      medsLabel: string
      medsYes: string
      medsNo: string
      notesLabel: string
      notesPlaceholder: string
      photoLabel: string
      submitCheckIn: string
      submitting: string
      painImprovedBanner: string
      painSpikePrompt: string
      urgentTitle: string
      urgentInstruction: string
      recentCheckInTitle: string
    }
    care: {
      title: string
      subtitle: string
      doctorCardTitle: string
      notConnectedTitle: string
      notConnectedDesc: string
      inviteInputPlaceholder: string
      connectButton: string
      connecting: string
      statusLabels: {
        AVAILABLE: string
        IN_CLINIC: string
        IN_SURGERY: string
      }
      tasksTitle: string
      tasksEmpty: string
      done: string
      snooze: string
      completedBadge: string
      snoozedBadge: string
      privacyTitle: string
      privacySubtitle: string
      shareCheckIns: string
      sharePhotos: string
      shareLabs: string
      shareChats: string
      syncStatusTitle: string
      sentBadge: string
      seenBadge: string
    }
  }
> = {
  fa: {
    nav: {
      today: 'همراه امروز',
      chat: 'گفت‌وگو و چک‌لیست',
      health: 'پایش سلامت',
      records: 'پرونده و آزمایش‌ها',
      care: 'پزشک و برنامه من',
      logout: 'خروج',
      toggleTheme: 'تغییر حالت روشن و تاریک',
    },
    hub: {
      title: 'همراه امروز',
      subtitle: 'ثبت آرام وضعیت روزانه، پیگیری بهبودی و ارتباط ایمن با تیم درمان',
      independentTitle: 'پایش سلامت و تندرستی روزانه',
      independentSubtitle: 'وضعیت عمومی شما در حال پایش است. هر روز ۶۰ ثانیه برای ثبت حال خود وقت بگذارید.',
      connectedDoctorPrefix: 'پزشک متصل:',
      checkInTitle: 'چک‌لیست ۶۰ ثانیه‌ای هوشمند',
      checkInSubtitle: 'وضعیت امروز خود را در چند لمس ساده ثبت کنید تا برنامه متناسب با شرایط شما تنظیم شود.',
      moodLabel: 'احساس کلی امروز شما چطور است؟',
      moods: [
        { id: 'GREAT', label: 'عالی و پرانرژی' },
        { id: 'GOOD', label: 'خوب و آرام' },
        { id: 'TIRED', label: 'کمی خسته' },
        { id: 'UNWELL', label: 'ناخوش یا نگران' },
      ],
      painLabel: 'شدت درد امروز (۰ بدون درد تا ۱۰ شدید)',
      tempLabel: 'دمای بدن (اختیاری — درجه سانتی‌گراد)',
      tempPlaceholder: 'مثلاً 37.2',
      symptomsLabel: 'آیا علامت خاصی دارید؟',
      medsLabel: 'آیا داروهای تجویزشده امروز را مصرف کرده‌اید؟',
      medsYes: 'بله، کامل مصرف شد',
      medsNo: 'خیر / فراموش شد',
      notesLabel: 'توضیحات تکمیلی برای پزشک (اختیاری)',
      notesPlaceholder: 'هر نکته یا تغییری که لازم است پزشک بداند...',
      photoLabel: 'ارسال تصویر پانسمان یا زخم (اختیاری)',
      submitCheckIn: 'ثبت وضعیت امروز',
      submitting: 'در حال ثبت...',
      painImprovedBanner:
        'پیشرفت عالی! شدت درد شما نسبت به ثبت قبلی کاهش یافته است؛ نیازی به پاسخ به سوالات اضافه نیست.',
      painSpikePrompt:
        'متوجه افزایش درد یا علامت جدید شدیم. لطفاً در صورت امکان توضیح کوتاه یا تصویر پانسمان را برای بررسی دقیق‌تر پزشک ضمیمه کنید.',
      urgentTitle: 'توصیه مراقبتی مهم',
      urgentInstruction:
        'علائم ثبت‌شده شما با اولویت فوری برای پزشک معالج ارسال شد. لطفاً آرامش خود را حفظ کنید، فعالیت سنگین نداشته باشید و در صورت تشدید تنگی نفس، تب شدید یا خونریزی با اورژانس (۱۱۵) تماس بگیرید یا به نزدیک‌ترین مرکز درمانی مراجعه کنید.',
      recentCheckInTitle: 'آخرین وضعیت ثبت‌شده',
    },
    care: {
      title: 'پزشک و برنامه من',
      subtitle: 'وضعیت لحظه‌ای پزشک، وظایف مراقبتی و کنترل کامل دسترسی به داده‌ها',
      doctorCardTitle: 'پزشک معالج و وضعیت حضور',
      notConnectedTitle: 'استفاده مستقل (بدون اتصال به پزشک)',
      notConnectedDesc:
        'شما در حال حاضر از پایش مستقل سلامت استفاده می‌کنید. اگر پزشک شما لینک یا کد دعوت ارسال کرده است، آن را اینجا وارد کنید تا پرونده شما همگام شود.',
      inviteInputPlaceholder: 'کد یا لینک دعوت پزشک را وارد کنید...',
      connectButton: 'اتصال به پزشک',
      connecting: 'در حال اتصال...',
      statusLabels: {
        AVAILABLE: 'در دسترس',
        IN_CLINIC: 'در مطب / کلینیک',
        IN_SURGERY: 'در اتاق عمل — پاسخگویی با تاخیر / طبق پروتکل',
      },
      tasksTitle: 'برنامه مراقبت و یادآوری‌ها',
      tasksEmpty: 'در حال حاضر وظیفه مراقبتی فعالی ثبت نشده است.',
      done: 'انجام شد',
      snooze: 'تعویق',
      completedBadge: 'انجام‌شده',
      snoozedBadge: 'به‌تعویق‌افتاده',
      privacyTitle: 'شفافیت و کنترل دسترسی داده‌ها',
      privacySubtitle: 'شما تعیین می‌کنید کدام بخش از اطلاعاتتان با پزشک معالج به اشتراک گذاشته شود.',
      shareCheckIns: 'چک‌لیست و وضعیت روزانه',
      sharePhotos: 'عکس‌های گزارش‌شده و پانسمان',
      shareLabs: 'نتایج آزمایش‌ها',
      shareChats: 'چت‌ها و خلاصه گفتگوهای مرتبط',
      syncStatusTitle: 'وضعیت مشاهده موارد ارسالی توسط پزشک',
      sentBadge: 'ارسال‌شده',
      seenBadge: 'دیده شده توسط پزشک',
    },
  },
  ar: {
    nav: {
      today: 'رفيق اليوم',
      chat: 'المحادثة والقائمة',
      health: 'متابعة الصحة',
      records: 'الملف والتحاليل',
      care: 'طبيبي وخطتي',
      logout: 'تسجيل الخروج',
      toggleTheme: 'تبديل المظهر',
    },
    hub: {
      title: 'رفيق اليوم',
      subtitle: 'تسجيل هادئ للحالة اليومية ومتابعة التعافي والتواصل الآمن مع الطبيب',
      independentTitle: 'متابعة الصحة والعافية اليومية',
      independentSubtitle: 'يتم متابعة حالتك العامة. خصص 60 ثانية يومياً لتسجيل وضعك.',
      connectedDoctorPrefix: 'الطبيب المتصل:',
      checkInTitle: 'الفحص الذكي في 60 ثانية',
      checkInSubtitle: 'سجل حالتك اليوم بخطوات بسيطة ليتكيف البرنامج مع وضعك.',
      moodLabel: 'كيف تشعر بشكل عام اليوم؟',
      moods: [
        { id: 'GREAT', label: 'ممتاز ونشيط' },
        { id: 'GOOD', label: 'جيد ومرتاح' },
        { id: 'TIRED', label: 'متعب قليلاً' },
        { id: 'UNWELL', label: 'غير مرتاح' },
      ],
      painLabel: 'شدة الألم اليوم (0 بلا ألم إلى 10 شديد)',
      tempLabel: 'درجة الحرارة (اختياري)',
      tempPlaceholder: 'مثال 37.2',
      symptomsLabel: 'هل توجد أعراض محددة؟',
      medsLabel: 'هل تناولت الأدوية الموصوفة اليوم؟',
      medsYes: 'نعم، تم تناولها بالكامل',
      medsNo: 'لا / نسيت',
      notesLabel: 'ملاحظات إضافية للطبيب (اختياري)',
      notesPlaceholder: 'أي ملاحظة تود مشاركتها مع الطبيب...',
      photoLabel: 'إرفاق صورة للجرح أو الضماد (اختياري)',
      submitCheckIn: 'حفظ حالة اليوم',
      submitting: 'جاري الحفظ...',
      painImprovedBanner: 'تقدم رائع! انخفض مستوى الألم مقارنة بالتسجيل السابق.',
      painSpikePrompt: 'لاحظنا زيادة في الألم أو عرضاً جديداً. يرجى إضافة ملاحظة أو صورة للضماد إن أمكن.',
      urgentTitle: 'إرشادات رعاية مهمة',
      urgentInstruction:
        'تم إرسال الأعراض بأولوية عاجلة إلى طبيبك. حافظ على هدوئك، وتواصل مع الطوارئ إذا تفاقمت الأعراض.',
      recentCheckInTitle: 'آخر تسجيل يومي',
    },
    care: {
      title: 'طبيبي وخطتي',
      subtitle: 'حالة الطبيب المباشرة، خطة الرعاية والتحكم بالخصوصية',
      doctorCardTitle: 'الطبيب المعالج وحالة التواجد',
      notConnectedTitle: 'استخدام مستقل (غير متصل بطبيب)',
      notConnectedDesc: 'يمكنك إدخال رمز الدعوة من طبيبك لربط ملفك ومتابعة الخطة مباشرة.',
      inviteInputPlaceholder: 'أدخل رمز أو رابط دعوة الطبيب...',
      connectButton: 'الاتصال بالطبيب',
      connecting: 'جاري الاتصال...',
      statusLabels: {
        AVAILABLE: 'متاح',
        IN_CLINIC: 'في العيادة',
        IN_SURGERY: 'في غرفة العمليات — الرد متأخر / حسب البروتوكول',
      },
      tasksTitle: 'خطة الرعاية والتذكيرات',
      tasksEmpty: 'لا توجد مهام رعاية نشطة حالياً.',
      done: 'تم',
      snooze: 'تأجيل',
      completedBadge: 'مكتمل',
      snoozedBadge: 'مؤجل',
      privacyTitle: 'الشفافية والتحكم بمشاركة البيانات',
      privacySubtitle: 'حدد البيانات التي تتم مشاركتها مع طبيبك.',
      shareCheckIns: 'التسجيلات اليومية',
      sharePhotos: 'الصور المرفوعة',
      shareLabs: 'نتائج التحاليل',
      shareChats: 'المحادثات المرتبطة',
      syncStatusTitle: 'حالة اطلاع الطبيب على العناصر المرسلة',
      sentBadge: 'تم الإرسال',
      seenBadge: 'تمت المشاهدة من الطبيب',
    },
  },
  en: {
    nav: {
      today: 'Today Hub',
      chat: 'Chat & Checklist',
      health: 'Health Monitor',
      records: 'Records & Labs',
      care: 'Doctor & Care Plan',
      logout: 'Sign Out',
      toggleTheme: 'Toggle theme',
    },
    hub: {
      title: 'Today Hub',
      subtitle: 'Calm daily recovery check-in and safe connection with your care team',
      independentTitle: 'Daily Wellness Monitoring',
      independentSubtitle: 'Take 60 seconds each day to log how you feel.',
      connectedDoctorPrefix: 'Connected Doctor:',
      checkInTitle: '60-Second Adaptive Check-In',
      checkInSubtitle: 'Log your status in a few taps; follow-up prompts adapt to your recovery.',
      moodLabel: 'How are you feeling overall today?',
      moods: [
        { id: 'GREAT', label: 'Great & Energetic' },
        { id: 'GOOD', label: 'Good & Calm' },
        { id: 'TIRED', label: 'A Bit Tired' },
        { id: 'UNWELL', label: 'Unwell' },
      ],
      painLabel: 'Pain level today (0 = none, 10 = severe)',
      tempLabel: 'Body Temperature (°C, optional)',
      tempPlaceholder: 'e.g. 37.2',
      symptomsLabel: 'Any specific symptoms?',
      medsLabel: 'Did you take your prescribed medications today?',
      medsYes: 'Yes, all taken',
      medsNo: 'No / Missed',
      notesLabel: 'Additional notes for your doctor (optional)',
      notesPlaceholder: 'Anything else your doctor should know...',
      photoLabel: 'Attach wound / dressing photo (optional)',
      submitCheckIn: 'Submit Daily Check-In',
      submitting: 'Submitting...',
      painImprovedBanner:
        'Great progress! Your pain improved compared to your previous check-in—extra questions skipped.',
      painSpikePrompt:
        'We noticed a pain increase or new symptom. Please add a brief note or wound photo if available.',
      urgentTitle: 'Important Care Guidance',
      urgentInstruction:
        'Your symptoms have been escalated to your doctor with urgent priority. Stay calm, rest, and contact emergency services immediately if severe bleeding, high fever, or shortness of breath worsens.',
      recentCheckInTitle: 'Latest Logged Check-In',
    },
    care: {
      title: 'My Doctor & Care Plan',
      subtitle: 'Live doctor availability, care tasks, and full data-sharing transparency',
      doctorCardTitle: 'Connected Physician & Live Status',
      notConnectedTitle: 'Independent Mode (No Connected Doctor)',
      notConnectedDesc:
        'You are using Hakim independently. If your doctor gave you an invite link or code, enter it below to sync your care.',
      inviteInputPlaceholder: 'Enter doctor invite code or link...',
      connectButton: 'Connect to Doctor',
      connecting: 'Connecting...',
      statusLabels: {
        AVAILABLE: 'Available',
        IN_CLINIC: 'In Clinic',
        IN_SURGERY: 'In Surgery — Delayed response / Per protocol',
      },
      tasksTitle: 'Care Plan & Reminders',
      tasksEmpty: 'No active care tasks right now.',
      done: 'Done',
      snooze: 'Snooze',
      completedBadge: 'Completed',
      snoozedBadge: 'Snoozed',
      privacyTitle: 'Data Privacy & Sync Controls',
      privacySubtitle: 'Choose which clinical items are shared with your doctor.',
      shareCheckIns: 'Daily Check-Ins',
      sharePhotos: 'Reported Wound Photos',
      shareLabs: 'Lab Test Results',
      shareChats: 'Relevant AI Chats',
      syncStatusTitle: 'Doctor Read Receipts',
      sentBadge: 'Sent',
      seenBadge: 'Seen by Doctor',
    },
  },
}
