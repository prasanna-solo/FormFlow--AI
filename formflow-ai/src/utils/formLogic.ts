import type {
  DemoFormField,
  DemoFormTemplate,
  LanguageCode,
  LanguageOption,
} from '../types';

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'en-IN',
    label: 'Simple English',
    nativeLabel: 'Simple English',
    shortLabel: 'EN',
    englishName: 'Simple Indian English',
  },
  {
    code: 'hi-IN',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    shortLabel: 'HI',
    englishName: 'Hindi (Devanagari)',
  },
  {
    code: 'mr-IN',
    label: 'Marathi',
    nativeLabel: 'मराठी',
    shortLabel: 'MR',
    englishName: 'Marathi',
  },
  {
    code: 'ta-IN',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    shortLabel: 'TA',
    englishName: 'Tamil',
  },
];

export interface VoiceLike {
  name: string;
  lang: string;
  default?: boolean;
  localService?: boolean;
}

/**
 * Matches a SpeechSynthesisVoice for hi-IN, mr-IN, ta-IN, or en-IN.
 * Automatically falls back to an available English voice if regional voices
 * are missing on the user's device.
 */
export function selectBestVoice<T extends VoiceLike>(
  voices: T[],
  targetLang: LanguageCode
): { voice: T | null; usedFallbackEnglish: boolean } {
  if (!voices || voices.length === 0) {
    return { voice: null, usedFallbackEnglish: false };
  }

  const normalizedTarget = targetLang.toLowerCase();
  const baseTarget = normalizedTarget.split('-')[0];

  const exactMatch = voices.find(
    (v) => v.lang.toLowerCase() === normalizedTarget
  );
  if (exactMatch) {
    return { voice: exactMatch, usedFallbackEnglish: false };
  }

  const prefixMatch = voices.find(
    (v) => v.lang.toLowerCase().split('-')[0] === baseTarget
  );
  if (prefixMatch) {
    return { voice: prefixMatch, usedFallbackEnglish: false };
  }

  const englishPriority = ['en-in', 'en-gb', 'en-us'];
  for (const code of englishPriority) {
    const match = voices.find((v) => v.lang.toLowerCase() === code);
    if (match) {
      return { voice: match, usedFallbackEnglish: baseTarget !== 'en' };
    }
  }

  const anyEnglish = voices.find((v) =>
    v.lang.toLowerCase().startsWith('en')
  );
  if (anyEnglish) {
    return { voice: anyEnglish, usedFallbackEnglish: baseTarget !== 'en' };
  }

  const defaultVoice = voices.find((v) => v.default) ?? voices[0];
  return { voice: defaultVoice, usedFallbackEnglish: baseTarget !== 'en' };
}

export function clampPinCoords(
  xPercent: number,
  yPercent: number
): { xPercent: number; yPercent: number } {
  const clamp = (val: number) =>
    Math.min(97, Math.max(3, Math.round(val * 10) / 10));
  return {
    xPercent: clamp(xPercent),
    yPercent: clamp(yPercent),
  };
}

export function formatShortSpokenGuidance(text: string, maxWords = 14): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const words = cleaned.split(' ');
  if (words.length <= maxWords) return cleaned;
  return words.slice(0, maxWords).join(' ').replace(/[,:;]+$/, '');
}

export function getNextFieldIndex(currentIndex: number, total: number): number {
  if (total <= 0) return 0;
  if (currentIndex < 0 || currentIndex >= total - 1) return 0;
  return currentIndex + 1;
}

