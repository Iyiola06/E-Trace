/**
 * Capture + receipt screen strings. Hausa, Yoruba, Igbo and Nigerian Pidgin are first drafts and MUST be
 * reviewed by native speakers before field use (see docs/SAFETY_AND_LIMITATIONS.md).
 */
export type Lang = 'en' | 'ha' | 'yo' | 'ig' | 'pcm';

export const LANGS: Array<{ code: Lang; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'ha', label: 'Hausa' },
  { code: 'yo', label: 'Yorùbá' },
  { code: 'ig', label: 'Igbo' },
  { code: 'pcm', label: 'Pidgin' },
];

export interface CaptureStrings {
  title: string; online: string; offline: string; signIn: string; pollingUnit: string; choose: string;
  document: string; takePhoto: string; working: string; saved: string; queued: string; receiptLabel: string;
  checkReceipt: string; waiting: string; retry: string; discard: string; pending: string; failed: string;
  anonymous: string; anonymousHelp: string; language: string;
  receiptTitle: string; receiptIntro: string; codePlaceholder: string; check: string; notFound: string;
  invalid: string; receivedOn: string; privacyNote: string;
  stage: { received: string; under_review: string; verified: string; duplicate: string };
  docTypes: Record<string, string>;
}

const en: CaptureStrings = {
  title: 'Capture', online: 'Online', offline: 'Offline', signIn: 'Sign in to capture evidence.',
  pollingUnit: 'Polling unit', choose: 'Choose…', document: 'Document', takePhoto: 'Take photo',
  working: 'Checking photo…', saved: 'Received and saved.', queued: 'No signal. Saved on this phone and will upload by itself.',
  receiptLabel: 'Your receipt code', checkReceipt: 'Check a receipt', waiting: 'Waiting to upload', retry: 'Retry',
  discard: 'Remove', pending: 'Pending', failed: 'Failed', anonymous: 'Hide my name',
  anonymousHelp: 'Reviewers see “Observer-XXXXXX” instead of your name. Where the photo was taken is removed from the picture.',
  language: 'Language',
  receiptTitle: 'Check your receipt', receiptIntro: 'Enter the code you were given to see that your report arrived.',
  codePlaceholder: 'ETR-XXXX-XXXX', check: 'Check', notFound: 'No report found for this code.',
  invalid: 'That code is not valid.', receivedOn: 'Received on', privacyNote: 'This page shows only the date and status. Nothing about you or the photo.',
  stage: { received: 'Received', under_review: 'Under review', verified: 'Verified', duplicate: 'Matches an earlier report' },
  docTypes: { 'Polling unit result sheet': 'Polling unit result sheet', 'Ward collation': 'Ward collation', 'LGA collation': 'LGA collation', 'Observer report': 'Observer report', Other: 'Other' },
};

const ha: CaptureStrings = {
  title: 'Ɗauka', online: 'A kan layi', offline: 'Babu hanyar sadarwa', signIn: 'Shiga don ɗaukar shaida.',
  pollingUnit: 'Rumfar zaɓe', choose: 'Zaɓi…', document: 'Takarda', takePhoto: 'Ɗauki hoto',
  working: 'Ana duba hoton…', saved: 'An karɓa kuma an adana.', queued: 'Babu hanyar sadarwa. An adana a wayarka, za a aika da kansa.',
  receiptLabel: 'Lambar rasidinka', checkReceipt: 'Duba rasidi', waiting: 'Ana jiran aikawa', retry: 'Sake gwadawa',
  discard: 'Cire', pending: 'Ana jira', failed: 'Bai yi nasara ba', anonymous: 'Ɓoye sunana',
  anonymousHelp: 'Masu bita za su ga “Observer-XXXXXX” maimakon sunanka. Ana cire wurin da aka ɗauki hoton daga hoton.',
  language: 'Harshe',
  receiptTitle: 'Duba rasidinka', receiptIntro: 'Shigar da lambar da aka ba ka don ganin rahotonka ya isa.',
  codePlaceholder: 'ETR-XXXX-XXXX', check: 'Duba', notFound: 'Ba a sami rahoto da wannan lambar ba.',
  invalid: 'Wannan lambar ba ta da inganci.', receivedOn: 'An karɓa a ranar', privacyNote: 'Wannan shafi yana nuna rana da matsayi kawai. Babu komai game da kai ko hoton.',
  stage: { received: 'An karɓa', under_review: 'Ana dubawa', verified: 'An tabbatar', duplicate: 'Ya yi daidai da rahoton da ya gabata' },
  docTypes: { 'Polling unit result sheet': 'Takardar sakamakon rumfar zaɓe', 'Ward collation': 'Tattara sakamakon mazaɓa', 'LGA collation': 'Tattara sakamakon ƙaramar hukuma', 'Observer report': 'Rahoton mai sa ido', Other: 'Wani' },
};

