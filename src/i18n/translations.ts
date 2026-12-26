import type { TicketPrice } from '../data/lotteryData';

export type Language = 'en' | 'hi' | 'pa';

export type PrizeRankKey =
  | 'first'
  | 'second'
  | 'third'
  | 'fourth'
  | 'fifth'
  | 'sixth'
  | 'seventh';

export type PrizeUnitKey = 'crore' | 'lakh';

export const SUPPORTED_LANGUAGES: ReadonlyArray<{
  code: Language;
  label: string;
  htmlLang: string;
}> = [
  { code: 'en', label: 'ENGLISH', htmlLang: 'en' },
  { code: 'hi', label: 'हिंदी', htmlLang: 'hi' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ', htmlLang: 'pa' },
];

export const HELPLINE_NUMBER_DISPLAY = '0000-000-000';
export const HELPLINE_TEL_HREF = 'tel:0000000000';

export interface TranslationDictionary {
  meta: {
    pageTitle: string;
  };
  header: {
    helplineLabel: string;
    helplineAriaLabel: (number: string) => string;
    languageSwitcherAriaLabel: string;
    logoAriaLabel: string;
    navAriaLabel: string;
    navPrizeDetails: string;
    navSelectNumbers: string;
    navMakePayment: string;
    ctaSelectTickets: string;
  };
  slider: {
    sectionAriaLabel: string;
    previousSlideAriaLabel: string;
    nextSlideAriaLabel: string;
    tablistAriaLabel: string;
    slideDotAriaLabel: (index: number) => string;
  };
  prizes: {
    heading: string;
    subtitle: string;
    cardHeading: (price: TicketPrice) => string;
    ranks: Record<PrizeRankKey, string>;
    units: Record<PrizeUnitKey, string>;
    goldCoinReward: string;
    goldCoinAlt: string;
    drawSchedule: string;
  };
  ticketSelection: {
    heading: string;
    subtitle: string;
    categoryHeading: (price: TicketPrice) => string;
    uniqueCountLabel: (count: number) => string;
    selectedCountLabel: (count: number) => string;
    noneSelectedLabel: string;
    selectTicketTitle: (code: string, price: TicketPrice) => string;
    deselectTicketTitle: (code: string, price: TicketPrice) => string;
  };
  summaryBar: {
    asideAriaLabel: string;
    emptyMessage: string;
    priceSequenceAriaLabel: string;
    totalAmountLabel: string;
    clearButtonLabel: (count: number) => string;
    copyButtonLabel: string;
    copyButtonTitleEnabled: string;
    copyButtonTitleDisabled: string;
    copiedSuccessMessage: string;
    copiedErrorMessage: string;
  };
  clipboard: {
    categoryHeading: (price: TicketPrice) => string;
    totalAmountLine: (total: number) => string;
  };
  payment: {
    heading: string;
    instruction: string;
    selectedSummaryLabel: string;
    ticketsCountLabel: (count: number) => string;
    qrAlt: string;
    qrFallbackTitle: string;
    qrFallbackSubtitle: string;
    placeholderNotice: string;
  };
  copyright: {
    text: string;
    adminLinkLabel: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  en: {
    meta: {
      pageTitle: 'Punjab Lottery Tickets Buy',
    },
    header: {
      helplineLabel: 'HELPLINE NUMBER',
      helplineAriaLabel: (number) => `Call Helpline Number ${number}`,
      languageSwitcherAriaLabel: 'Select website language',
      logoAriaLabel: 'Punjab Lottery Tickets Buy',
      navAriaLabel: 'Page sections',
      navPrizeDetails: 'Prize Details',
      navSelectNumbers: 'Select Numbers',
      navMakePayment: 'Make a Payment',
      ctaSelectTickets: 'Select Tickets',
    },
    slider: {
      sectionAriaLabel: 'Featured Highlights Slider',
      previousSlideAriaLabel: 'Previous slide',
      nextSlideAriaLabel: 'Next slide',
      tablistAriaLabel: 'Select slide',
      slideDotAriaLabel: (index) => `Show slide ${index}`,
    },
    prizes: {
      heading: 'Punjab State Lottery Tickets Buy Online',
      subtitle:
        'Compare prize tiers across ₹50, ₹100, ₹200, and ₹500 ticket categories for the daily 11:00 AM draw.',
      cardHeading: (price) => `₹${price} Ticket Details`,
      ranks: {
        first: '1st Prize',
        second: '2nd Prize',
        third: '3rd Prize',
        fourth: '4th Prize',
        fifth: '5th Prize',
        sixth: '6th Prize',
        seventh: '7th Prize',
      },
      units: {
        crore: 'Crore',
        lakh: 'Lakh',
      },
      goldCoinReward: '24K - 50 Gram Gold Coin',
      goldCoinAlt: '24K 50 Gram Gold Coin',
      drawSchedule: 'Everyday Morning 11:00 AM Lottery Draw',
    },
    ticketSelection: {
      heading: 'Select Your Lottery Tickets Number',
      subtitle:
        'Tap any ticket number below to add or remove it. You can choose multiple numbers and combine tickets across all four price categories.',
      categoryHeading: (price) => `₹${price} Tickets Number`,
      uniqueCountLabel: (count) => `${count} Unique Numbers (A–Z)`,
      selectedCountLabel: (count) => `${count} selected`,
      noneSelectedLabel: 'None selected',
      selectTicketTitle: (code, price) =>
        `Select ticket ${code} (₹${price})`,
      deselectTicketTitle: (code, price) =>
        `Deselect ticket ${code} (₹${price})`,
    },
    summaryBar: {
      asideAriaLabel: 'Selected Tickets Summary',
      emptyMessage: 'Select at least one ticket to copy details',
      priceSequenceAriaLabel: 'Selected ticket prices in order',
      totalAmountLabel: 'Total Amount:',
      clearButtonLabel: (count) => `Clear (${count})`,
      copyButtonLabel: 'COPY SELECTED TICKETS',
      copyButtonTitleEnabled: 'Copy selected ticket numbers and total amount',
      copyButtonTitleDisabled: 'Select at least one ticket first',
      copiedSuccessMessage: 'Tickets Details Copied Successfully!',
      copiedErrorMessage:
        'Unable to access clipboard automatically. Please check browser clipboard permissions.',
    },
    clipboard: {
      categoryHeading: (price) => `₹${price} Tickets`,
      totalAmountLine: (total) => `Total Amount: ₹${total}`,
    },
    payment: {
      heading: 'Make a Payment',
      instruction:
        'Please scan the QR code below and pay the full amount for your selected lottery tickets.',
      selectedSummaryLabel: 'Selected Tickets Summary',
      ticketsCountLabel: (count) =>
        `${count} ${count === 1 ? 'Ticket' : 'Tickets'}`,
      qrAlt: 'Payment QR Code Placeholder',
      qrFallbackTitle: 'Payment QR Code Placeholder',
      qrFallbackSubtitle: 'Replace with authorized payment QR image',
      placeholderNotice:
        'Placeholder QR image shown. Replace with an operator-authorized payment QR code before enabling live transactions.',
    },
    copyright: {
      text: '© 2027 Punjab Lottery Tickets Buy. All Rights Reserved.',
      adminLinkLabel: 'Admin Panel',
    },
  },
  hi: {
    meta: {
      pageTitle: 'Punjab Lottery Tickets Buy — पंजाब लॉटरी टिकट ऑनलाइन खरीदें',
    },
    header: {
      helplineLabel: 'हेल्पलाइन नंबर',
      helplineAriaLabel: (number) => `हेल्पलाइन नंबर ${number} पर कॉल करें`,
      languageSwitcherAriaLabel: 'वेबसाइट की भाषा चुनें',
      logoAriaLabel: 'Punjab Lottery Tickets Buy',
      navAriaLabel: 'पेज अनुभाग',
      navPrizeDetails: 'इनाम विवरण',
      navSelectNumbers: 'नंबर चुनें',
      navMakePayment: 'भुगतान करें',
      ctaSelectTickets: 'टिकट चुनें',
    },
    slider: {
      sectionAriaLabel: 'मुख्य झलकियाँ स्लाइडर',
      previousSlideAriaLabel: 'पिछली स्लाइड',
      nextSlideAriaLabel: 'अगली स्लाइड',
      tablistAriaLabel: 'स्लाइड चुनें',
      slideDotAriaLabel: (index) => `स्लाइड ${index} देखें`,
    },
    prizes: {
      heading: 'पंजाब स्टेट लॉटरी टिकट ऑनलाइन खरीदें',
      subtitle:
        'रोज़ाना सुबह 11:00 बजे के ड्रॉ के लिए ₹50, ₹100, ₹200 और ₹500 टिकट श्रेणियों के इनाम विवरण देखें।',
      cardHeading: (price) => `₹${price} टिकट विवरण`,
      ranks: {
        first: 'पहला इनाम',
        second: 'दूसरा इनाम',
        third: 'तीसरा इनाम',
        fourth: 'चौथा इनाम',
        fifth: 'पाँचवाँ इनाम',
        sixth: 'छठा इनाम',
        seventh: 'सातवाँ इनाम',
      },
      units: {
        crore: 'करोड़',
        lakh: 'लाख',
      },
      goldCoinReward: '24K - 50 ग्राम सोने का सिक्का',
      goldCoinAlt: '24K 50 ग्राम सोने का सिक्का',
      drawSchedule: 'हर रोज़ सुबह 11:00 बजे लॉटरी ड्रॉ',
    },
    ticketSelection: {
      heading: 'अपने लॉटरी टिकट का नंबर चुनें',
      subtitle:
        'नीचे किसी भी टिकट नंबर को चुनने या हटाने के लिए उस पर टैप करें। आप एक से अधिक नंबर चुन सकते हैं और चारों मूल्य श्रेणियों से टिकट मिला सकते हैं।',
      categoryHeading: (price) => `₹${price} के टिकट नंबर`,
      uniqueCountLabel: (count) => `${count} विशिष्ट नंबर (A–Z)`,
      selectedCountLabel: (count) => `${count} चयनित`,
      noneSelectedLabel: 'कोई चयनित नहीं',
      selectTicketTitle: (code, price) =>
        `टिकट ${code} (₹${price}) चुनें`,
      deselectTicketTitle: (code, price) =>
        `टिकट ${code} (₹${price}) हटाएँ`,
    },
    summaryBar: {
      asideAriaLabel: 'चयनित टिकटों का विवरण',
      emptyMessage: 'विवरण कॉपी करने के लिए कम से कम एक टिकट चुनें',
      priceSequenceAriaLabel: 'चयन के क्रम में टिकटों की कीमत',
      totalAmountLabel: 'कुल राशि:',
      clearButtonLabel: (count) => `हटाएँ (${count})`,
      copyButtonLabel: 'चयनित टिकट कॉपी करें',
      copyButtonTitleEnabled: 'चयनित टिकट नंबर और कुल राशि कॉपी करें',
      copyButtonTitleDisabled: 'पहले कम से कम एक टिकट चुनें',
      copiedSuccessMessage: 'टिकटों का विवरण सफलतापूर्वक कॉपी हो गया!',
      copiedErrorMessage:
        'क्लिपबोर्ड तक स्वचालित रूप से पहुँचना संभव नहीं है। कृपया ब्राउज़र की क्लिपबोर्ड अनुमतियाँ जांचें।',
    },
    clipboard: {
      categoryHeading: (price) => `₹${price} के टिकट`,
      totalAmountLine: (total) => `कुल राशि: ₹${total}`,
    },
    payment: {
      heading: 'भुगतान करें',
      instruction:
        'कृपया नीचे दिए गए QR कोड को स्कैन करें और अपने चयनित लॉटरी टिकटों की पूरी राशि का भुगतान करें।',
      selectedSummaryLabel: 'चयनित टिकटों का विवरण',
      ticketsCountLabel: (count) => `${count} टिकट`,
      qrAlt: 'भुगतान QR कोड प्लेसहोल्डर',
      qrFallbackTitle: 'भुगतान QR कोड प्लेसहोल्डर',
      qrFallbackSubtitle: 'अधिकृत भुगतान QR इमेज से बदलें',
      placeholderNotice:
        'यहाँ प्लेसहोल्डर QR इमेज दिखाई गई है। वास्तविक लेन-देन शुरू करने से पहले इसे अधिकृत भुगतान QR कोड से बदलें।',
    },
    copyright: {
      text: '© 2027 Punjab Lottery Tickets Buy. सर्वाधिकार सुरक्षित।',
      adminLinkLabel: 'एडमिन पैनल',
    },
  },
  pa: {
    meta: {
      pageTitle: 'Punjab Lottery Tickets Buy — ਪੰਜਾਬ ਲਾਟਰੀ ਟਿਕਟਾਂ ਆਨਲਾਈਨ ਖਰੀਦੋ',
    },
    header: {
      helplineLabel: 'ਹੈਲਪਲਾਈਨ ਨੰਬਰ',
      helplineAriaLabel: (number) => `ਹੈਲਪਲਾਈਨ ਨੰਬਰ ${number} 'ਤੇ ਕਾਲ ਕਰੋ`,
      languageSwitcherAriaLabel: 'ਵੈੱਬਸਾਈਟ ਦੀ ਭਾਸ਼ਾ ਚੁਣੋ',
      logoAriaLabel: 'Punjab Lottery Tickets Buy',
      navAriaLabel: 'ਪੰਨਾ ਭਾਗ',
      navPrizeDetails: 'ਇਨਾਮ ਵੇਰਵੇ',
      navSelectNumbers: 'ਨੰਬਰ ਚੁਣੋ',
      navMakePayment: 'ਭੁਗਤਾਨ ਕਰੋ',
      ctaSelectTickets: 'ਟਿਕਟਾਂ ਚੁਣੋ',
    },
    slider: {
      sectionAriaLabel: 'ਮੁੱਖ ਝਲਕੀਆਂ ਸਲਾਈਡਰ',
      previousSlideAriaLabel: 'ਪਿਛਲੀ ਸਲਾਈਡ',
      nextSlideAriaLabel: 'ਅਗਲੀ ਸਲਾਈਡ',
      tablistAriaLabel: 'ਸਲਾਈਡ ਚੁਣੋ',
      slideDotAriaLabel: (index) => `ਸਲਾਈਡ ${index} ਵੇਖੋ`,
    },
    prizes: {
      heading: 'ਪੰਜਾਬ ਸਟੇਟ ਲਾਟਰੀ ਟਿਕਟਾਂ ਆਨਲਾਈਨ ਖਰੀਦੋ',
      subtitle:
        'ਰੋਜ਼ਾਨਾ ਸਵੇਰੇ 11:00 ਵਜੇ ਦੇ ਡਰਾਅ ਲਈ ₹50, ₹100, ₹200 ਅਤੇ ₹500 ਟਿਕਟ ਸ਼੍ਰੇਣੀਆਂ ਦੇ ਇਨਾਮ ਵੇਰਵੇ ਵੇਖੋ।',
      cardHeading: (price) => `₹${price} ਟਿਕਟ ਵੇਰਵੇ`,
      ranks: {
        first: 'ਪਹਿਲਾ ਇਨਾਮ',
        second: 'ਦੂਜਾ ਇਨਾਮ',
        third: 'ਤੀਜਾ ਇਨਾਮ',
        fourth: 'ਚੌਥਾ ਇਨਾਮ',
        fifth: 'ਪੰਜਵਾਂ ਇਨਾਮ',
        sixth: 'ਛੇਵਾਂ ਇਨਾਮ',
        seventh: 'ਸੱਤਵਾਂ ਇਨਾਮ',
      },
      units: {
        crore: 'ਕਰੋੜ',
        lakh: 'ਲੱਖ',
      },
      goldCoinReward: '24K - 50 ਗ੍ਰਾਮ ਸੋਨੇ ਦਾ ਸਿੱਕਾ',
      goldCoinAlt: '24K 50 ਗ੍ਰਾਮ ਸੋਨੇ ਦਾ ਸਿੱਕਾ',
      drawSchedule: 'ਹਰ ਰੋਜ਼ ਸਵੇਰੇ 11:00 ਵਜੇ ਲਾਟਰੀ ਡਰਾਅ',
    },
    ticketSelection: {
      heading: 'ਆਪਣੀਆਂ ਲਾਟਰੀ ਟਿਕਟਾਂ ਦਾ ਨੰਬਰ ਚੁਣੋ',
      subtitle:
        'ਹੇਠਾਂ ਕਿਸੇ ਵੀ ਟਿਕਟ ਨੰਬਰ ਨੂੰ ਚੁਣਨ ਜਾਂ ਹਟਾਉਣ ਲਈ ਉਸ \'ਤੇ ਟੈਪ ਕਰੋ। ਤੁਸੀਂ ਕਈ ਨੰਬਰ ਚੁਣ ਸਕਦੇ ਹੋ ਅਤੇ ਚਾਰੋਂ ਕੀਮਤ ਸ਼੍ਰੇਣੀਆਂ ਵਿੱਚੋਂ ਟਿਕਟਾਂ ਮਿਲਾ ਸਕਦੇ ਹੋ।',
      categoryHeading: (price) => `₹${price} ਦੀਆਂ ਟਿਕਟਾਂ ਦੇ ਨੰਬਰ`,
      uniqueCountLabel: (count) => `${count} ਵਿਲੱਖਣ ਨੰਬਰ (A–Z)`,
      selectedCountLabel: (count) => `${count} ਚੁਣੇ ਗਏ`,
      noneSelectedLabel: 'ਕੋਈ ਚੁਣਿਆ ਨਹੀਂ',
      selectTicketTitle: (code, price) =>
        `ਟਿਕਟ ${code} (₹${price}) ਚੁਣੋ`,
      deselectTicketTitle: (code, price) =>
        `ਟਿਕਟ ${code} (₹${price}) ਹਟਾਓ`,
    },
    summaryBar: {
      asideAriaLabel: 'ਚੁਣੀਆਂ ਗਈਆਂ ਟਿਕਟਾਂ ਦਾ ਵੇਰਵਾ',
      emptyMessage: 'ਵੇਰਵੇ ਕਾਪੀ ਕਰਨ ਲਈ ਘੱਟੋ-ਘੱਟ ਇੱਕ ਟਿਕਟ ਚੁਣੋ',
      priceSequenceAriaLabel: 'ਚੋਣ ਦੇ ਕ੍ਰਮ ਵਿੱਚ ਟਿਕਟਾਂ ਦੀ ਕੀਮਤ',
      totalAmountLabel: 'ਕੁੱਲ ਰਕਮ:',
      clearButtonLabel: (count) => `ਹਟਾਓ (${count})`,
      copyButtonLabel: 'ਚੁਣੀਆਂ ਟਿਕਟਾਂ ਕਾਪੀ ਕਰੋ',
      copyButtonTitleEnabled: 'ਚੁਣੇ ਗਏ ਟਿਕਟ ਨੰਬਰ ਅਤੇ ਕੁੱਲ ਰਕਮ ਕਾਪੀ ਕਰੋ',
      copyButtonTitleDisabled: 'ਪਹਿਲਾਂ ਘੱਟੋ-ਘੱਟ ਇੱਕ ਟਿਕਟ ਚੁਣੋ',
      copiedSuccessMessage: 'ਟਿਕਟਾਂ ਦੇ ਵੇਰਵੇ ਸਫਲਤਾਪੂਰਵਕ ਕਾਪੀ ਹੋ ਗਏ!',
      copiedErrorMessage:
        'ਕਲਿੱਪਬੋਰਡ ਤੱਕ ਆਪਣੇ-ਆਪ ਪਹੁੰਚਣਾ ਸੰਭਵ ਨਹੀਂ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਬ੍ਰਾਊਜ਼ਰ ਦੀਆਂ ਕਲਿੱਪਬੋਰਡ ਇਜਾਜ਼ਤਾਂ ਦੀ ਜਾਂਚ ਕਰੋ।',
    },
    clipboard: {
      categoryHeading: (price) => `₹${price} ਦੀਆਂ ਟਿਕਟਾਂ`,
      totalAmountLine: (total) => `ਕੁੱਲ ਰਕਮ: ₹${total}`,
    },
    payment: {
      heading: 'ਭੁਗਤਾਨ ਕਰੋ',
      instruction:
        'ਕਿਰਪਾ ਕਰਕੇ ਹੇਠਾਂ ਦਿੱਤੇ QR ਕੋਡ ਨੂੰ ਸਕੈਨ ਕਰੋ ਅਤੇ ਆਪਣੀਆਂ ਚੁਣੀਆਂ ਗਈਆਂ ਲਾਟਰੀ ਟਿਕਟਾਂ ਦੀ ਪੂਰੀ ਰਕਮ ਦਾ ਭੁਗਤਾਨ ਕਰੋ।',
      selectedSummaryLabel: 'ਚੁਣੀਆਂ ਗਈਆਂ ਟਿਕਟਾਂ ਦਾ ਵੇਰਵਾ',
      ticketsCountLabel: (count) =>
        `${count} ${count === 1 ? 'ਟਿਕਟ' : 'ਟਿਕਟਾਂ'}`,
      qrAlt: 'ਭੁਗਤਾਨ QR ਕੋਡ ਪਲੇਸਹੋਲਡਰ',
      qrFallbackTitle: 'ਭੁਗਤਾਨ QR ਕੋਡ ਪਲੇਸਹੋਲਡਰ',
      qrFallbackSubtitle: 'ਅਧਿਕਾਰਤ ਭੁਗਤਾਨ QR ਤਸਵੀਰ ਨਾਲ ਬਦਲੋ',
      placeholderNotice:
        'ਇੱਥੇ ਪਲੇਸਹੋਲਡਰ QR ਤਸਵੀਰ ਦਿਖਾਈ ਗਈ ਹੈ। ਅਸਲ ਲੈਣ-ਦੇਣ ਸ਼ੁਰੂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਇਸ ਨੂੰ ਅਧਿਕਾਰਤ ਭੁਗਤਾਨ QR ਕੋਡ ਨਾਲ ਬਦਲੋ।',
    },
    copyright: {
      text: '© 2027 Punjab Lottery Tickets Buy. ਸਾਰੇ ਅਧਿਕਾਰ ਰਾਖਵੇਂ ਹਨ।',
      adminLinkLabel: 'ਐਡਮਿਨ ਪੈਨਲ',
    },
  },
};

export function isSupportedLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'hi' || value === 'pa';
}