export const DEMO_FORM_FIELDS: DemoFormField[] = [
  {
    id: 'full-name',
    index: 0,
    label: 'Full Name (In Block Letters)',
    placeholder: 'Write in BLOCK LETTERS inside boxes',
    section: '1. Applicant Details',
    type: 'text',
    required: true,
    localized: {
      'en-IN': {
        shortVoice: 'Write your full name in block letters inside the boxes.',
        problemVoice: 'Skip titles like Mr or Mrs. Match your Aadhaar spelling.',
        detailedText:
          'Section 1 (Applicant Details): Enter your full legal name in CAPITAL block letters, one character per box, matching your official ID proof. Leave one empty box between words.',
        copyValue: 'FULL NAME IN BLOCK LETTERS',
      },
      'hi-IN': {
        shortVoice: 'बॉक्स में अपना पूरा नाम बड़े अक्षरों में लिखें।',
        problemVoice: 'श्री या श्रीमती न लिखें। आधार वाली स्पेलिंग लिखें।',
        detailedText:
          'भाग 1 (आवेदक विवरण): हर बॉक्स में एक अक्षर के हिसाब से अपना पूरा नाम अंग्रेजी के बड़े (BLOCK) अक्षरों में लिखें। शब्दों के बीच एक बॉक्स खाली छोड़ें।',
        copyValue: 'FULL NAME IN BLOCK LETTERS',
      },
      'mr-IN': {
        shortVoice: 'रकान्यात तुमचे पूर्ण नाव मोठ्या अक्षरांत लिहा.',
        problemVoice: 'श्री किंवा सौ लिहू नका. आधारवरील स्पेलिंग वापरा.',
        detailedText:
          'भाग 1 (अर्जदाराचा तपशील): प्रत्येक चौकटीत एक अक्षर याप्रमाणे तुमचे पूर्ण नाव मोठ्या (BLOCK) अक्षरांत लिहा आणि शब्दांमध्ये एक चौकट रिकामी ठेवा.',
        copyValue: 'FULL NAME IN BLOCK LETTERS',
      },
      'ta-IN': {
        shortVoice: 'கட்டங்களில் உங்கள் முழு பெயரை பெரிய எழுத்துகளில் எழுதுங்கள்.',
        problemVoice: 'திரு அல்லது திருமதி வேண்டாம். ஆதார் எழுத்துப்பிழை இன்றி எழுதுங்கள்.',
        detailedText:
          'பிரிவு 1 (விண்ணப்பதாரர் விவரம்): ஒவ்வொரு கட்டத்திலும் ஒரு எழுத்தாக உங்கள் முழு பெயரை ஆங்கில பெரிய எழுத்துகளில் (BLOCK LETTERS) எழுதவும்.',
        copyValue: 'FULL NAME IN BLOCK LETTERS',
      },
    },
  },
  {
    id: 'dob',
    index: 1,
    label: 'Date of Birth (DD / MM / YYYY)',
    placeholder: 'DD / MM / YYYY',
    section: '1. Applicant Details',
    type: 'text',
    required: true,
    localized: {
      'en-IN': {
        shortVoice: 'Fill Date of Birth boxes as day, month, and year.',
        problemVoice: 'Put day first, then month. Add zero before single digits.',
        detailedText:
          'Section 1 (Date of Birth): Fill the D D / M M / Y Y Y Y boxes with 2 digits for day, 2 digits for month, and 4 digits for birth year.',
        copyValue: 'DD / MM / YYYY',
      },
      'hi-IN': {
        shortVoice: 'जन्म तिथि के बॉक्स में दिन, महीना और पूरा साल लिखें।',
        problemVoice: 'पहले तारीख, फिर महीना। एक अंक के आगे शून्य लगाएं।',
        detailedText:
          'भाग 1 (जन्म तिथि): D D / M M / Y Y Y Y बॉक्स में पहले 2 अंक दिन, फिर 2 अंक महीना और अंत में 4 अंक जन्म वर्ष लिखें।',
        copyValue: 'DD / MM / YYYY',
      },
      'mr-IN': {
        shortVoice: 'जन्मतारखेच्या चौकटीत दिवस, महिना आणि चार अंकी वर्ष लिहा.',
        problemVoice: 'एक अंकी तारखेआधी शून्य लावा. आधी दिवस आणि मग महिना.',
        detailedText:
          'भाग 1 (जन्मतारीख): D D / M M / Y Y Y Y चौकटीत आधी 2 अंकी दिवस, मग 2 अंकी महिना आणि 4 अंकी जन्म वर्ष भरा.',
        copyValue: 'DD / MM / YYYY',
      },
      'ta-IN': {
        shortVoice: 'பிறந்த தேதி கட்டத்தில் நாள், மாதம், நான்கு இலக்க ஆண்டு எழுதுங்கள்.',
        problemVoice: 'முதலில் நாள், பிறகு மாதம். ஒற்றை எண்ணுக்கு முன் பூஜ்ஜியம் சேர்க்கவும்.',
        detailedText:
          'பிரிவு 1 (பிறந்த தேதி): D D / M M / Y Y Y Y கட்டங்களில் முதலில் 2 இலக்க நாள், பின்னர் 2 இலக்க மாதம் மற்றும் 4 இலக்க ஆண்டு எழுதவும்.',
        copyValue: 'DD / MM / YYYY',
      },
    },
  },
  {
    id: 'mobile',
    index: 2,
    label: 'Mobile Number (+91)',
    placeholder: '+91 is pre-printed · enter 10 digits',
    section: '1. Applicant Details',
    type: 'tel',
    required: true,
    localized: {
      'en-IN': {
        shortVoice: 'Plus ninety-one is printed; write ten mobile digits after it.',
        problemVoice: 'Do not write +91 inside the ten boxes. Just ten digits.',
        detailedText:
          'Section 1 (Mobile Number): The +91 country code is already printed on the form. Enter your active 10-digit mobile number across the 10 boxes.',
        copyValue: '+91 [10-DIGIT MOBILE]',
      },
      'hi-IN': {
        shortVoice: 'फॉर्म पर +91 छपा है, आगे दस अंकों का नंबर लिखें।',
        problemVoice: 'बॉक्स में +91 या 0 न लिखें, केवल दस अंक लिखें।',
        detailedText:
          'भाग 1 (मोबाइल नंबर): फॉर्म पर +91 पहले से छपा है। आगे दिए गए 10 बॉक्स में अपना चालू 10 अंकों का मोबाइल नंबर लिखें।',
        copyValue: '+91 [10-DIGIT MOBILE]',
      },
      'mr-IN': {
        shortVoice: 'फॉर्मवर +91 छापलेले आहे, पुढे दहा अंकी नंबर लिहा.',
        problemVoice: 'रकान्यात +91 किंवा 0 लिहू नका, फक्त दहा अंक लिहा.',
        detailedText:
          'भाग 1 (मोबाईल नंबर): फॉर्मवर +91 आधीच छापलेले आहे. पुढील 10 चौकटीत तुमचा चालू 10 अंकी मोबाईल क्रमांक लिहा.',
        copyValue: '+91 [10-DIGIT MOBILE]',
      },
      'ta-IN': {
        shortVoice: 'படிவத்தில் +91 உள்ளது; அடுத்து பத்து இலக்க மொபைல் எண் எழுதுங்கள்.',
        problemVoice: 'கட்டத்திற்குள் +91 அல்லது 0 வேண்டாம், பத்து இலக்கங்கள் மட்டும்.',
        detailedText:
          'பிரிவு 1 (மொபைல் எண்): +91 ஏற்கனவே அச்சிடப்பட்டுள்ளது. அடுத்த 10 கட்டங்களில் உங்கள் 10 இலக்க மொபைல் எண்ணை எழுதவும்.',
        copyValue: '+91 [10-DIGIT MOBILE]',
      },
    },
  },
  {
    id: 'aadhaar',
    index: 3,
    label: 'Aadhaar Number (12 Digits)',
    placeholder: 'XXXX - XXXX - XXXX',
    section: '1. Applicant Details',
    type: 'text',
    required: true,
    localized: {
      'en-IN': {
        shortVoice: 'Fill your twelve-digit Aadhaar number across the three dash-separated blocks.',
        problemVoice: 'No Aadhaar handy? You can provide your 16-digit Aadhaar VID.',
        detailedText:
          'Section 1 (Aadhaar Number): Write your 12-digit Aadhaar number across the three 4-digit groups separated by hyphens (XXXX - XXXX - XXXX).',
        copyValue: 'XXXX - XXXX - XXXX',
      },
      'hi-IN': {
        shortVoice: 'तीन हिस्सों में अपना बारह अंकों का आधार नंबर लिखें।',
        problemVoice: 'आधार न हो तो 16 अंकों की वर्चुअल आईडी दे सकते हैं।',
        detailedText:
          'भाग 1 (आधार नंबर): डैश से अलग तीन खंडों में अपना 12 अंकों का आधार नंबर (XXXX - XXXX - XXXX) साफ अक्षरों में भरें।',
        copyValue: 'XXXX - XXXX - XXXX',
      },
      'mr-IN': {
        shortVoice: 'तीन भागांत तुमचा बारा अंकी आधार क्रमांक लिहा.',
        problemVoice: 'आधार जवळ नसल्यास 16 अंकी व्हर्च्युअल आयडी देऊ शकता.',
        detailedText:
          'भाग 1 (आधार क्रमांक): तीन गटांत तुमचा 12 अंकी आधार क्रमांक (XXXX - XXXX - XXXX) खाडाखोड न करता लिहा.',
        copyValue: 'XXXX - XXXX - XXXX',
      },
      'ta-IN': {
        shortVoice: 'மூன்று பிரிவுகளில் உங்கள் பன்னிரண்டு இலக்க ஆதார் எண் எழுதுங்கள்.',
        problemVoice: 'ஆதார் இல்லையெனில் 16 இலக்க Virtual ID கொடுக்கலாம்.',
        detailedText:
          'பிரிவு 1 (ஆதார் எண்): மூன்று பிரிவுகளில் உங்கள் 12 இலக்க ஆதார் எண்ணை (XXXX - XXXX - XXXX) தெளிவாக எழுதவும்.',
        copyValue: 'XXXX - XXXX - XXXX',
      },
    },
  },
  {
    id: 'address',
    index: 4,
    label: 'Permanent Address (Line 1, Line 2, City, State & PIN)',
    placeholder: 'Line 1, Line 2, City, State, 6-digit PIN',
    section: '2. Permanent Address',
    type: 'textarea',
    required: true,
    localized: {
      'en-IN': {
        shortVoice: 'Write Line 1, Line 2, City, State, and six-digit PIN code.',
        problemVoice: 'Address different from ID? Attach an official current utility bill.',
        detailedText:
          'Section 2 (Permanent Address): Fill Line 1 (House/Flat & Building), Line 2 (Street/Locality), followed by City, State, and the 6-digit postal PIN code boxes.',
        copyValue: 'LINE 1 / LINE 2 / CITY / STATE / 6-DIGIT PIN',
      },
      'hi-IN': {
        shortVoice: 'लाइन 1, लाइन 2, शहर, राज्य और छह अंकों का पिन कोड लिखें।',
        problemVoice: 'पता अलग है तो वर्तमान पते का बिजली या पानी बिल लगाएं।',
        detailedText:
          'भाग 2 (स्थायी पता): लाइन 1 में मकान/फ्लैट नंबर, लाइन 2 में गली/मोहल्ला, फिर शहर, राज्य और अंत में 6 अंकों का पिन कोड भरें।',
        copyValue: 'LINE 1 / LINE 2 / CITY / STATE / 6-DIGIT PIN',
      },
      'mr-IN': {
        shortVoice: 'ओळ 1, ओळ 2, शहर, राज्य आणि सहा अंकी पिन कोड लिहा.',
        problemVoice: 'पत्ता वेगळा असल्यास सध्याच्या पत्त्याचे अधिकृत बिल जोडा.',
        detailedText:
          'भाग 2 (कायमचा पत्ता): ओळ 1 (घर क्र.), ओळ 2 (रस्ता/परिसर), त्यानंतर शहर, राज्य आणि 6 अंकी पिन कोड रकान्यांत भरा.',
        copyValue: 'LINE 1 / LINE 2 / CITY / STATE / 6-DIGIT PIN',
      },
      'ta-IN': {
        shortVoice: 'வரி 1, வரி 2, நகரம், மாநிலம் மற்றும் ஆறு இலக்க PIN எழுதுங்கள்.',
        problemVoice: 'முகவரி வேறுபட்டால் தற்போதைய மின்சார ரசீது இணைக்கவும்.',
        detailedText:
          'பிரிவு 2 (நிரந்தர முகவரி): வரி 1 (வீட்டு எண்), வரி 2 (தெரு/பகுதி), நகரம், மாநிலம் மற்றும் 6 இலக்க அஞ்சல் குறியீட்டை (PIN) நிரப்பவும்.',
        copyValue: 'LINE 1 / LINE 2 / CITY / STATE / 6-DIGIT PIN',
      },
    },
  },
  {
    id: 'declaration',
    index: 5,
    label: 'Declaration Option',
    placeholder: 'Select declaration confirmation',
    section: '3. Declaration',
    type: 'select',
    required: true,
    options: [
      'I confirm all KYC details match my original ID documents',
      'I authorize Indus Bank to verify my Aadhaar & address details',
      'Request assistance at bank counter before declaration',
    ],
    localized: {
      'en-IN': {
        shortVoice: 'Select a declaration option confirming your KYC details are accurate.',
        problemVoice: 'Unsure about a clause? Select counter assistance before signing.',
        detailedText:
          'Section 3 (Declaration): Select the declaration option confirming that the details entered on Application No. 100234567 are accurate and match your original KYC documents.',
        copyValue: 'I confirm all KYC details match my original ID documents',
      },
      'hi-IN': {
        shortVoice: 'अपने केवाईसी विवरण की पुष्टि करने वाला घोषणा विकल्प चुनें।',
        problemVoice: 'किसी शर्त पर संदेह हो तो बैंक काउंटर सहायता विकल्प चुनें।',
        detailedText:
          'भाग 3 (घोषणा): यह पुष्टि करने के लिए घोषणा विकल्प चुनें कि आवेदन संख्या 100234567 में भरी जानकारी आपके मूल दस्तावेजों से मेल खाती है।',
        copyValue: 'I confirm all KYC details match my original ID documents',
      },
      'mr-IN': {
        shortVoice: 'तुमचा केवायसी तपशील अचूक असल्याचे सांगणारा घोषणा पर्याय निवडा.',
        problemVoice: 'शंका असल्यास बँक काउंटर मदतीचा पर्याय निवडा.',
        detailedText:
          'भाग 3 (घोषणापत्र): अर्ज क्र. 100234567 मधील माहिती मूळ कागदपत्रांशी जुळते याची खात्री करणारा पर्याय निवडा.',
        copyValue: 'I confirm all KYC details match my original ID documents',
      },
      'ta-IN': {
        shortVoice: 'உங்கள் KYC விவரங்கள் சரியானவை என உறுதிப்படுத்தும் விருப்பத்தைத் தேர்ந்தெடுக்கவும்.',
        problemVoice: 'சந்தேகம் இருந்தால் வங்கி கவுண்டர் உதவி விருப்பத்தைத் தேர்ந்தெடுக்கவும்.',
        detailedText:
          'பிரிவு 3 (உறுதிமொழி): விண்ணப்ப எண் 100234567-இல் உள்ள விவரங்கள் அசல் ஆவணங்களுடன் பொருந்துகின்றன என்பதை உறுதிப்படுத்தும் விருப்பத்தைத் தேர்ந்தெடுக்கவும்.',
        copyValue: 'I confirm all KYC details match my original ID documents',
      },
    },
  },
  {
    id: 'signature',
    index: 6,
    label: 'Applicant Signature Option',
    placeholder: 'Select signature method',
    section: '4. Applicant Signature',
    type: 'select',
    required: true,
    options: [
      'Sign inside box with Blue/Black ball pen (matches PAN/ID)',
      'Left Thumb Impression (Attested by bank officer)',
      'Will sign in person at branch counter',
    ],
    localized: {
      'en-IN': {
        shortVoice: 'Select your signature option and sign cleanly inside the box.',
        problemVoice: 'Keep signature inside the border and match your PAN card.',
        detailedText:
          'Section 4 (Applicant Signature): Select how you will complete Section 4. When signing on paper, keep your signature strictly inside the printed rectangle using a blue or black ballpoint pen.',
        copyValue: 'Application No: 100234567 · Blue/Black Pen Signature',
      },
      'hi-IN': {
        shortVoice: 'हस्ताक्षर का विकल्प चुनें और बॉक्स के अंदर साफ साइन करें।',
        problemVoice: 'हस्ताक्षर बॉक्स से बाहर न जाएं, पैन कार्ड जैसा साइन करें।',
        detailedText:
          'भाग 4 (आवेदक हस्ताक्षर): अपना हस्ताक्षर विकल्प चुनें। कागज पर नीले या काले बॉल पेन से बॉक्स की सीमा के अंदर ही हस्ताक्षर करें।',
        copyValue: 'Application No: 100234567 · Blue/Black Pen Signature',
      },
      'mr-IN': {
        shortVoice: 'सहीचा पर्याय निवडा आणि चौकटीच्या आत स्पष्ट सही करा.',
        problemVoice: 'सही चौकटीबाहेर जाऊ देऊ नका आणि पॅन कार्डसारखीच करा.',
        detailedText:
          'भाग 4 (अर्जदाराची सही): सहीची पद्धत निवडा. कागदावर निळ्या किंवा काळ्या बॉलपेनने चौकटीच्या आतच सही करा.',
        copyValue: 'Application No: 100234567 · Blue/Black Pen Signature',
      },
      'ta-IN': {
        shortVoice: 'கையொப்ப விருப்பத்தைத் தேர்ந்தெடுத்து கட்டத்திற்குள் தெளிவாக கையொப்பமிடுங்கள்.',
        problemVoice: 'கையொப்பம் கட்டத்தை தாண்டக் கூடாது; பான் கார்டு போல் இடவும்.',
        detailedText:
          'பிரிவு 4 (விண்ணப்பதாரர் கையொப்பம்): கையொப்ப முறையைத் தேர்ந்தெடுக்கவும். காகிதத்தில் நீலம் அல்லது கருப்பு பேனாவால் கட்டத்திற்குள் கையொப்பமிடவும்.',
        copyValue: 'Application No: 100234567 · Blue/Black Pen Signature',
      },
    },
  },
];