const yo: CaptureStrings = {
  title: 'Gba Ẹ̀rí', online: 'Lórí ayélujára', offline: 'Kò sí ayélujára', signIn: 'Wọlé láti gba ẹ̀rí.',
  pollingUnit: 'Ibùdó ìdìbò', choose: 'Yàn…', document: 'Ìwé', takePhoto: 'Ya fọ́tò',
  working: 'A ń ṣàyẹ̀wò fọ́tò…', saved: 'A ti gbà á, a sì ti fi pamọ́.', queued: 'Kò sí ayélujára. A ti fi pamọ́ sórí fóònù rẹ, yóò sì fi ránṣẹ́ fúnra rẹ̀.',
  receiptLabel: 'Kóòdù ìgbàwọlé rẹ', checkReceipt: 'Ṣàyẹ̀wò ìgbàwọlé', waiting: 'Ń dúró láti fi ránṣẹ́', retry: 'Tún gbìyànjú',
  discard: 'Yọ kúrò', pending: 'Ń dúró', failed: 'Kò ṣeé ṣe', anonymous: 'Fi orúkọ mi pamọ́',
  anonymousHelp: 'Àwọn olùyẹ̀wò yóò rí “Observer-XXXXXX” dípò orúkọ rẹ. A yọ ibi tí wọ́n ti ya fọ́tò kúrò nínú àwòrán náà.',
  language: 'Èdè',
  receiptTitle: 'Ṣàyẹ̀wò ìgbàwọlé rẹ', receiptIntro: 'Tẹ kóòdù tí wọ́n fún ọ láti rí i pé ìròyìn rẹ ti dé.',
  codePlaceholder: 'ETR-XXXX-XXXX', check: 'Ṣàyẹ̀wò', notFound: 'A kò rí ìròyìn fún kóòdù yìí.',
  invalid: 'Kóòdù yìí kò tọ́.', receivedOn: 'A gbà á ní', privacyNote: 'Ojú ewé yìí fi ọjọ́ àti ipò nìkan hàn. Kò sí nǹkan nípa rẹ tàbí fọ́tò náà.',
  stage: { received: 'A ti gbà á', under_review: 'A ń yẹ̀ ẹ́ wò', verified: 'A ti fìdí rẹ̀ múlẹ̀', duplicate: 'Ó bá ìròyìn tẹ́lẹ̀ mu' },
  docTypes: { 'Polling unit result sheet': 'Ìwé èsì ibùdó ìdìbò', 'Ward collation': 'Ìkójọpọ̀ èsì wọ́ọ̀dù', 'LGA collation': 'Ìkójọpọ̀ èsì ìjọba ìbílẹ̀', 'Observer report': 'Ìròyìn olùṣàkíyèsí', Other: 'Òmíràn' },
};

