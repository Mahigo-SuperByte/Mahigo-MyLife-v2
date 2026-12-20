export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  dir?: 'ltr' | 'rtl';
}

/**
 * Complete alphabetical language list from Afrikaans to Zulu, including Bengali (বাংলা).
 */
export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'af', name: 'Afrikaans', nativeName: 'Afrikaans' },
  { code: 'sq', name: 'Albanian', nativeName: 'Shqip' },
  { code: 'am', name: 'Amharic', nativeName: 'አማርኛ' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'hy', name: 'Armenian', nativeName: 'Հայերեն' },
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া' },
  { code: 'az', name: 'Azerbaijani', nativeName: 'Azərbaycan' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'bs', name: 'Bosnian', nativeName: 'Bosanski' },
  { code: 'bg', name: 'Bulgarian', nativeName: 'Български' },
  { code: 'my', name: 'Burmese', nativeName: 'မြန်မာ' },
  { code: 'ca', name: 'Catalan', nativeName: 'Català' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文' },
  { code: 'hr', name: 'Croatian', nativeName: 'Hrvatski' },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština' },
  { code: 'da', name: 'Danish', nativeName: 'Dansk' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'dz', name: 'Dzongkha', nativeName: 'རྫོང་ཁ' },
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'et', name: 'Estonian', nativeName: 'Eesti' },
  { code: 'fi', name: 'Finnish', nativeName: 'Suomi' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'ka', name: 'Georgian', nativeName: 'ქართული' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', dir: 'rtl' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'hu', name: 'Hungarian', nativeName: 'Magyar' },
  { code: 'is', name: 'Icelandic', nativeName: 'Íslenska' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
  { code: 'ga', name: 'Irish', nativeName: 'Gaeilge' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'kk', name: 'Kazakh', nativeName: 'Қазақ' },
  { code: 'km', name: 'Khmer', nativeName: 'ភាសាខ្មែរ' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'lo', name: 'Lao', nativeName: 'ລາວ' },
  { code: 'lv', name: 'Latvian', nativeName: 'Latviešu' },
  { code: 'lt', name: 'Lithuanian', nativeName: 'Lietuvių' },
  { code: 'mk', name: 'Macedonian', nativeName: 'Македонски' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം' },
  { code: 'dv', name: 'Maldivian (Dhivehi)', nativeName: 'ދިވެހި', dir: 'rtl' },
  { code: 'mt', name: 'Maltese', nativeName: 'Malti' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'mn', name: 'Mongolian', nativeName: 'Монгол' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली' },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk' },
  { code: 'ps', name: 'Pashto', nativeName: 'پښتو', dir: 'rtl' },
  { code: 'fa', name: 'Persian (Dari/Farsi)', nativeName: 'فارسی', dir: 'rtl' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ' },
  { code: 'ro', name: 'Romanian', nativeName: 'Română' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'sr', name: 'Serbian', nativeName: 'Српски' },
  { code: 'si', name: 'Sinhala', nativeName: 'සිංහල' },
  { code: 'sk', name: 'Slovak', nativeName: 'Slovenčina' },
  { code: 'sl', name: 'Slovenian', nativeName: 'Slovenščina' },
  { code: 'so', name: 'Somali', nativeName: 'Soomaali' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska' },
  { code: 'tl', name: 'Tagalog', nativeName: 'Tagalog' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', dir: 'rtl' },
  { code: 'uz', name: 'Uzbek', nativeName: 'Oʻzbek' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { code: 'cy', name: 'Welsh', nativeName: 'Cymraeg' },
  { code: 'xh', name: 'Xhosa', nativeName: 'isiXhosa' },
  { code: 'yo', name: 'Yoruba', nativeName: 'Yorùbá' },
  { code: 'zu', name: 'Zulu', nativeName: 'isiZulu' },
];

export interface UiStrings {
  play: string;
  miiStudio: string;
  settings: string;
  expressions: string;
  emote: string;
  buildings: string;
  travel: string;
  chatCloud: string;
  drop: string;
  resume: string;
  returnTitle: string;
  pausedTitle: string;
  music: string;
  musicOn: string;
  musicOff: string;
  language: string;
  worldCode: string;
  account: string;
  livingCountry: string;
  nintendoDisclaimer: string;
  joinFriend: string;
  copy: string;
  copied: string;
}

const EN_STRINGS: UiStrings = {
  play: 'Enter 1st-Person World',
  miiStudio: 'Mii Studio',
  settings: 'Settings',
  expressions: 'Expressions (0–45)',
  emote: 'Emote [F]',
  buildings: 'Buildings & Shops',
  travel: 'SAARC & ASEAN',
  chatCloud: 'Chat & Cloud',
  drop: 'Drop',
  resume: 'Resume World',
  returnTitle: 'Return to Title',
  pausedTitle: 'Mahigo MyLife Paused',
  music: 'Background Music',
  musicOn: 'On',
  musicOff: 'Off',
  language: 'Language (Afrikaans – Zulu)',
  worldCode: 'World Code',
  account: 'Mahigo Account',
  livingCountry: 'Your Living Country',
  nintendoDisclaimer: 'This Game is not Affiliated or Endorsed with Nintendo.',
  joinFriend: 'Join Friend World',
  copy: 'Copy',
  copied: 'Copied!',
};

const TRANSLATIONS: Record<string, Partial<UiStrings>> = {
  bn: {
    play: '১ম-পার্সন জগতে প্রবেশ করুন',
    miiStudio: 'মি স্টুডিও',
    settings: 'সেটিংস',
    expressions: 'অভিব্যক্তি (০–৪৫)',
    emote: 'ইমোট [F]',
    buildings: 'ভবন ও দোকান',
    travel: 'সার্ক ভ্রমণ',
    chatCloud: 'চ্যাট ও ক্লাউড',
    drop: 'রাখুন',
    resume: 'খেলা চালিয়ে যান',
    returnTitle: 'শুরুতে ফিরে যান',
    pausedTitle: 'মাহিগো মাইলাইফ বিরতি',
    music: 'ব্যাকগ্রাউন্ড মিউজিক',
    musicOn: 'চালু',
    musicOff: 'বন্ধ',
    language: 'ভাষা (আফ্রিকান্স – জুলু)',
    worldCode: 'ওয়ার্ল্ড কোড',
    account: 'মাহিগো অ্যাকাউন্ট',
    livingCountry: 'আপনার বসবাসের দেশ',
    joinFriend: 'বন্ধুর জগতে যোগ দিন',
    copy: 'কপি',
    copied: 'কপি হয়েছে!',
  },
  hi: {
    play: '1st-पर्सन दुनिया में प्रवेश करें',
    miiStudio: 'मी स्टूडियो',
    settings: 'सेटिंग्स',
    expressions: 'भाव (0–45)',
    buildings: 'भवन और दुकानें',
    travel: 'सार्क यात्रा',
    chatCloud: 'चैट और क्लाउड',
    drop: 'छोड़ें',
    resume: 'दुनिया फिर शुरू करें',
    returnTitle: 'मुख्य स्क्रीन',
    music: 'बैकग्राउंड संगीत',
    musicOn: 'चालू',
    musicOff: 'बंद',
    language: 'भाषा (Afrikaans – Zulu)',
    worldCode: 'वर्ल्ड कोड',
    account: 'माहिगो खाता',
  },
  ur: {
    play: 'دنیا میں داخل ہوں',
    settings: 'ترتیبات',
    expressions: 'تاثرات (0–45)',
    travel: 'سارک سفر',
    chatCloud: 'چیٹ اور کلاؤڈ',
    music: 'موسیقی',
    musicOn: 'آن',
    musicOff: 'آف',
    language: 'زبان',
    worldCode: 'ورلڈ کوڈ',
    account: 'ماہیگو اکاؤنٹ',
  },
  ne: {
    play: 'संसारमा प्रवेश गर्नुहोस्',
    settings: 'सेटिङहरू',
    travel: 'सार्क यात्रा',
    music: 'संगीत',
    musicOn: 'चालु',
    musicOff: 'बन्द',
    language: 'भाषा',
  },
  af: {
    play: 'Betree 1ste-Persoon Wêreld',
    settings: 'Instellings',
    resume: 'Hervat Wêreld',
    returnTitle: 'Terug na Titel',
    music: 'Agtergrondmusiek',
    musicOn: 'Aan',
    musicOff: 'Af',
    language: 'Taal',
    worldCode: 'Wêreldkode',
  },
  zu: {
    play: 'Ngena Ezweni Lokuqala',
    settings: 'Izilungiselelo',
    resume: 'Qhubeka',
    returnTitle: 'Buyela Ekuqaleni',
    music: 'Umculo',
    musicOn: 'Vula',
    musicOff: 'Vala',
    language: 'Ulimi',
    worldCode: 'Ikhodi Yezwe',
  },
  es: {
    play: 'Entrar al Mundo 1ra Persona',
    settings: 'Ajustes',
    expressions: 'Expresiones (0–45)',
    buildings: 'Edificios y Tiendas',
    travel: 'Viaje SAARC',
    chatCloud: 'Chat y Nube',
    drop: 'Soltar',
    resume: 'Reanudar',
    returnTitle: 'Volver al Inicio',
    music: 'Música',
    musicOn: 'Sí',
    musicOff: 'No',
    language: 'Idioma',
    worldCode: 'Código de Mundo',
  },
  fr: {
    play: 'Entrer en 1ère Personne',
    settings: 'Paramètres',
    buildings: 'Bâtiments et Boutiques',
    travel: 'Voyage SAARC',
    drop: 'Poser',
    resume: 'Reprendre',
    returnTitle: 'Retour au Titre',
    music: 'Musique',
    musicOn: 'Activée',
    musicOff: 'Coupée',
    language: 'Langue',
    worldCode: 'Code du Monde',
  },
  ar: {
    play: 'ادخل العالم',
    settings: 'الإعدادات',
    music: 'الموسيقى',
    musicOn: 'تشغيل',
    musicOff: 'إيقاف',
    language: 'اللغة',
    worldCode: 'رمز العالم',
  },
  ja: {
    play: 'ワールドに入る',
    settings: '設定',
    expressions: '表情 (0–45)',
    buildings: '建物とお店',
    travel: 'SAARC旅行',
    drop: '置く',
    resume: '再開',
    returnTitle: 'タイトルへ戻る',
    music: 'BGM',
    musicOn: 'オン',
    musicOff: 'オフ',
    language: '言語',
    worldCode: 'ワールドコード',
  },
  zh: {
    play: '进入第一人称世界',
    settings: '设置',
    buildings: '建筑与商店',
    travel: '南亚旅行',
    drop: '丢下',
    resume: '继续游戏',
    returnTitle: '返回标题',
    music: '背景音乐',
    musicOn: '开',
    musicOff: '关',
    language: '语言',
    worldCode: '世界代码',
  },
  de: {
    play: 'Welt betreten',
    settings: 'Einstellungen',
    drop: 'Ablegen',
    resume: 'Fortsetzen',
    music: 'Musik',
    musicOn: 'An',
    musicOff: 'Aus',
    language: 'Sprache',
  },
  pt: {
    play: 'Entrar no Mundo',
    settings: 'Configurações',
    drop: 'Largar',
    resume: 'Retomar',
    music: 'Música',
    musicOn: 'Ligada',
    musicOff: 'Desligada',
    language: 'Idioma',
  },
  ko: {
    play: '월드 입장',
    settings: '설정',
    drop: '내려놓기',
    resume: '계속하기',
    music: '배경 음악',
    musicOn: '켜짐',
    musicOff: '꺼짐',
    language: '언어',
  },
};

export function getUiStrings(langCode: string): UiStrings {
  const override = TRANSLATIONS[langCode];
  if (!override) return EN_STRINGS;
  return { ...EN_STRINGS, ...override };
}

export function getLanguageOption(langCode: string): LanguageOption {
  return SUPPORTED_LANGUAGES.find((l) => l.code === langCode) ?? SUPPORTED_LANGUAGES.find((l) => l.code === 'en')!;
}
