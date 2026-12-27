import type { Producer, Product } from '../types/catalog';

const HERO_WORKSHOP_IMAGE = '/src/assets/images/heritage_workshop_hero_1798404352405.jpg';
const HERO_STUDIO_IMAGE = '/src/assets/images/hero_craft_banner_1798400952887.jpg';
const ARTISAN_HANDS_IMAGE = '/src/assets/images/moradabad_artisan_hands_1798404316711.jpg';
const PEACOCK_DIYA_IMAGE = '/src/assets/images/moradabad_peacock_diya_1798404316581.jpg';
const VARANASI_LOOM_IMAGE = '/src/assets/images/varanasi_handloom_hands_1798404318949.jpg';
const NIZAMABAD_CLAY_IMAGE = '/src/assets/images/nizamabad_clay_hands_1798404317110.jpg';
const BRASS_DIYA_IMAGE = '/src/assets/images/moradabad_brass_diya_1798400953111.jpg';
const BRASS_URLI_IMAGE = '/src/assets/images/moradabad_brass_urli_1798400953516.jpg';
const GLASS_VASE_IMAGE = '/src/assets/images/firozabad_glass_vases_1798400954852.jpg';
const WOOD_BOX_IMAGE = '/src/assets/images/saharanpur_wood_box_1798400954552.jpg';
const ATTAR_FLACON_IMAGE = '/src/assets/images/kannauj_attar_flacons_1798400954870.jpg';
const JAIPUR_POTTERY_IMAGE = '/src/assets/images/jaipur_blue_pottery_1798401865493.jpg';
const VARANASI_SILK_IMAGE = '/src/assets/images/varanasi_banarasi_silk_1798401867393.jpg';
const LUCKNOW_CHIKANKARI_IMAGE = '/src/assets/images/lucknow_chikankari_fabric_1798401868162.jpg';
const KHURJA_CERAMIC_IMAGE = '/src/assets/images/khurja_ceramic_ware_1798401866562.jpg';

export const STUDIO_IMAGES = {
  hero: HERO_WORKSHOP_IMAGE,
  heroStudio: HERO_STUDIO_IMAGE,
  artisanHands: ARTISAN_HANDS_IMAGE,
  peacockDiya: PEACOCK_DIYA_IMAGE,
  varanasiLoom: VARANASI_LOOM_IMAGE,
  nizamabadClay: NIZAMABAD_CLAY_IMAGE,
  brassDiya: BRASS_DIYA_IMAGE,
  brassUrli: BRASS_URLI_IMAGE,
  glassVase: GLASS_VASE_IMAGE,
  woodBox: WOOD_BOX_IMAGE,
  attarFlacon: ATTAR_FLACON_IMAGE,
  jaipurPottery: JAIPUR_POTTERY_IMAGE,
  varanasiSilk: VARANASI_SILK_IMAGE,
  lucknowChikankari: LUCKNOW_CHIKANKARI_IMAGE,
  khurjaCeramic: KHURJA_CERAMIC_IMAGE,
} as const;

export const SAMPLE_UPDATED_AT_ISO = '2026-12-20T09:30:00.000Z';