export const PAN_FORM_FIELDS: DemoFormField[] = [
  {
    id: 'pan-ao-code',
    index: 0,
    label: 'AO Code (Area Code · AO Type · Range · AO No)',
    placeholder: 'Look up Area Code, AO Type, Range, AO No',
    section: '1. Assessing Officer Details',
    type: 'text',
    required: true,
    localized: {
      'en-IN': {
        shortVoice: 'Enter your four-part city AO code from the NSDL table.',
        problemVoice: 'Do not guess AO code; check your city ward on NSDL.',
        detailedText:
          'Form 49A Top Box (AO Code): Enter Area Code (3 letters), AO Type (2 letters), Range Code (digits), and AO Number matching your residential city ward.',
        copyValue: 'AREA / AO TYPE / RANGE / AO NO',
      },
      'hi-IN': {
        shortVoice: 'अपने शहर और वार्ड के अनुसार चार हिस्सों वाला AO कोड भरें।',
        problemVoice: 'AO कोड अंदाजे से न लिखें, NSDL सूची से शहर चुनकर देखें।',
        detailedText:
          'फॉर्म 49A (AO कोड): अपने पते के शहर और वार्ड के अनुसार Area Code, AO Type, Range Code और AO Number भरें।',
        copyValue: 'AREA / AO TYPE / RANGE / AO NO',
      },
      'mr-IN': {
        shortVoice: 'तुमच्या शहर आणि वॉर्डनुसार चार भागांचा AO कोड भरा.',
        problemVoice: 'अंदाजे कोड लिहू नका, NSDL यादीतून शहराचा AO कोड तपासा.',
        detailedText:
          'फॉर्म 49A (AO कोड): तुमच्या पत्त्यानुसार Area Code, AO Type, Range Code आणि AO Number भरा.',
        copyValue: 'AREA / AO TYPE / RANGE / AO NO',
      },
      'ta-IN': {
        shortVoice: 'உங்கள் நகர வார்டின் அடிப்படையில் நான்கு பகுதி AO குறியீடு எழுதுங்கள்.',
        problemVoice: 'AO குறியீட்டை யூகிக்க வேண்டாம்; NSDL பட்டியலில் சரிபார்க்கவும்.',
        detailedText:
          'படிவம் 49A (AO குறியீடு): உங்கள் பகுதியின் Area Code, AO Type, Range Code மற்றும் AO எண்ணை எழுதவும்.',
        copyValue: 'AREA / AO TYPE / RANGE / AO NO',
      },
    },
  },
  {
    id: 'pan-category',
    index: 1,
    label: 'Applicant Category (Form 49A)',
    placeholder: 'Select applicant category',
    section: '2. Category & Name',
    type: 'select',
    required: true,
    options: [
      'Individual',
      'Hindu Undivided Family (HUF)',
      'Partnership Firm / Company',
    ],
    localized: {
      'en-IN': {
        shortVoice: 'Select Individual for a personal PAN card application.',
        problemVoice: 'Personal cards always use Individual, never Company or Firm.',
        detailedText:
          'Applicant Category: Select "Individual" if applying for your own personal PAN card.',
        copyValue: 'Individual',
      },
      'hi-IN': {
        shortVoice: 'व्यक्तिगत पैन कार्ड के लिए Individual विकल्प चुनें।',
        problemVoice: 'खुद के पैन के लिए हमेशा Individual चुनें।',
        detailedText:
          'आवेदक श्रेणी: अपने स्वयं के व्यक्तिगत पैन कार्ड के लिए "Individual" चुनें।',
        copyValue: 'Individual',
      },
      'mr-IN': {
        shortVoice: 'वैयक्तिक पॅन कार्डसाठी Individual हा पर्याय निवडा.',
        problemVoice: 'स्वतःच्या पॅन कार्डसाठी नेहमी Individual निवडा.',
        detailedText:
          'अर्जदार वर्गवारी: स्वतःच्या वैयक्तिक पॅन कार्डसाठी "Individual" निवडा.',
        copyValue: 'Individual',
      },
      'ta-IN': {
        shortVoice: 'தனிநபர் பான் கார்டுக்கு Individual விருப்பத்தைத் தேர்ந்தெடுக்கவும்.',
        problemVoice: 'சொந்த பான் கார்டுக்கு எப்போதும் Individual தேர்வு செய்யவும்.',
        detailedText:
          'விண்ணப்பதாரர் வகை: உங்கள் தனிப்பட்ட பான் கார்டுக்கு "Individual" என்பதைத் தேர்ந்தெடுக்கவும்.',
        copyValue: 'Individual',
      },
    },
  },
  {
    id: 'pan-name-order',
    index: 2,
    label: 'Surname / Last Name, First Name, Middle Name',
    placeholder: 'Enter Last Name first, then First Name',
    section: '2. Category & Name',
    type: 'text',
    required: true,
    localized: {
      'en-IN': {
        shortVoice: 'Write your surname first in row one, then first name below.',
        problemVoice: 'Form 49A puts Last Name on top—do not swap rows.',
        detailedText:
          'Form 49A Section 1: Notice the row order—Last Name / Surname goes in the first row, First Name in the second row, and Middle Name in the third row.',
        copyValue: 'SURNAME / FIRST NAME / MIDDLE NAME',
      },
      'hi-IN': {
        shortVoice: 'पहली लाइन में उपनाम (Surname), फिर नीचे अपना पहला नाम लिखें।',
        problemVoice: 'फॉर्म 49A में सबसे ऊपर Surname होता है, क्रम न बदलें।',
        detailedText:
          'फॉर्म 49A भाग 1: पहली पंक्ति में उपनाम (Last Name / Surname), दूसरी पंक्ति में पहला नाम और तीसरी पंक्ति में मध्य नाम लिखें।',
        copyValue: 'SURNAME / FIRST NAME / MIDDLE NAME',
      },
      'mr-IN': {
        shortVoice: 'पहिल्या ओळीत आडनाव (Surname), आणि खाली पहिले नाव लिहा.',
        problemVoice: 'फॉर्म 49A मध्ये आडनाव सर्वात वर असते, क्रम बदलू नका.',
        detailedText:
          'फॉर्म 49A भाग 1: पहिल्या ओळीत आडनाव (Surname), दुसऱ्या ओळीत पहिले नाव आणि तिसऱ्या ओळीत मधले नाव लिहा.',
        copyValue: 'SURNAME / FIRST NAME / MIDDLE NAME',
      },
      'ta-IN': {
        shortVoice: 'முதல் வரியில் குடும்பப் பெயர் (Surname), அடுத்த வரியில் முதல் பெயர் எழுதுங்கள்.',
        problemVoice: 'படிவம் 49A-இல் முதலில் Surname வரும்; வரிசையை மாற்றாதீர்கள்.',
        detailedText:
          'படிவம் 49A பிரிவு 1: முதல் வரிசையில் Last Name / Surname, இரண்டாவது வரிசையில் First Name எழுதவும்.',
        copyValue: 'SURNAME / FIRST NAME / MIDDLE NAME',
      },
    },
  },
  {
    id: 'pan-proof',
    index: 3,
    label: 'Identity & Address Proof Selection',
    placeholder: 'Select supporting document',
    section: '15. Documents Enclosed',
    type: 'select',
    required: true,
    options: [
      'Aadhaar Card (Identity + Address + DOB)',
      'Passport / Voter ID + Electricity Bill',
      'Driving Licence + Bank Statement',
    ],
    localized: {
      'en-IN': {
        shortVoice: 'Select Aadhaar Card if it covers identity, address, and birth date.',
        problemVoice: 'Choose one document matching all details to avoid rejection.',
        detailedText:
          'Section 15 (Documents Enclosed): Select the supporting document you are attaching. Aadhaar covers Proof of Identity, Address, and Date of Birth together.',
        copyValue: 'Aadhaar Card (Identity + Address + DOB)',
      },
      'hi-IN': {
        shortVoice: 'पहचान, पता और जन्म तिथि तीनों के लिए आधार कार्ड चुनें।',
        problemVoice: 'सही स्पेलिंग वाले दस्तावेज ही चुनें ताकि फॉर्म रद्द न हो।',
        detailedText:
          'भाग 15 (संलग्न दस्तावेज): पहचान, पते और जन्म तिथि के प्रमाण के लिए आधार कार्ड या अन्य मान्य दस्तावेज विकल्प चुनें।',
        copyValue: 'Aadhaar Card (Identity + Address + DOB)',
      },
      'mr-IN': {
        shortVoice: 'ओळख, पत्ता आणि जन्मतारखेसाठी आधार कार्ड पर्याय निवडा.',
        problemVoice: 'सर्व माहिती जुळणारे कागदपत्र निवडा.',
        detailedText:
          'भाग 15 (जोडलेली कागदपत्रे): ओळख, पत्ता आणि जन्मतारखेचा पुरावा म्हणून आधार कार्ड किंवा अन्य पर्याय निवडा.',
        copyValue: 'Aadhaar Card (Identity + Address + DOB)',
      },
      'ta-IN': {
        shortVoice: 'அடையாளம், முகவரி, பிறந்த தேதிக்கு ஆதார் கார்டு தேர்வு செய்யவும்.',
        problemVoice: 'அனைத்து விவரங்களும் பொருந்தும் ஆவணத்தைத் தேர்ந்தெடுக்கவும்.',
        detailedText:
          'பிரிவு 15 (இணைக்கப்படும் ஆவணங்கள்): அடையாளம், முகவரி மற்றும் பிறந்த தேதிக்கு ஆதார் கார்டு விருப்பத்தைத் தேர்ந்தெடுக்கவும்.',
        copyValue: 'Aadhaar Card (Identity + Address + DOB)',
      },
    },
  },
];