const ig: CaptureStrings = {
  title: 'Weta Ihe Akaebe', online: 'Na ịntanetị', offline: 'Enweghị ịntanetị', signIn: 'Banye ka ị were ihe akaebe.',
  pollingUnit: 'Ebe a na-ekpe votu', choose: 'Họrọ…', document: 'Akwụkwọ', takePhoto: 'Were foto',
  working: 'Anyị na-enyocha foto…', saved: 'Anabatara ya ma chekwaa ya.', queued: 'Enweghị ịntanetị. Echekwara ya na ekwentị gị, ọ ga-eziga onwe ya.',
  receiptLabel: 'Koodu nnata gị', checkReceipt: 'Lelee nnata', waiting: 'Na-echere izipu', retry: 'Nwaa ọzọ',
  discard: 'Wepụ', pending: 'Na-echere', failed: 'Emezughị', anonymous: 'Zoo aha m',
  anonymousHelp: 'Ndị na-enyocha ga-ahụ “Observer-XXXXXX” kama aha gị. A na-ewepụ ebe e were foto ahụ na foto ahụ.',
  language: 'Asụsụ',
  receiptTitle: 'Lelee nnata gị', receiptIntro: 'Tinye koodu e nyere gị ka ị hụ na akụkọ gị erutela.',
  codePlaceholder: 'ETR-XXXX-XXXX', check: 'Lelee', notFound: 'Achọtaghị akụkọ maka koodu a.',
  invalid: 'Koodu a adịghị mma.', receivedOn: 'Anabatara na', privacyNote: 'Ibe a na-egosi naanị ụbọchị na ọnọdụ. Ọ dịghị ihe gbasara gị ma ọ bụ foto ahụ.',
  stage: { received: 'Anabatara', under_review: 'Na-enyocha', verified: 'Edobere ya', duplicate: 'Ọ dabara na akụkọ mbụ' },
  docTypes: { 'Polling unit result sheet': 'Akwụkwọ nsonaazụ ebe a na-ekpe votu', 'Ward collation': 'Ngụkọta nsonaazụ ward', 'LGA collation': 'Ngụkọta nsonaazụ LGA', 'Observer report': 'Akụkọ onye na-ahụ maka', Other: 'Ọzọ' },
};

const pcm: CaptureStrings = {
  title: 'Capture', online: 'You get network', offline: 'No network', signIn: 'Sign in make you capture evidence.',
  pollingUnit: 'Polling unit', choose: 'Choose…', document: 'Paper', takePhoto: 'Snap photo',
  working: 'We dey check the photo…', saved: 'We don receive am and keep am.', queued: 'No network. We don save am for your phone, e go send by itself.',
  receiptLabel: 'Your receipt code', checkReceipt: 'Check receipt', waiting: 'Dey wait to send', retry: 'Try again',
  discard: 'Remove', pending: 'Dey wait', failed: 'E no work', anonymous: 'Hide my name',
  anonymousHelp: 'Reviewers go see “Observer-XXXXXX” instead of your name. We go remove where you snap the photo from the picture.',
  language: 'Language',
  receiptTitle: 'Check your receipt', receiptIntro: 'Put the code wey dem give you to see say your report don reach.',
  codePlaceholder: 'ETR-XXXX-XXXX', check: 'Check', notFound: 'We no see any report for this code.',
  invalid: 'This code no correct.', receivedOn: 'We receive am on', privacyNote: 'This page dey show only the date and status. Nothing about you or the photo.',
  stage: { received: 'We don receive am', under_review: 'Dem dey check am', verified: 'Dem don confirm am', duplicate: 'E match one earlier report' },
  docTypes: { 'Polling unit result sheet': 'Polling unit result sheet', 'Ward collation': 'Ward collation', 'LGA collation': 'LGA collation', 'Observer report': 'Observer report', Other: 'Other' },
};

export const STRINGS: Record<Lang, CaptureStrings> = { en, ha, yo, ig, pcm };

export function isLang(v: string | null | undefined): v is Lang {
  return v === 'en' || v === 'ha' || v === 'yo' || v === 'ig' || v === 'pcm';
}
