import type { CraftCategory } from '../types/catalog';

export type Language = 'en' | 'hi';

export interface TranslationDict {
  brandName: string;
  tagline: string;
  searchPlaceholder: string;
  searchButton: string;
  langSwitchLabel: string;
  langSwitchAria: string;
  navHome: string;
  navCategories: string;
  navTrending: string;
  navOrder: string;
  navMyOrders: string;
  navProducer: string;
  navAccount: string;
  navSignIn: string;
  sampleDataLabel: string;
  notYetVerified: string;
  giLogoLabel: string;
  heroCta: string;
  heroSecondaryCta: string;
  heroPrevAria: string;
  heroNextAria: string;
  heroPauseAria: string;
  heroPlayAria: string;
  heroSlideAria: string;
  heroSlides: {
    kicker: string;
    title: string;
    subtitle: string;
    cta: string;
    ctaTo: string;
    secondaryLabel: string;
    secondaryTo: string;
    imageKey: 'hero' | 'varanasi' | 'pottery' | 'chikankari' | 'brass';
  }[];
  sectionCategories: string;
  sectionDistricts: string;
  sectionAllDistrictsHeading: string;
  sectionAllDistrictsSub: string;
  sectionFeatured: string;
  sectionViewAll: string;
  sectionViewTrending: string;
  sectionHowItWorks: string;
  sectionFaqHeading: string;
  sectionFaqSubtitle: string;
  sectionFaqOpenChat: string;
  step1Title: string;
  step1Body: string;
  step2Title: string;
  step2Body: string;
  step3Title: string;
  step3Body: string;
  categories: Record<CraftCategory, string>;
  categorySub: Record<CraftCategory, string>;
  districtCountSuffix: string;
  perPiece: string;
  availableUnits: string;
  readyInDays: string;
  breadcrumbHome: string;
  breadcrumbProducts: string;
  breadcrumbTrending: string;
  productsHeading: string;
  productsCount: string;
  filterAll: string;
  filterCategory: string;
  filterDistrict: string;
  filterGiLogoOnly: string;
  sortLabel: string;
  sortPriceAsc: string;
  sortPriceDesc: string;
  sortLeadAsc: string;
  sortRatingDesc: string;
  clearFilters: string;
  noProductsMatch: string;
  noProductsMatchHint: string;
  loadingCatalog: string;
  errorTitle: string;
  errorRetry: string;
  seedBannerTitle: string;
  seedBannerBody: string;
  seedAction: string;
  seedInProgress: string;
  seedSuccess: string;
  seedAlreadyDone: string;
  previewNoticeTitle: string;
  previewNoticeBody: string;
  firestoreLiveLabel: string;
  detailBackToProducts: string;
  detailPriceLabel: string;
  detailCapacityLabel: string;
  detailLeadTimeLabel: string;
  detailUpdatedLabel: string;
  detailProducerLabel: string;
  detailRatingLabel: string;
  detailVerificationLabel: string;
  detailVerificationNote: string;
  detailStoryHeading: string;
  detailBulkCta: string;
  detailAskAiCta: string;
  detailEstimateLabel: string;
  detailNotFoundTitle: string;
  detailNotFoundBody: string;
  trendingTitle: string;
  trendingSubtitle: string;
  trendingTopClustersHeading: string;
  trendingPicksHeading: string;
  trendingVaranasiTitle: string;
  trendingVaranasiSubtitle: string;
  trendingVaranasiCta: string;
  trendingRankPrefix: string;
  trendingNotice: string;
  phaseNotePrefix: string;
  phaseOrderTitle: string;
  phaseOrderBody: string;
  phaseOrderBack: string;
  phaseProducerTitle: string;
  phaseProducerBody: string;
  phaseOrdersTitle: string;
  phaseOrdersBody: string;
  phaseBatchTitle: string;
  phaseBatchBody: string;
  qrNote: string;
  footerDisclaimer: string;
  authTitle: string;
  authSubtitle: string;
  authTabSignIn: string;
  authTabSignUp: string;
  authGoogleButton: string;
  authOrDivider: string;
  authNameLabel: string;
  authNamePlaceholder: string;
  authEmailLabel: string;
  authEmailPlaceholder: string;
  authPasswordLabel: string;
  authPasswordPlaceholder: string;
  authRoleLabel: string;
  authRoleBuyer: string;
  authRoleArtisan: string;
  authDistrictLabel: string;
  authDistrictOptional: string;
  authSubmitSignIn: string;
  authSubmitSignUp: string;
  authBusy: string;
  authProfileTitle: string;
  authProfileSaved: string;
  authEmailUnverifiedNote: string;
  authSendVerifyButton: string;
  authVerifySent: string;
  authSignOut: string;
  authMemberSince: string;
  authLastLogin: string;
  authLoginCount: string;
  authProviderLabel: string;
  authProviderGoogle: string;
  authProviderEmail: string;
  authSaveProfile: string;
  authSavedSuccess: string;
  authEmailDisabledHint: string;
  authTrustNote: string;
  chatFabLabel: string;
  chatTitle: string;
  chatSubtitle: string;
  chatPlaceholder: string;
  chatSend: string;
  chatClose: string;
  chatClear: string;
  chatThinking: string;
  chatWelcome: string;
  chatError: string;
  chatMicStart: string;
  chatMicStop: string;
  chatQuickQuestions: string[];
  faqItems: { q: string; a: string }[];
}