export const DEMO_FORM_TEMPLATES: DemoFormTemplate[] = [
  {
    id: 'indus-kyc',
    name: 'Indus Bank — Savings Account & KYC Application Form',
    formSubtitle: 'Scanned Form Structure · Tap any field or select an option for voice help',
    referenceMeta: 'Application No: 100234567 · Date: 26/10/2023',
    fields: DEMO_FORM_FIELDS,
  },
  {
    id: 'pan-49a',
    name: 'NSDL PAN Card Application (Form 49A)',
    formSubtitle: 'Scanned Form Structure · Tap any field or select an option for voice help',
    referenceMeta: 'Form 49A · Indian Citizen PAN Application',
    fields: PAN_FORM_FIELDS,
  },
];

export type QuickActionKind = 'ask' | 'next' | 'problem' | 'check';

export function getDemoQuickActionGuidance(
  action: QuickActionKind,
  language: LanguageCode,
  activeField: DemoFormField,
  filledCount: number,
  totalFields: number
): { spoken: string; detailed: string; copyValue?: string } {
  const loc = activeField.localized[language];

  if (action === 'next') {
    return {
      spoken: loc.shortVoice,
      detailed: `${activeField.label}: ${loc.detailedText}`,
      copyValue: loc.copyValue,
    };
  }

  if (action === 'problem') {
    return {
      spoken: loc.problemVoice,
      detailed: `Solution for ${activeField.label}: ${loc.problemVoice} ${loc.detailedText}`,
      copyValue: loc.copyValue,
    };
  }

  if (action === 'check') {
    const remaining = Math.max(0, totalFields - filledCount);
    const checkCopy: Record<LanguageCode, { spoken: string; detailed: string }> = {
      'en-IN': {
        spoken:
          remaining === 0
            ? 'All fields look completed. Check spelling and confirm declaration.'
            : `${filledCount} of ${totalFields} fields completed. Next is ${activeField.label}.`,
        detailed:
          remaining === 0
            ? `Voice Check passed: All ${totalFields} fields are filled. Double-check spelling, Aadhaar digits, and your selected declaration option.`
            : `Voice Check: You have completed ${filledCount} of ${totalFields} fields. Next to complete: ${activeField.label}.`,
      },
      'hi-IN': {
        spoken:
          remaining === 0
            ? 'सभी बॉक्स भर गए हैं। स्पेलिंग जांचें और घोषणा चुनें।'
            : `${totalFields} में से ${filledCount} बॉक्स भरे हैं। अगला बॉक्स ${activeField.label} भरें।`,
        detailed:
          remaining === 0
            ? `वॉइस चेक पूरा: सभी ${totalFields} फ़ील्ड पूरे हैं। कृपया आधार नंबर और चुने गए विकल्प दोबारा जांचें।`
            : `वॉइस चेक: ${totalFields} में से ${filledCount} फ़ील्ड पूरे हैं। अभी ${remaining} फ़ील्ड बाकी हैं।`,
      },
      'mr-IN': {
        spoken:
          remaining === 0
            ? 'सर्व रकाने भरले आहेत. स्पेलिंग व घोषणा पर्याय तपासा.'
            : `${totalFields} पैकी ${filledCount} रकाने भरले आहेत. पुढील रकाना ${activeField.label}.`,
        detailed:
          remaining === 0
            ? `व्हॉइस तपासणी पूर्ण: सर्व ${totalFields} रकाने भरले आहेत. कृपया आधार क्रमांक व निवडलेला पर्याय तपासा.`
            : `व्हॉइस तपासणी: ${totalFields} पैकी ${filledCount} रकाने भरले आहेत. ${remaining} बाकी आहेत.`,
      },
      'ta-IN': {
        spoken:
          remaining === 0
            ? 'அனைத்து கட்டங்களும் முடிந்தன. எழுத்துப்பிழை மற்றும் தேர்வைச் சரிபார்க்கவும்.'
            : `${totalFields}-இல் ${filledCount} கட்டங்கள் முடிந்தன. அடுத்து ${activeField.label}.`,
        detailed:
          remaining === 0
            ? `குரல் சரிபார்ப்பு: அனைத்து ${totalFields} பகுதிகளும் நிரப்பப்பட்டுள்ளன. ஆதார் மற்றும் தேர்ந்தெடுத்த விருப்பங்களை உறுதிசெய்யவும்.`
            : `குரல் சரிபார்ப்பு: ${totalFields}-இல் ${filledCount} பகுதிகள் முடிந்துள்ளன. இன்னும் ${remaining} உள்ளன.`,
      },
    };
    return checkCopy[language];
  }

  const askCopy: Record<LanguageCode, { spoken: string; detailed: string }> = {
    'en-IN': {
      spoken: `Listening for ${activeField.label}. Speak your question now.`,
      detailed: `Ready for your question about "${activeField.label}". Tap the bottom-right voice bubble to speak live, or type below.`,
    },
    'hi-IN': {
      spoken: `${activeField.label} के लिए सुन रही हूँ। अपना सवाल बोलें।`,
      detailed: `"${activeField.label}" के बारे में पूछने के लिए नीचे दाईं ओर वॉइस बबल दबाएं या यहाँ टाइप करें।`,
    },
    'mr-IN': {
      spoken: `${activeField.label} साठी ऐकत आहे. तुमचा प्रश्न बोला.`,
      detailed: `"${activeField.label}" बद्दल विचारण्यासाठी खाली उजवीकडील व्हॉइस बबल दाबा किंवा येथे टाइप करा.`,
    },
    'ta-IN': {
      spoken: `${activeField.label} பற்றி கேட்கிறேன். உங்கள் கேள்வியைச் சொல்லுங்கள்.`,
      detailed: `"${activeField.label}" குறித்து கேட்க கீழ் வலது குரல் பொத்தானை அழுத்தவும் அல்லது இங்கே தட்டச்சு செய்யவும்.`,
    },
  };
  return askCopy[language];
}