export const SEED_PRODUCERS: Omit<Producer, 'createdBy'>[] = [
  {
    id: 'prod-moradabad-1',
    name: 'Aarav Metal Works',
    nameHi: 'आरव मेटल वर्क्स',
    district: 'Moradabad',
    craft: 'brass',
    verification: 'Not Yet Verified',
    rating: 4.8,
    isSampleData: true,
  },
  {
    id: 'prod-moradabad-2',
    name: 'Qasim Brass Guild',
    nameHi: 'कासिम ब्रास गिल्ड',
    district: 'Moradabad',
    craft: 'brass',
    verification: 'Not Yet Verified',
    rating: 4.6,
    isSampleData: true,
  },
  {
    id: 'prod-moradabad-3',
    name: 'Shastri Craft Foundry',
    nameHi: 'शास्त्री क्राफ्ट फाउंड्री',
    district: 'Moradabad',
    craft: 'brass',
    verification: 'Not Yet Verified',
    rating: 4.5,
    isSampleData: true,
  },
  {
    id: 'prod-moradabad-4',
    name: 'Noor Heritage Metals',
    nameHi: 'नूर हेरिटेज मेटल्स',
    district: 'Moradabad',
    craft: 'brass',
    verification: 'Not Yet Verified',
    rating: 4.7,
    isSampleData: true,
  },
  {
    id: 'prod-firozabad-1',
    name: 'Kanch Kala Cooperative',
    nameHi: 'कांच कला कोऑपरेटिव',
    district: 'Firozabad',
    craft: 'glass',
    verification: 'Not Yet Verified',
    rating: 4.6,
    isSampleData: true,
  },
  {
    id: 'prod-firozabad-2',
    name: 'Brij Glass Artisans',
    nameHi: 'ब्रज ग्लास आर्टिज़न्स',
    district: 'Firozabad',
    craft: 'glass',
    verification: 'Not Yet Verified',
    rating: 4.4,
    isSampleData: true,
  },
  {
    id: 'prod-saharanpur-1',
    name: 'Devbhoomi Wood Carvers',
    nameHi: 'देवभूमि वुड कार्वर्स',
    district: 'Saharanpur',
    craft: 'wood',
    verification: 'Not Yet Verified',
    rating: 4.7,
    isSampleData: true,
  },
  {
    id: 'prod-kannauj-1',
    name: 'Mitti & Sugandh House',
    nameHi: 'मिट्टी एवं सुगंध हाउस',
    district: 'Kannauj',
    craft: 'perfume',
    verification: 'Not Yet Verified',
    rating: 4.9,
    isSampleData: true,
  },
  {
    id: 'prod-jaipur-1',
    name: 'Neel Kala Pottery Studio',
    nameHi: 'नील कला पॉटरी स्टूडियो',
    district: 'Jaipur',
    craft: 'pottery',
    verification: 'Not Yet Verified',
    rating: 4.8,
    isSampleData: true,
  },
  {
    id: 'prod-varanasi-1',
    name: 'Kashi Loom Weavers',
    nameHi: 'काशी लूम वीवर्स',
    district: 'Varanasi',
    craft: 'textile',
    verification: 'Not Yet Verified',
    rating: 4.9,
    isSampleData: true,
  },
  {
    id: 'prod-lucknow-1',
    name: 'Awadh Chikankari Sangh',
    nameHi: 'अवध चिकनकारी संघ',
    district: 'Lucknow',
    craft: 'textile',
    verification: 'Not Yet Verified',
    rating: 4.7,
    isSampleData: true,
  },
  {
    id: 'prod-khurja-1',
    name: 'Mitti Roop Ceramics',
    nameHi: 'मिट्टी रूप सिरेमिक्स',
    district: 'Khurja',
    craft: 'pottery',
    verification: 'Not Yet Verified',
    rating: 4.6,
    isSampleData: true,
  },
];