export const translations: Record<Language, TranslationDict> = {
  en: {
    brandName: 'KalasanskritiBazar',
    tagline: "Bringing India's Heritage, Producers and Buyers Together.",
    searchPlaceholder: 'Search Agra durrie, Aligarh tala, Banaras silk, Kalanamak...',
    searchButton: 'Search',
    langSwitchLabel: 'हिं / EN',
    langSwitchAria: 'Switch language to Hindi',
    navHome: 'Home',
    navCategories: 'Crafts',
    navTrending: 'Trending',
    navOrder: 'Bulk Order',
    navMyOrders: 'Orders',
    navProducer: 'Producers',
    navAccount: 'Account',
    navSignIn: 'Sign in',
    sampleDataLabel: 'Sample data',
    notYetVerified: 'Not Yet Verified',
    giLogoLabel: 'GI Logo',
    heroCta: 'Start a bulk inquiry',
    heroSecondaryCta: 'Explore the archive',
    heroPrevAria: 'Previous banner',
    heroNextAria: 'Next banner',
    heroPauseAria: 'Pause banner rotation',
    heroPlayAria: 'Resume banner rotation',
    heroSlideAria: 'Show banner',
    heroSlides: [
      {
        kicker: 'Moradabad · Varanasi · 42 UP GI Clusters',
        title: 'From village workshops to city buyers — traceable UP crafts in one archive',
        subtitle:
          'Source Moradabad brass diyas, Banarasi brocades, Khurja & Nizamabad pottery, and Kalanamak rice for retail gifting or split multi-workshop bulk orders.',
        cta: 'Start a bulk inquiry',
        ctaTo: '/order',
        secondaryLabel: 'Explore the archive',
        secondaryTo: '/products',
        imageKey: 'hero',
      },
      {
        kicker: 'Trending Spotlight · Varanasi',
        title: 'Discover 23 GI tags from Varanasi',
        subtitle:
          'Explore Banaras Brocades & Sarees, Gulabi Meenakari, Tabla, Shehnai, Glass Beads, Langda Aam, and Tirangi Barfi.',
        cta: 'See Varanasi GI list',
        ctaTo: '/products?district=Varanasi',
        secondaryLabel: 'View trending',
        secondaryTo: '/trending',
        imageKey: 'varanasi',
      },
      {
        kicker: 'Ceramic & Pottery Heritage',
        title: 'Khurja, Nizamabad & Chunar pottery',
        subtitle:
          'Source glazed stoneware, black clay vessels, and terracotta directly from Uttar Pradesh cluster workshops.',
        cta: 'Browse pottery',
        ctaTo: '/products?category=pottery',
        secondaryLabel: 'Order in bulk',
        secondaryTo: '/order',
        imageKey: 'pottery',
      },
      {
        kicker: 'Handloom & Embroidery Clusters',
        title: 'Lucknow Chikankari, Zardozi, Mau & Farrukhabad prints',
        subtitle:
          'Connect with handloom and embroidery clusters across Uttar Pradesh for bulk festive and retail gifting.',
        cta: 'Browse textiles',
        ctaTo: '/products?category=textile',
        secondaryLabel: 'See trending',
        secondaryTo: '/trending',
        imageKey: 'chikankari',
      },
      {
        kicker: 'Bulk Order Splitting',
        title: 'Split 1,000+ unit brass orders fairly across workshops',
        subtitle:
          'Moradabad brass diyas, Mirzapur pital bartan, and Bakhira brassware matched automatically by price and timeline.',
        cta: 'Start bulk order',
        ctaTo: '/order',
        secondaryLabel: 'View brassware',
        secondaryTo: '/products?category=brass',
        imageKey: 'brass',
      },
    ],
    sectionCategories: 'Browse by craft category',
    sectionDistricts: 'Featured craft clusters',
    sectionAllDistrictsHeading: 'All 42+ GI districts at a glance',
    sectionAllDistrictsSub: 'Tap any district to see every GI-listed craft and regional specialty.',
    sectionFeatured: 'Featured studio picks',
    sectionViewAll: 'View all',
    sectionViewTrending: 'See trending',
    sectionHowItWorks: 'How it works in 3 simple steps',
    sectionFaqHeading: 'Common questions',
    sectionFaqSubtitle: 'Need more help? Ask our Sahayak assistant in Hindi or English.',
    sectionFaqOpenChat: 'Ask Sahayak Q&A',
    step1Title: '1. Tell what you need',
    step1Body: 'Type or speak your quantity, craft, city, and delivery date in Hindi or English.',
    step2Title: '2. Split across artisans',
    step2Body: 'Large quantities are matched fairly across nearby workshops within your timeline.',
    step3Title: '3. Confirm and track batch',
    step3Body: 'Each workshop confirms capacity, you approve the order, and get a batch QR record.',
    categories: {
      brass: 'Brassware',
      metal: 'Metal & Hardware',
      glass: 'Glassware',
      wood: 'Woodcraft & Toys',
      perfume: 'Natural Attar',
      pottery: 'Pottery & Terracotta',
      textile: 'Handloom & Textiles',
      stone: 'Stone & Inlay',
      food: 'GI Food & Harvest',
      music: 'Musical Instruments',
      leather: 'Leather & Saddlery',
      craft: 'Heritage Crafts',
    },
    categorySub: {
      brass: 'Moradabad · Mirzapur · Bakhira',
      metal: 'Aligarh · Meerut · Jalesar',
      glass: 'Firozabad · Varanasi',
      wood: 'Saharanpur · Nagina · Mainpuri',
      perfume: 'Kannauj',
      pottery: 'Khurja · Nizamabad · Gorakhpur',
      textile: 'Varanasi · Lucknow · Bhadohi',
      stone: 'Agra · Banda · Chunar',
      food: 'Siddharthnagar · Hathras · Varanasi',
      music: 'Amroha · Pilibhit · Varanasi',
      leather: 'Agra · Kanpur Nagar',
      craft: 'Mathura · Prayagraj · Kalpi',
    },
    districtCountSuffix: 'GI tags',
    perPiece: 'per piece',
    availableUnits: 'available',
    readyInDays: 'Ready in {days} days',
    breadcrumbHome: 'Home',
    breadcrumbProducts: 'All GI crafts',
    breadcrumbTrending: 'Trending',
    productsHeading: 'GI Craft & Produce Directory',
    productsCount: '{count} items',
    filterAll: 'All',
    filterCategory: 'Category',
    filterDistrict: 'District',
    filterGiLogoOnly: 'GI Logo only',
    sortLabel: 'Sort by',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    sortLeadAsc: 'Fastest ready time',
    sortRatingDesc: 'Highest producer rating',
    clearFilters: 'Clear filters',
    noProductsMatch: 'No GI items match your current filters.',
    noProductsMatchHint: 'Try clearing a filter or searching by district or craft name.',
    loadingCatalog: 'Loading craft catalog...',
    errorTitle: 'Could not load catalog data',
    errorRetry: 'Try again',
    seedBannerTitle: 'Firestore database is ready for sample data',
    seedBannerBody:
      'Save core live sample producers and crafts into Firestore. The full 42-district UP GI registry is already searchable below.',
    seedAction: 'Load sample catalog',
    seedInProgress: 'Loading sample catalog...',
    seedSuccess: 'Core sample catalog saved to Firestore.',
    seedAlreadyDone: 'Core sample catalog is already saved in Firestore.',
    previewNoticeTitle: 'Full 42-district UP GI directory ready to browse',
    previewNoticeBody:
      'All 82 UP GI registry entries are searchable now. Click "Load sample catalog" once to save the core studio dataset into Firestore.',
    firestoreLiveLabel: 'Live Firestore core + full 42-district UP GI registry',
    detailBackToProducts: 'Back to catalog',
    detailPriceLabel: 'Indicative price per piece',
    detailCapacityLabel: 'Available capacity',
    detailLeadTimeLabel: 'Production lead time',
    detailUpdatedLabel: 'Capacity updated',
    detailProducerLabel: 'Producer workshop',
    detailRatingLabel: 'Producer rating',
    detailVerificationLabel: 'Verification status',
    detailVerificationNote:
      'All demo workshops are marked Not Yet Verified. Real GI verification happens offline before production.',
    detailStoryHeading: 'GI Heritage & Story',
    detailBulkCta: 'Request bulk order',
    detailAskAiCta: 'Ask Sahayak about this GI item',
    detailEstimateLabel: 'Estimated total for 100 pieces',
    detailNotFoundTitle: 'Product not found',
    detailNotFoundBody: 'This craft item could not be found in the current catalog.',
    trendingTitle: 'Trending GI Crafts & Harvests',
    trendingSubtitle:
      'Most-explored heritage crafts and seasonal GI produce across Uttar Pradesh.',
    trendingTopClustersHeading: 'Most-tagged GI districts',
    trendingPicksHeading: 'Featured trending GI picks',
    trendingVaranasiTitle: 'Varanasi leads with 23 GI tags',
    trendingVaranasiSubtitle:
      'From Banaras Brocades & Sarees and Gulabi Meenakari to Tabla, Shehnai, Langda Aam, and Tirangi Barfi.',
    trendingVaranasiCta: 'Explore all 23 Varanasi items',
    trendingRankPrefix: 'Top',
    trendingNotice: 'Curated sample data · Rankings reflect showcase highlights, not live sales.',
    phaseNotePrefix: 'Upcoming phase',
    phaseOrderTitle: 'Bulk order builder (Phase 3)',
    phaseOrderBody:
      'In Phase 3, you will describe your bulk requirement in Hindi or English and review AI-parsed fields before matching producers.',
    phaseOrderBack: 'Back to home',
    phaseProducerTitle: 'Producer reply board (Phase 5)',
    phaseProducerBody:
      'Artisans will pick their demo workshop here and reply "Yes, I can" or "No" using atomic Firestore transactions.',
    phaseOrdersTitle: 'My bulk orders (Phases 4–6)',
    phaseOrdersBody:
      'Supplier split views, order confirmations, and batch QR links will appear here once Phases 4–6 are enabled.',
    phaseBatchTitle: 'Batch QR record (Phase 6)',
    phaseBatchBody: 'Confirmed orders generate a single batch code and scannable QR record here.',
    qrNote: 'A QR code alone does not prove GI authenticity.',
    footerDisclaimer: 'Sample data · All workshops marked Not Yet Verified',
    authTitle: 'Welcome to KalasanskritiBazar',
    authSubtitle: 'Sign in simply with Google or email to save your profile, role, and craft activity in Firebase.',
    authTabSignIn: 'Sign in',
    authTabSignUp: 'Create account',
    authGoogleButton: 'Continue with Google',
    authOrDivider: 'or use email',
    authNameLabel: 'Full name',
    authNamePlaceholder: 'e.g. Ramesh Kumar',
    authEmailLabel: 'Email address',
    authEmailPlaceholder: 'you@example.com',
    authPasswordLabel: 'Password',
    authPasswordPlaceholder: 'At least 6 characters',
    authRoleLabel: 'I am joining as',
    authRoleBuyer: 'Buyer / Business',
    authRoleArtisan: 'Artisan / Producer',
    authDistrictLabel: 'Your district',
    authDistrictOptional: 'Optional',
    authSubmitSignIn: 'Sign in with email',
    authSubmitSignUp: 'Create free account',
    authBusy: 'Please wait...',
    authProfileTitle: 'Your Account',
    authProfileSaved: 'Saved in Firebase Firestore',
    authEmailUnverifiedNote: 'Your email is not yet verified. Check your inbox or resend the link.',
    authSendVerifyButton: 'Send verification email',
    authVerifySent: 'Verification email sent. Please check your inbox.',
    authSignOut: 'Sign out',
    authMemberSince: 'Joined',
    authLastLogin: 'Last sign in',
    authLoginCount: 'Total sign-ins',
    authProviderLabel: 'Sign-in method',
    authProviderGoogle: 'Google Account',
    authProviderEmail: 'Email & Password',
    authSaveProfile: 'Save profile details',
    authSavedSuccess: 'Profile updated in Firebase.',
    authEmailDisabledHint:
      'Email/Password sign-in is not yet enabled in the Firebase Console. Please enable it under Authentication > Sign-in method, or use Continue with Google.',
    authTrustNote: 'Passwords are managed securely by Firebase Authentication and never stored in our database.',
    chatFabLabel: 'Sahayak',
    chatTitle: 'Sahayak',
    chatSubtitle: 'Your craft guide & order assistant',
    chatPlaceholder: 'Ask about a craft, district, or bulk order...',
    chatSend: 'Send',
    chatClose: 'Close assistant',
    chatClear: 'Clear chat',
    chatThinking: 'Looking through workshops & GI crafts...',
    chatWelcome:
      'Namaste! Tell me what craft, district, or gift quantity you have in mind. I can show you authentic options, open pages for you, or split a bulk order across workshops.',
    chatError: 'I could not connect just now. Please try again in a moment.',
    chatMicStart: 'Speak command',
    chatMicStop: 'Stop listening',
    chatQuickQuestions: [
      'Order 1000 brass diyas for Lucknow within 20 days',
      'Find GI Logo crafts under ₹1000',
      'Show me Varanasi crafts',
      'Switch language to Hindi',
    ],
    faqItems: [
      {
        q: 'How many districts and GI products are listed?',
        a: 'All 42 Uttar Pradesh GI districts (82 GI registry entries, including 23 from Varanasi, plus 24 core UP studio crafts) are searchable by district, category, and GI Logo.',
      },
      {
        q: 'How does bulk ordering help small village artisans?',
        a: 'No single workshop has to carry a huge order alone. A 1,000-piece brass diya request splits fairly across multiple Moradabad workshops within your deadline.',
      },
      {
        q: 'Are the workshops officially GI verified yet?',
        a: 'Every workshop in this demo is clearly labeled Sample data and Not Yet Verified. A QR code alone does not prove GI authenticity.',
      },
      {
        q: 'How do I create an account or sign in?',
        a: 'Open Account in the top bar. You can continue with Google in one tap or register using your email and password. Profile info and login history save safely in Firebase.',
      },
    ],
  },
  hi: {
    brandName: 'कलासंस्कृतिबाज़ार',
    tagline: 'भारत की विरासत, कारीगरों और खरीदारों को एक साथ लाना।',
    searchPlaceholder: 'आगरा दरी, अलीगढ़ ताला, बनारस सिल्क, काला नमक खोजें...',
    searchButton: 'खोजें',
    langSwitchLabel: 'EN / हिं',
    langSwitchAria: 'भाषा अंग्रेज़ी में बदलें',
    navHome: 'होम',
    navCategories: 'शिल्प',
    navTrending: 'ट्रेंडिंग',
    navOrder: 'थोक ऑर्डर',
    navMyOrders: 'मेरे ऑर्डर',
    navProducer: 'कारीगर',
    navAccount: 'खाता',
    navSignIn: 'लॉगिन',
    sampleDataLabel: 'नमूना डेटा',
    notYetVerified: 'अभी सत्यापित नहीं',
    giLogoLabel: 'GI लोगो',
    heroCta: 'थोक पूछताछ शुरू करें',
    heroSecondaryCta: 'शिल्प संग्रह देखें',
    heroPrevAria: 'पिछला बैनर',
    heroNextAria: 'अगला बैनर',
    heroPauseAria: 'बैनर स्लाइड रोकें',
    heroPlayAria: 'बैनर स्लाइड शुरू करें',
    heroSlideAria: 'बैनर दिखाएँ',
    heroSlides: [
      {
        kicker: 'मुरादाबाद · वाराणसी · 42 यूपी GI क्लस्टर',
        title: 'गांव की कार्यशाला से शहर तक — भरोसेमंद यूपी शिल्प संग्रह',
        subtitle:
          'मुरादाबाद पीतल दीये, बनारसी ब्रोकेड, खुर्जा व निज़ामाबाद पॉटरी और काला नमक चावल सीधे कार्यशालाओं से फुटकर या थोक ऑर्डर में पाएँ।',
        cta: 'थोक पूछताछ शुरू करें',
        ctaTo: '/order',
        secondaryLabel: 'शिल्प संग्रह देखें',
        secondaryTo: '/products',
        imageKey: 'hero',
      },
      {
        kicker: 'ट्रेंडिंग विशेष · वाराणसी',
        title: 'वाराणसी के सभी 23 GI टैग देखें',
        subtitle:
          'बनारस ब्रोकेड व साड़ियाँ, गुलाबी मीनाकारी, तबला, शहनाई, कांच मोती, लंगड़ा आम और तिरंगी बर्फी।',
        cta: 'वाराणसी के 23 उत्पाद देखें',
        ctaTo: '/products?district=Varanasi',
        secondaryLabel: 'ट्रेंडिंग देखें',
        secondaryTo: '/trending',
        imageKey: 'varanasi',
      },
      {
        kicker: 'पॉटरी एवं सिरेमिक विरासत',
        title: 'खुर्जा, निज़ामाबाद और चुनार पॉटरी',
        subtitle:
          'उत्तर प्रदेश की स्थानीय कार्यशालाओं से सीधे ग्लेज़्ड स्टोनवेयर, ब्लैक क्ले पॉटरी और टेराकोटा का थोक ऑर्डर करें।',
        cta: 'पॉटरी देखें',
        ctaTo: '/products?category=pottery',
        secondaryLabel: 'थोक ऑर्डर करें',
        secondaryTo: '/order',
        imageKey: 'pottery',
      },
      {
        kicker: 'हथकरघा एवं कढ़ाई क्लस्टर',
        title: 'लखनऊ चिकनकारी, ज़रदोज़ी, मऊ साड़ी और फ़र्रुख़ाबाद प्रिंट',
        subtitle:
          'त्योहारों और रिटेल के लिए उत्तर प्रदेश के बुनकर एवं कढ़ाई समूहों से सीधे जुड़ें।',
        cta: 'वस्त्र संग्रह देखें',
        ctaTo: '/products?category=textile',
        secondaryLabel: 'ट्रेंडिंग देखें',
        secondaryTo: '/trending',
        imageKey: 'chikankari',
      },
      {
        kicker: 'थोक ऑर्डर बँटवारा',
        title: '1,000+ पीतल दीये कई कार्यशालाओं में सही ढंग से बाँटें',
        subtitle:
          'मुरादाबाद पीतल, मिर्ज़ापुर पीतल बर्तन और बखिरा ब्रासवेयर कीमत और समय-सीमा अनुसार मिलान किए जाते हैं।',
        cta: 'थोक ऑर्डर शुरू करें',
        ctaTo: '/order',
        secondaryLabel: 'पीतल शिल्प देखें',
        secondaryTo: '/products?category=brass',
        imageKey: 'brass',
      },
    ],
    sectionCategories: 'शिल्प श्रेणी के अनुसार देखें',
    sectionDistricts: 'प्रमुख शिल्प क्लस्टर',
    sectionAllDistrictsHeading: 'सभी 42+ GI जिले एक नज़र में',
    sectionAllDistrictsSub: 'हर जिले के GI उत्पाद देखने के लिए किसी भी जिले पर टैप करें।',
    sectionFeatured: 'प्रमुख स्टूडियो संग्रह',
    sectionViewAll: 'सभी देखें',
    sectionViewTrending: 'ट्रेंडिंग देखें',
    sectionHowItWorks: 'सिर्फ 3 सरल चरणों में काम',
    sectionFaqHeading: 'अक्सर पूछे जाने वाले सवाल',
    sectionFaqSubtitle: 'कोई और सवाल है? हमारे सहायक से हिंदी या अंग्रेज़ी में पूछें।',
    sectionFaqOpenChat: 'सहायक से पूछें',
    step1Title: '1. अपनी ज़रूरत बताएँ',
    step1Body: 'मात्रा, शिल्प, शहर और डिलीवरी की तारीख हिंदी या अंग्रेज़ी में लिखें या बोलें।',
    step2Title: '2. कारीगरों में बँटवारा',
    step2Body: 'समय-सीमा के भीतर उपलब्ध कार्यशालाओं में बड़ा ऑर्डर अपने आप बाँट दिया जाता है।',
    step3Title: '3. पुष्टि करें और बैच QR पाएँ',
    step3Body: 'प्रत्येक कारीगर स्वीकृति देता है, आप पुष्टि करते हैं और बैच QR रिकॉर्ड बनता है।',
    categories: {
      brass: 'पीतल शिल्प',
      metal: 'धातु एवं हार्डवेयर',
      glass: 'कांच शिल्प',
      wood: 'काष्ठ शिल्प एवं खिलौने',
      perfume: 'प्राकृतिक इत्र',
      pottery: 'पॉटरी एवं टेराकोटा',
      textile: 'हथकरघा एवं वस्त्र',
      stone: 'पत्थर एवं पच्चीकारी',
      food: 'GI खाद्य एवं उपज',
      music: 'वाद्य यंत्र',
      leather: 'चमड़ा एवं सैडलरी',
      craft: 'विरासत शिल्प',
    },
    categorySub: {
      brass: 'मुरादाबाद · मिर्ज़ापुर · बखिरा',
      metal: 'अलीगढ़ · मेरठ · जलेसर',
      glass: 'फिरोज़ाबाद · वाराणसी',
      wood: 'सहारनपुर · नगीना · मैनपुरी',
      perfume: 'कन्नौज',
      pottery: 'खुर्जा · निज़ामाबाद · गोरखपुर',
      textile: 'वाराणसी · लखनऊ · भदोही',
      stone: 'आगरा · बांदा · चुनार',
      food: 'सिद्धार्थनगर · हाथरस · वाराणसी',
      music: 'अमरोहा · पीलीभीत · वाराणसी',
      leather: 'आगरा · कानपुर नगर',
      craft: 'मथुरा · प्रयागराज · कालपी',
    },
    districtCountSuffix: 'GI टैग',
    perPiece: 'प्रति नग',
    availableUnits: 'उपलब्ध',
    readyInDays: '{days} दिनों में तैयार',
    breadcrumbHome: 'होम',
    breadcrumbProducts: 'सभी GI शिल्प',
    breadcrumbTrending: 'ट्रेंडिंग',
    productsHeading: 'GI शिल्प एवं उत्पाद सूची',
    productsCount: '{count} उत्पाद',
    filterAll: 'सभी',
    filterCategory: 'श्रेणी',
    filterDistrict: 'जिला',
    filterGiLogoOnly: 'केवल GI लोगो',
    sortLabel: 'क्रमबद्ध करें',
    sortPriceAsc: 'कीमत: कम से अधिक',
    sortPriceDesc: 'कीमत: अधिक से कम',
    sortLeadAsc: 'सबसे कम तैयारी समय',
    sortRatingDesc: 'उच्चतम कारीगर रेटिंग',
    clearFilters: 'फ़िल्टर हटाएँ',
    noProductsMatch: 'इन फ़िल्टर के अनुसार कोई GI उत्पाद नहीं मिला।',
    noProductsMatchHint: 'फ़िल्टर हटाकर या किसी जिले/शिल्प के नाम से खोजें।',
    loadingCatalog: 'शिल्प सूची लोड हो रही है...',
    errorTitle: 'सूची लोड नहीं हो सकी',
    errorRetry: 'फिर प्रयास करें',
    seedBannerTitle: 'नमूना डेटा के लिए Firestore तैयार है',
    seedBannerBody:
      'मुख्य कार्यशालाओं और उत्पादों को Firestore में सेव करें। सभी 42 यूपी जिलों की GI सूची पहले से खोजने योग्य है।',
    seedAction: 'नमूना सूची लोड करें',
    seedInProgress: 'नमूना सूची लोड हो रही है...',
    seedSuccess: 'मुख्य नमूना सूची Firestore में सेव हो गई।',
    seedAlreadyDone: 'मुख्य नमूना सूची पहले से Firestore में मौजूद है।',
    previewNoticeTitle: 'सभी 42 यूपी जिलों की GI सूची उपलब्ध है',
    previewNoticeBody:
      'सभी 82 यूपी GI रजिस्ट्री उत्पाद अभी खोजें। मुख्य स्टूडियो डेटा को Firestore में सेव करने हेतु एक बार बटन दबाएँ।',
    firestoreLiveLabel: 'लाइव Firestore + सभी 42 यूपी जिलों की GI सूची',
    detailBackToProducts: 'सूची पर वापस जाएँ',
    detailPriceLabel: 'अनुमानित कीमत (प्रति नग)',
    detailCapacityLabel: 'उपलब्ध क्षमता',
    detailLeadTimeLabel: 'तैयारी में समय',
    detailUpdatedLabel: 'क्षमता अंतिम अपडेट',
    detailProducerLabel: 'कारीगर कार्यशाला',
    detailRatingLabel: 'कारीगर रेटिंग',
    detailVerificationLabel: 'सत्यापन स्थिति',
    detailVerificationNote:
      'सभी डेमो कार्यशालाएँ "अभी सत्यापित नहीं" के रूप में चिह्नित हैं। असली GI सत्यापन ऑफ़लाइन होता है।',
    detailStoryHeading: 'GI विरासत एवं जानकारी',
    detailBulkCta: 'थोक ऑर्डर का अनुरोध करें',
    detailAskAiCta: 'इस GI उत्पाद के बारे में सहायक से पूछें',
    detailEstimateLabel: '100 नग का अनुमानित कुल मूल्य',
    detailNotFoundTitle: 'उत्पाद नहीं मिला',
    detailNotFoundBody: 'यह शिल्प उत्पाद वर्तमान सूची में उपलब्ध नहीं है।',
    trendingTitle: 'ट्रेंडिंग GI शिल्प एवं उपज',
    trendingSubtitle:
      'उत्तर प्रदेश के सबसे लोकप्रिय विरासत शिल्प और मौसमी GI उत्पाद।',
    trendingTopClustersHeading: 'सबसे अधिक GI टैग वाले जिले',
    trendingPicksHeading: 'प्रमुख ट्रेंडिंग GI चयन',
    trendingVaranasiTitle: 'वाराणसी में सबसे अधिक 23 GI टैग',
    trendingVaranasiSubtitle:
      'बनारस ब्रोकेड व साड़ियों और गुलाबी मीनाकारी से लेकर तबला, शहनाई, लंगड़ा आम और तिरंगी बर्फी तक।',
    trendingVaranasiCta: 'वाराणसी के सभी 23 उत्पाद देखें',
    trendingRankPrefix: 'शीर्ष',
    trendingNotice: 'चयनित नमूना डेटा · ये रैंकिंग लाइव बिक्री नहीं, प्रमुख झलकियाँ दर्शाती हैं।',
    phaseNotePrefix: 'आगामी चरण',
    phaseOrderTitle: 'थोक ऑर्डर फ़ॉर्म (चरण 3)',
    phaseOrderBody:
      'चरण 3 में आप हिंदी या अंग्रेज़ी में अपनी आवश्यकता बताएँगे और AI द्वारा भरे गए विवरण की जाँच करेंगे।',
    phaseOrderBack: 'होम पर वापस जाएँ',
    phaseProducerTitle: 'कारीगर उत्तर बोर्ड (चरण 5)',
    phaseProducerBody:
      'कारीगर यहाँ अपनी कार्यशाला चुनकर Firestore लेन-देन से "हाँ, मैं कर सकता हूँ" या "नहीं" का उत्तर देंगे।',
    phaseOrdersTitle: 'मेरे थोक ऑर्डर (चरण 4–6)',
    phaseOrdersBody:
      'कारीगर बँटवारा, ऑर्डर पुष्टि और बैच QR लिंक चरण 4–6 में यहाँ दिखाई देंगे।',
    phaseBatchTitle: 'बैच QR रिकॉर्ड (चरण 6)',
    phaseBatchBody: 'पुष्ट ऑर्डर यहाँ एक बैच कोड और स्कैन करने योग्य QR रिकॉर्ड बनाएँगे।',
    qrNote: 'केवल QR कोड GI प्रामाणिकता सिद्ध नहीं करता।',
    footerDisclaimer: 'नमूना डेटा · सभी कार्यशालाएँ अभी सत्यापित नहीं',
    authTitle: 'कलासंस्कृतिबाज़ार में स्वागत है',
    authSubtitle: 'अपना प्रोफ़ाइल, भूमिका और लॉगिन जानकारी Firebase में सुरक्षित रखने के लिए Google या ईमेल से लॉगिन करें।',
    authTabSignIn: 'लॉगिन करें',
    authTabSignUp: 'नया खाता बनाएँ',
    authGoogleButton: 'Google से आगे बढ़ें',
    authOrDivider: 'या ईमेल का उपयोग करें',
    authNameLabel: 'पूरा नाम',
    authNamePlaceholder: 'जैसे: रमेश कुमार',
    authEmailLabel: 'ईमेल पता',
    authEmailPlaceholder: 'you@example.com',
    authPasswordLabel: 'पासवर्ड',
    authPasswordPlaceholder: 'कम से कम 6 अक्षर',
    authRoleLabel: 'आप किस रूप में जुड़ रहे हैं',
    authRoleBuyer: 'खरीदार / व्यापारी',
    authRoleArtisan: 'कारीगर / उत्पादक',
    authDistrictLabel: 'आपका जिला',
    authDistrictOptional: 'वैकल्पिक',
    authSubmitSignIn: 'ईमेल से लॉगिन करें',
    authSubmitSignUp: 'मुफ़्त खाता बनाएँ',
    authBusy: 'कृपया प्रतीक्षा करें...',
    authProfileTitle: 'आपका खाता',
    authProfileSaved: 'Firebase Firestore में सुरक्षित',
    authEmailUnverifiedNote: 'आपका ईमेल अभी सत्यापित नहीं है। कृपया अपना इनबॉक्स देखें या लिंक दोबारा भेजें।',
    authSendVerifyButton: 'सत्यापन ईमेल भेजें',
    authVerifySent: 'सत्यापन ईमेल भेज दिया गया है। कृपया अपना इनबॉक्स जाँचें।',
    authSignOut: 'लॉगआउट करें',
    authMemberSince: 'शामिल हुए',
    authLastLogin: 'अंतिम लॉगिन',
    authLoginCount: 'कुल लॉगिन',
    authProviderLabel: 'लॉगिन माध्यम',
    authProviderGoogle: 'Google खाता',
    authProviderEmail: 'ईमेल और पासवर्ड',
    authSaveProfile: 'प्रोफ़ाइल जानकारी सेव करें',
    authSavedSuccess: 'प्रोफ़ाइल Firebase में अपडेट हो गई।',
    authEmailDisabledHint:
      'Firebase Console में Email/Password लॉगिन अभी चालू नहीं है। कृपया Authentication > Sign-in method में इसे चालू करें, या Google से लॉगिन करें।',
    authTrustNote: 'पासवर्ड Firebase Authentication द्वारा सुरक्षित रहते हैं और हमारे डेटाबेस में सेव नहीं होते।',
    chatFabLabel: 'सहायक',
    chatTitle: 'सहायक',
    chatSubtitle: 'आपका शिल्प मार्गदर्शक और ऑर्डर साथी',
    chatPlaceholder: 'शिल्प, जिला या थोक ऑर्डर के बारे में पूछें...',
    chatSend: 'भेजें',
    chatClose: 'बंद करें',
    chatClear: 'चैट साफ़ करें',
    chatThinking: 'कार्यशालाओं और GI शिल्पों की जाँच हो रही है...',
    chatWelcome:
      'नमस्ते! बताइए आप कौन-सा शिल्प, जिला या कितनी मात्रा में उपहार ढूँढ रहे हैं। मैं आपके लिए सही विकल्प दिखा सकता हूँ, पेज खोल सकता हूँ या थोक ऑर्डर बाँट सकता हूँ।',
    chatError: 'अभी संपर्क नहीं हो पाया। कृपया थोड़ी देर में फिर कोशिश करें।',
    chatMicStart: 'बोलकर आदेश दें',
    chatMicStop: 'सुनना बंद करें',
    chatQuickQuestions: [
      'लखनऊ के लिए 20 दिनों में 1000 पीतल दीये ऑर्डर करो',
      '₹1000 से कम के GI लोगो शिल्प दिखाओ',
      'पेज पर वाराणसी के शिल्प दिखाओ',
      'Switch language to English',
    ],
    faqItems: [
      {
        q: 'कुल कितने जिले और GI उत्पाद उपलब्ध हैं?',
        a: 'सभी 42 उत्तर प्रदेश GI जिले (82 GI रजिस्ट्री प्रविष्टियाँ, वाराणसी के 23 सहित, और 24 मुख्य यूपी स्टूडियो शिल्प) जिला, श्रेणी और GI लोगो के अनुसार खोजे जा सकते हैं।',
      },
      {
        q: 'थोक ऑर्डर गांव के छोटे कारीगरों की मदद कैसे करता है?',
        a: 'किसी एक कारीगर को पूरा बड़ा ऑर्डर नहीं उठाना पड़ता। उदाहरण के लिए 1,000 पीतल दीये कई मुरादाबादी कार्यशालाओं में समय-सीमा के अनुसार बाँट दिए जाते हैं।',
      },
      {
        q: 'क्या सभी कार्यशालाएँ आधिकारिक रूप से GI सत्यापित हैं?',
        a: 'इस डेमो की सभी कार्यशालाएँ "नमूना डेटा" और "अभी सत्यापित नहीं" के रूप में चिह्नित हैं। केवल QR कोड GI प्रामाणिकता सिद्ध नहीं करता।',
      },
      {
        q: 'नया खाता कैसे बनाएँ या लॉगिन कैसे करें?',
        a: 'ऊपर दिए गए "लॉगिन" बटन को दबाएँ। आप एक क्लिक में Google से या अपने ईमेल और पासवर्ड से जुड़ सकते हैं। आपकी प्रोफ़ाइल और लॉगिन इतिहास Firebase में सुरक्षित रहता है।',
      },
    ],
  },
};

export function getDistrictLabel(district: string, lang: Language, map: Record<string, string>): string {
  return lang === 'hi' ? (map[district] ?? district) : district;
}

export function getCategoryLabel(category: CraftCategory, lang: Language): string {
  return translations[lang].categories[category] ?? category;
}