// Brass capacities: 350 + 300 + 280 + 220 + 180 + 150 = 1,480 units (> 1,000, max 350 <= 400).
// Brass diya capacities alone (items 1-4): 350 + 300 + 280 + 220 = 1,150 across 4 producers.
export const SEED_PRODUCTS: Omit<Product, 'createdBy'>[] = [
  {
    id: 'item-brass-1',
    producerId: 'prod-moradabad-1',
    name: 'Classic Floral Brass Diya',
    nameHi: 'पारंपरिक फूल पीतल दीया',
    category: 'brass',
    district: 'Moradabad',
    priceInr: 115,
    leadDays: 12,
    available: 350,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: BRASS_DIYA_IMAGE,
    story:
      'Sand-cast in solid yellow brass and finished with fine floral rim engraving by a family workshop in Moradabad. Suitable for festive gifting and bulk corporate hampers.',
    storyHi:
      'मुरादाबाद की पारिवारिक कार्यशाला में ठोस पीले पीतल से ढला और किनारों पर बारीक फूलों की नक्काशी से सजा। त्योहारों और थोक उपहार पैक के लिए उपयुक्त।',
    isSampleData: true,
  },
  {
    id: 'item-brass-2',
    producerId: 'prod-moradabad-2',
    name: 'Hand-Etched Brass Temple Diya',
    nameHi: 'हस्त-उत्कीर्ण पीतल मंदिर दीया',
    category: 'brass',
    district: 'Moradabad',
    priceInr: 128,
    leadDays: 15,
    available: 300,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: ARTISAN_HANDS_IMAGE,
    story:
      'Each oil lamp is turned on a manual lathe and hand-etched with traditional Moradabad nakshi motifs. Weighted base stays steady on stone and wooden altars.',
    storyHi:
      'प्रत्येक दीये को खराद पर आकार देकर पारंपरिक मुरादाबादी नक्काशी से उकेरा गया है। भारी आधार इसे पत्थर और लकड़ी के मंदिर पर स्थिर रखता है।',
    isSampleData: true,
  },
  {
    id: 'item-brass-3',
    producerId: 'prod-moradabad-3',
    name: 'Fluted Rim Brass Aarti Diya',
    nameHi: 'किनारीदार पीतल आरती दीया',
    category: 'brass',
    district: 'Moradabad',
    priceInr: 135,
    leadDays: 18,
    available: 280,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: ARTISAN_HANDS_IMAGE,
    story:
      'Wide-spout aarti lamp designed with a cool-grip curved brass handle and satin polish. Packed individually in recycled kraft sleeves for safe transit.',
    storyHi:
      'चौड़ी बत्ती और घुमावदार ठंडे हैंडल वाला आरती दीया, साटन पॉलिश के साथ। सुरक्षित परिवहन के लिए प्रत्येक दीया क्राफ्ट पेपर कवर में पैक होता है।',
    isSampleData: true,
  },
  {
    id: 'item-brass-4',
    producerId: 'prod-moradabad-4',
    name: 'Peacock Handle Brass Diya',
    nameHi: 'मोर हैंडल पीतल दीया',
    category: 'brass',
    district: 'Moradabad',
    priceInr: 150,
    leadDays: 20,
    available: 220,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: PEACOCK_DIYA_IMAGE,
    story:
      'Cast brass diya featuring a sculpted peacock thumb-rest inspired by heritage North Indian metalwork. Natural matte finish ages gracefully with care.',
    storyHi:
      'उत्तर भारत की पारंपरिक धातु कला से प्रेरित मोर आकार के हैंडल वाला ढला हुआ पीतल दीया। इसकी प्राकृतिक मैट चमक समय के साथ और निखरती है।',
    isSampleData: true,
  },
  {
    id: 'item-brass-5',
    producerId: 'prod-moradabad-1',
    name: 'Hammered Lotus Brass Urli',
    nameHi: 'हथौड़े से बना कमल पीतल उरली',
    category: 'brass',
    district: 'Moradabad',
    priceInr: 680,
    leadDays: 22,
    available: 180,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: BRASS_URLI_IMAGE,
    story:
      'Wide centerpiece bowl shaped by rhythmic hand-hammering with two cast lotus handles. Popular for hotel lobbies, courtyards, and festive decor sets.',
    storyHi:
      'हाथ की हथौड़ी से आकार दिया गया चौड़ा उरली कटोरा, दोनों ओर ढले हुए कमल हैंडल के साथ। होटल लॉबी, आंगन और त्योहार की सजावट के लिए लोकप्रिय।',
    isSampleData: true,
  },
  {
    id: 'item-brass-6',
    producerId: 'prod-moradabad-2',
    name: 'Carved Brass Pooja Bell',
    nameHi: 'नक्काशीदार पीतल पूजा घंटी',
    category: 'brass',
    district: 'Moradabad',
    priceInr: 240,
    leadDays: 14,
    available: 150,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: BRASS_URLI_IMAGE,
    story:
      'Bell-metal alloy tuned for a clear resonant chime and paired with a finely ribbed vertical handle. Produced in consistent small batches.',
    storyHi:
      'स्पष्ट और मधुर ध्वनि के लिए ढली गई पीतल घंटी, मजबूत नक्काशीदार हत्थे के साथ। एकसमान गुणवत्ता के छोटे बैच में तैयार।',
    isSampleData: true,
  },
  {
    id: 'item-glass-1',
    producerId: 'prod-firozabad-1',
    name: 'Hand-Blown Amber Glass Vase',
    nameHi: 'हाथ से बना एम्बर कांच फूलदान',
    category: 'glass',
    district: 'Firozabad',
    priceInr: 420,
    leadDays: 16,
    available: 240,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: GLASS_VASE_IMAGE,
    story:
      'Mouth-blown by skilled furnace teams in Firozabad using warm amber tinted glass. Each vessel displays gentle organic variation in wall thickness.',
    storyHi:
      'फिरोज़ाबाद के कुशल कारीगरों द्वारा भट्टी पर मुँह से फूंककर बनाया गया एम्बर रंग का कांच फूलदान। हर पीस में हल्का प्राकृतिक अंतर इसकी पहचान है।',
    isSampleData: true,
  },
  {
    id: 'item-glass-2',
    producerId: 'prod-firozabad-2',
    name: 'Indigo Ribbed Glass Lantern',
    nameHi: 'नीला धारीदार कांच लालटेन',
    category: 'glass',
    district: 'Firozabad',
    priceInr: 380,
    leadDays: 14,
    available: 260,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: GLASS_VASE_IMAGE,
    story:
      'Fluted indigo glass shade molded to cast soft striped light patterns from a tea-light or pillar candle. Tested for even rim thickness.',
    storyHi:
      'मोमबत्ती या दीये से नरम धारीदार रोशनी बिखेरने के लिए ढाला गया नीला धारीदार कांच लालटेन। किनारे की मोटाई एकसमान रखी जाती है।',
    isSampleData: true,
  },
  {
    id: 'item-glass-3',
    producerId: 'prod-firozabad-1',
    name: 'Frosted Tea-Light Glass Holder',
    nameHi: 'फ्रॉस्टेड कांच दीया होल्डर',
    category: 'glass',
    district: 'Firozabad',
    priceInr: 160,
    leadDays: 10,
    available: 390,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: GLASS_VASE_IMAGE,
    story:
      'Matte sand-blasted cylindrical holder crafted for warm tabletop glow during weddings and hospitality events. Nest-packed in corrugated trays.',
    storyHi:
      'विवाह और आतिथ्य आयोजनों में मेज़ की सौम्य रोशनी के लिए सैंड-ब्लास्टेड मैट कांच होल्डर। सुरक्षित नालीदार ट्रे में पैक किया जाता है।',
    isSampleData: true,
  },
  {
    id: 'item-wood-1',
    producerId: 'prod-saharanpur-1',
    name: 'Jali Carved Sheesham Keepsake Box',
    nameHi: 'जाली नक्काशी शीशम डिब्बा',
    category: 'wood',
    district: 'Saharanpur',
    priceInr: 540,
    leadDays: 18,
    available: 180,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: WOOD_BOX_IMAGE,
    story:
      'Seasoned sheesham wood jewelry box topped with open-lattice floral jali carving and solid brass clasp. Oiled by hand with beeswax blend.',
    storyHi:
      'सुखाई गई शीशम की लकड़ी से बना डिब्बा, ढक्कन पर बारीक फूलों की जाली नक्काशी और पीतल के क्लैस्प के साथ। हाथ से प्राकृतिक मोम पॉलिश की गई है।',
    isSampleData: true,
  },
  {
    id: 'item-wood-2',
    producerId: 'prod-saharanpur-1',
    name: 'Inlaid Wooden Serving Tray',
    nameHi: 'जड़ाऊ लकड़ी की सर्विंग ट्रे',
    category: 'wood',
    district: 'Saharanpur',
    priceInr: 690,
    leadDays: 21,
    available: 140,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: WOOD_BOX_IMAGE,
    story:
      'Rectangular serving tray crafted from Saharanpur hardwood with subtle hand-cut border inlay and recessed side handles for balanced carrying.',
    storyHi:
      'सहारनपुर की मजबूत लकड़ी से बनी आयताकार सर्विंग ट्रे, किनारों पर बारीक जड़ाई और सहज पकड़ के लिए खांचों वाले हैंडल के साथ।',
    isSampleData: true,
  },
  {
    id: 'item-wood-3',
    producerId: 'prod-saharanpur-1',
    name: 'Hand-Turned Sheesham Incense Stand',
    nameHi: 'शीशम लकड़ी अगरबत्ती स्टैंड',
    category: 'wood',
    district: 'Saharanpur',
    priceInr: 195,
    leadDays: 12,
    available: 320,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: WOOD_BOX_IMAGE,
    story:
      'Slim ash-catching incense holder carved with small brass floral inlays. Lightweight and compact for retail gift boxes and wellness kits.',
    storyHi:
      'राख संभालने वाला पतला अगरबत्ती स्टैंड, छोटे पीतल फूलों की जड़ाई के साथ। गिफ्ट बॉक्स और वेलनेस किट के लिए हल्का और उपयुक्त।',
    isSampleData: true,
  },
  {
    id: 'item-perfume-1',
    producerId: 'prod-kannauj-1',
    name: 'Mitti Attar Glass Flacon (12 ml)',
    nameHi: 'मिट्टी इत्र कांच शीशी (12 मि.ली.)',
    category: 'perfume',
    district: 'Kannauj',
    priceInr: 360,
    leadDays: 10,
    available: 300,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: ATTAR_FLACON_IMAGE,
    story:
      'Sun-baked clay distilled in copper deg-bhapka stills over sandalwood base oil in Kannauj. Captures the calm earthy scent of first monsoon rain.',
    storyHi:
      'कन्नौज की पारंपरिक तांबे की देग-भपका विधि से धूप में पकी मिट्टी को चंदन तेल के आधार पर आसवित कर बनाया गया। पहली बारिश की भीनी खुशबू।',
    isSampleData: true,
  },
  {
    id: 'item-perfume-2',
    producerId: 'prod-kannauj-1',
    name: 'Gulab Rose Botanical Attar (12 ml)',
    nameHi: 'गुलाब प्राकृतिक इत्र (12 मि.ली.)',
    category: 'perfume',
    district: 'Kannauj',
    priceInr: 490,
    leadDays: 14,
    available: 220,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: ATTAR_FLACON_IMAGE,
    story:
      'Fresh early-morning Damask rose petals steam-distilled slowly into alcohol-free botanical oil. Bottled in thick clear glass with a brass screw cap.',
    storyHi:
      'सुबह तोड़ी गई ताज़ा गुलाब की पंखुड़ियों से बिना अल्कोहल के धीरे-धीरे आसवित प्राकृतिक इत्र। पीतल के ढक्कन वाली मोटी कांच शीशी में।',
    isSampleData: true,
  },
  {
    id: 'item-perfume-3',
    producerId: 'prod-kannauj-1',
    name: 'Khas Vetiver Summer Attar (12 ml)',
    nameHi: 'खस शीतल इत्र (12 मि.ली.)',
    category: 'perfume',
    district: 'Kannauj',
    priceInr: 440,
    leadDays: 15,
    available: 190,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: ATTAR_FLACON_IMAGE,
    story:
      'Clean green vetiver root distillate crafted for warm Indian summers. Traditional non-alcoholic formulation sealed in leak-resistant travel flacons.',
    storyHi:
      'गर्मी के मौसम के लिए खस की जड़ों से तैयार शांत, ठंडी और ताज़गी भरी सुगंध। बिना अल्कोहल का पारंपरिक इत्र सुरक्षित शीशी में।',
    isSampleData: true,
  },
  // ---- Jaipur (Blue Pottery) ----
  {
    id: 'item-pottery-1',
    producerId: 'prod-jaipur-1',
    name: 'Cobalt Floral Blue Pottery Vase',
    nameHi: 'कोबाल्ट फूल ब्लू पॉटरी फूलदान',
    category: 'pottery',
    district: 'Jaipur',
    priceInr: 580,
    leadDays: 18,
    available: 210,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: JAIPUR_POTTERY_IMAGE,
    story:
      'Hand-molded from quartz stone paste—without clay—and painted with mineral cobalt and turquoise botanical brushwork before low-temperature kiln firing.',
    storyHi:
      'बिना चिकनी मिट्टी के क्वार्ट्ज़ पत्थर के पेस्ट से हाथ से ढला और कोबाल्ट व फ़िरोज़ी खनिज रंगों से फूलों की चित्रकारी किया गया पारंपरिक जयपुरी फूलदान।',
    isSampleData: true,
  },
  {
    id: 'item-pottery-2',
    producerId: 'prod-jaipur-1',
    name: 'Hand-Painted Jaipur Wall Plate (10 in)',
    nameHi: 'हस्त-चित्रित जयपुरी वॉल प्लेट (10 इंच)',
    category: 'pottery',
    district: 'Jaipur',
    priceInr: 460,
    leadDays: 15,
    available: 260,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: JAIPUR_POTTERY_IMAGE,
    story:
      'Decorative glazed quartz plate finished with concentric Mughal-inspired vine borders. Includes rear hanging slot for boutique hotels and gifting.',
    storyHi:
      'पारंपरिक बेल-बूटे की किनारी वाली चमकदार क्वार्ट्ज़ सजावटी प्लेट। पीछे टाँगने का खांचा दिया गया है, होटल और उपहार सेट के लिए उत्तम।',
    isSampleData: true,
  },
  {
    id: 'item-pottery-3',
    producerId: 'prod-jaipur-1',
    name: 'Blue Pottery Ceramic Soap Dispenser',
    nameHi: 'ब्लू पॉटरी सिरेमिक सोप डिस्पेंसर',
    category: 'pottery',
    district: 'Jaipur',
    priceInr: 310,
    leadDays: 14,
    available: 300,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: JAIPUR_POTTERY_IMAGE,
    story:
      'Lead-free glazed bath dispenser painted in Jaipur floral patterns and topped with a brushed brass pump. Ideal for eco-resorts and homestays.',
    storyHi:
      'जयपुरी फूलों से सजा सीसा-रहित चमकदार सिरेमिक डिस्पेंसर, ब्रास पंप के साथ। होमस्टे और इको-रिसॉर्ट के लिए बेहद उपयोगी।',
    isSampleData: true,
  },
  // ---- Varanasi (Banarasi Silk Textile) ----
  {
    id: 'item-textile-1',
    producerId: 'prod-varanasi-1',
    name: 'Indigo Zari Banarasi Silk Stole',
    nameHi: 'नीला ज़री बनारसी सिल्क स्टोल',
    category: 'textile',
    district: 'Varanasi',
    priceInr: 1250,
    leadDays: 20,
    available: 160,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: VARANASI_LOOM_IMAGE,
    story:
      'Woven on wooden pit-looms in Varanasi with fine indigo mulberry silk and subtle antique-gold zari floral vines. Finished with hand-twisted tassels.',
    storyHi:
      'वाराणसी के पारंपरिक करघे पर नीले मलबरी सिल्क और हल्की एंटीक गोल्ड ज़री के फूलों की बुनाई से तैयार स्टोल। किनारों पर हाथ से बटी लटकन।',
    isSampleData: true,
  },
  {
    id: 'item-textile-2',
    producerId: 'prod-varanasi-1',
    name: 'Banarasi Brocade Cushion Cover (Set of 2)',
    nameHi: 'बनारसी ब्रोकेड कुशन कवर (2 का सेट)',
    category: 'textile',
    district: 'Varanasi',
    priceInr: 790,
    leadDays: 16,
    available: 200,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: VARANASI_SILK_IMAGE,
    story:
      'Woven zari brocade front paired with breathable cotton backing and concealed zipper closure. Crafted from surplus loom widths to reduce textile waste.',
    storyHi:
      'आगे बारीक ज़री ब्रोकेड और पीछे आरामदायक सूती कपड़ा, छिपी हुई ज़िप के साथ। कपड़े की बर्बादी घटाने हेतु बचे करघा टुकड़ों का भी सदुपयोग।',
    isSampleData: true,
  },
  {
    id: 'item-textile-3',
    producerId: 'prod-varanasi-1',
    name: 'Zari Border Handloom Table Runner',
    nameHi: 'ज़री किनारी हैंडलूम टेबल रनर',
    category: 'textile',
    district: 'Varanasi',
    priceInr: 980,
    leadDays: 18,
    available: 150,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: VARANASI_LOOM_IMAGE,
    story:
      'Two-meter dining runner woven by third-generation Varanasi weavers using deep indigo yarn and restrained metallic motifs.',
    storyHi:
      'वाराणसी के अनुभवी बुनकरों द्वारा गहरे नीले सूत और सौम्य ज़री डिज़ाइन में बुना गया दो मीटर का डाइनिंग टेबल रनर।',
    isSampleData: true,
  },
  // ---- Lucknow (Chikankari Textile) ----
  {
    id: 'item-textile-4',
    producerId: 'prod-lucknow-1',
    name: 'Hand-Embroidered Chikankari Stole',
    nameHi: 'हस्त-कढ़ाई चिकनकारी मलमल स्टोल',
    category: 'textile',
    district: 'Lucknow',
    priceInr: 640,
    leadDays: 17,
    available: 240,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: LUCKNOW_CHIKANKARI_IMAGE,
    story:
      'Breathable white cotton muslin hand-stitched by women artisans in Lucknow using traditional shadow-work bakhiya and floral murri stitches.',
    storyHi:
      'लखनऊ की महिला कारीगरों द्वारा पारंपरिक बखिया और मुर्री टांकों से हाथ से कढ़ाई किया गया हल्का और मुलायम सूती मलमल स्टोल।',
    isSampleData: true,
  },
  {
    id: 'item-textile-5',
    producerId: 'prod-lucknow-1',
    name: 'Chikankari Cotton Table Napkins (Set of 4)',
    nameHi: 'चिकनकारी सूती नैपकिन (4 का सेट)',
    category: 'textile',
    district: 'Lucknow',
    priceInr: 520,
    leadDays: 14,
    available: 280,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: LUCKNOW_CHIKANKARI_IMAGE,
    story:
      'Soft crisp cotton dining napkins accented with delicate white-on-white corner embroidery. Pre-washed for minimal shrinkage.',
    storyHi:
      'कोनों पर सफेद धागे की नाज़ुक कढ़ाई वाले मुलायम सूती डाइनिंग नैपकिन। सिकुड़न कम रखने के लिए पहले से धुले हुए।',
    isSampleData: true,
  },
  {
    id: 'item-textile-6',
    producerId: 'prod-lucknow-1',
    name: 'Awadh Embroidered Handkerchief Box (6 pcs)',
    nameHi: 'अवध कढ़ाई रूमाल सेट (6 नग)',
    category: 'textile',
    district: 'Lucknow',
    priceInr: 390,
    leadDays: 12,
    available: 320,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: LUCKNOW_CHIKANKARI_IMAGE,
    story:
      'Fine cambric cotton handkerchiefs with hand-rolled hems and delicate floral corner motifs, packed cleanly for festive gifting.',
    storyHi:
      'हाथ से मुड़े किनारों और कोने पर बारीक फूल कढ़ाई वाले मुलायम कॉटन रूमाल, त्योहारों पर उपहार के लिए साफ़-सुथरे बॉक्स में।',
    isSampleData: true,
  },
  // ---- Khurja (Glazed Ceramic Pottery) ----
  {
    id: 'item-pottery-4',
    producerId: 'prod-khurja-1',
    name: 'Glazed Stoneware Kulhad Set (6 pcs)',
    nameHi: 'ग्लेज़्ड स्टोनवेयर कुल्हड़ सेट (6 नग)',
    category: 'pottery',
    district: 'Khurja',
    priceInr: 480,
    leadDays: 12,
    available: 340,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: KHURJA_CERAMIC_IMAGE,
    story:
      'High-fired Khurja stoneware tea cups with exposed terracotta bases and indigo-speckled food-safe glaze. Microwave and dishwasher sturdy.',
    storyHi:
      'खुर्जा की भट्टी में उच्च तापमान पर पके स्टोनवेयर कुल्हड़, नीली छींटेदार फ़ूड-सेफ़ पॉलिश के साथ। चाय कैफ़े और घरों के लिए मजबूत और टिकाऊ।',
    isSampleData: true,
  },
  {
    id: 'item-pottery-5',
    producerId: 'prod-khurja-1',
    name: 'Speckled Ceramic Serving Bowl',
    nameHi: 'चितकबरा सिरेमिक सर्विंग बाउल',
    category: 'pottery',
    district: 'Khurja',
    priceInr: 390,
    leadDays: 14,
    available: 230,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: KHURJA_CERAMIC_IMAGE,
    story:
      'Generous wheel-thrown stoneware bowl blending warm sand clay with hand-dipped indigo mineral rim glaze. Crafted for restaurants and home tables.',
    storyHi:
      'चाक पर हाथ से बना चौड़ा स्टोनवेयर बाउल, किनारों पर नीले खनिज ग्लेज़ की परतों के साथ। रेस्तरां और रसोई दोनों के लिए उपयुक्त।',
    isSampleData: true,
  },
  {
    id: 'item-pottery-6',
    producerId: 'prod-khurja-1',
    name: 'Matte Terracotta & Cream Tea Mug',
    nameHi: 'मैट टेराकोटा और क्रीम चाय मग',
    category: 'pottery',
    district: 'Khurja',
    priceInr: 220,
    leadDays: 10,
    available: 380,
    capacityUpdatedAt: SAMPLE_UPDATED_AT_ISO,
    imageUrl: NIZAMABAD_CLAY_IMAGE,
    story:
      'Ergonomic ceramic coffee and chai mug crafted in Khurja with unglazed warm base grip and chip-resistant ivory interior.',
    storyHi:
      'पकड़ने में आरामदायक सिरेमिक चाय व कॉफी मग, नीचे प्राकृतिक टेराकोटा किनारा और अंदर टिकाऊ क्रीम कोटिंग।',
    isSampleData: true,
  },
];

export function getPreviewCatalog(): { producers: Producer[]; products: Product[] } {
  return {
    producers: SEED_PRODUCERS.map((p) => ({ ...p, createdBy: 'sample-preview' })),
    products: SEED_PRODUCTS.map((p) => ({ ...p, createdBy: 'sample-preview' })),
  };
}
