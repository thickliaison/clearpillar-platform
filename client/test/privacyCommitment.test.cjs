// Content contract for Rachel's privacy updates: the exact words visitors
// read in each language. Rendering, placement and links are checked in a browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const LOCALES = path.join(__dirname, '..', 'src', 'locales');
const load = (lng) => JSON.parse(fs.readFileSync(path.join(LOCALES, lng, 'privacyCommitment.json'), 'utf8'));
const REVIEW_KEY = '_translation-status';
const plain = (s) => s.replace(/<\/?strong>/g, '');

// Source: ClearPillar_Our_Privacy_Commitment.docx, attached to Rachel's email
// "ClearPillar – Privacy Commitment and Data Collection Updates" (2026-12-24).
const PAGE = {
  title: 'Our Privacy Commitment',
  intro: 'At ClearPillar, we believe that receiving quality educational support should never come at the expense of your personal privacy.',
  sections: [
    {
      heading: 'We Collect Only What We Need',
      paragraphs: [
        'We are committed to collecting only the personal information reasonably necessary to provide our tutoring, academic support, and college advisory services.',
        'We do not request or retain unnecessary sensitive personal information, such as Social Security numbers, government-issued identification numbers, or financial account credentials, as part of our ordinary educational services.',
      ],
    },
    {
      heading: 'Privacy by Design',
      paragraphs: [
        'Our approach to privacy begins before information is collected. By minimizing the amount of personal information we maintain, we aim to reduce the potential harm to students and their families in the event of a cybersecurity incident.',
      ],
    },
    {
      heading: 'We Never Sell Your Personal Information',
      paragraphs: [
        'We do not sell, rent, or commercially license your personal information.',
        "We do not use students' personal information for third-party targeted advertising. When information must be shared with authorized service providers to deliver our services, we take reasonable steps to ensure that it is appropriately protected and used for its authorized purpose.",
      ],
    },
    {
      heading: 'Protecting Children and Families',
      paragraphs: [
        'We recognize our responsibility to protect the privacy of children and minors. We are committed to age-appropriate privacy practices and obtaining appropriate parental or guardian consent where required.',
      ],
    },
    {
      heading: 'Protecting Your Financial Information',
      paragraphs: [
        'When providing financial aid advisory services, we ask families to permanently redact unnecessary sensitive personal information from their supporting documents before submission.',
        'Our objective is to understand your financial circumstances without unnecessarily collecting information that could compromise your identity or financial security.',
      ],
    },
    {
      heading: 'Responsible Data Retention and Security',
      paragraphs: [
        'We are committed to maintaining appropriate security safeguards, restricting access to personal information, and retaining information only for as long as reasonably necessary to fulfill its intended purpose or applicable legal obligations.',
      ],
    },
    {
      heading: 'Our Promise to You',
      paragraphs: [
        "Our business is built on providing educational services, developing students' potential, and earning the trust of the families we serve — not commercializing their personal information.",
      ],
    },
  ],
  signature: 'ClearPillar',
  date: 'Date: January 1, 2027',
};
// The one body sentence the docx sets in bold: [section, paragraph].
const BOLD_AT = [[2, 0]];
const TAGLINE = 'Your Education. Your Data. Your Privacy.';
const HOME_POINTS = [
  'We collect only the information we need.',
  'We NEVER sell your personal information.',
  'We protect student confidentiality.',
];
const LINK = 'Our Privacy Commitment';
const NOTICE = {
  title: 'Your Privacy Matters to Us',
  body: 'We collect only the personal information necessary to provide our educational services. We do not sell, rent, or commercially license your personal information.',
  link: 'Read Our Privacy Commitment',
};

function flatten(obj, prefix = '') {
  return Object.entries(obj).reduce((out, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === 'object' ? { ...out, ...flatten(v, key) } : { ...out, [key]: v };
  }, {});
}
const boldPositions = (page) =>
  page.sections.flatMap((s, i) => s.paragraphs.map((p, j) => (/<strong>.+?<\/strong>/.test(p) ? [i, j] : null))).filter(Boolean);

test('en: page title, intro, sections, signature and date read exactly as in the docx, in order', () => {
  const { page } = load('en');
  assert.equal(page.title, PAGE.title);
  assert.equal(page.intro, PAGE.intro);
  assert.deepEqual(
    page.sections.map((s) => ({ heading: s.heading, paragraphs: s.paragraphs.map(plain) })),
    PAGE.sections,
  );
  assert.equal(page.signature, PAGE.signature);
  assert.equal(page.date, PAGE.date);
});

test('en: the sentence the docx sets in bold is bold, wholly, and nothing else is', () => {
  const { page } = load('en');
  assert.deepEqual(boldPositions(page), BOLD_AT);
  const [i, j] = BOLD_AT[0];
  assert.equal(page.sections[i].paragraphs[j], `<strong>${PAGE.sections[i].paragraphs[j]}</strong>`);
  assert.doesNotMatch(JSON.stringify([page.title, page.intro, page.signature, page.date]), /<strong>/);
});

test('en: one tagline, shared by the homepage heading and the page closing', () => {
  assert.equal(load('en').tagline, TAGLINE);
});

test('en: homepage bullets and the "Our Privacy Commitment" link label', () => {
  const en = load('en');
  assert.deepEqual(en.home.points, HOME_POINTS);
  assert.equal(en.link, LINK);
});

test('en: form notice heading, body and link', () => {
  assert.deepEqual(load('en').notice, NOTICE);
});

test('en: page offers a labelled link to the full privacy policy', () => {
  assert.match(load('en').page['policy-link'], /Privacy Policy/);
});

test('en is final: it carries no review marker', () => {
  assert.equal(load('en')[REVIEW_KEY], undefined);
});

test('zh: same strings and same section/paragraph counts as en', () => {
  const zhKeys = Object.keys(flatten(load('zh'))).filter((k) => k !== REVIEW_KEY).sort();
  assert.deepEqual(zhKeys, Object.keys(flatten(load('en'))).sort());
});

test('zh: every string is translated into Traditional Chinese', () => {
  const en = flatten(load('en'));
  for (const [key, value] of Object.entries(flatten(load('zh')))) {
    if (key === REVIEW_KEY || key === 'page.signature') continue; // brand name stays ClearPillar
    assert.ok(value.trim(), `${key} is empty`);
    assert.notEqual(value, en[key], `${key} is untranslated`);
    assert.match(value, /[\u4e00-\u9fff]/, `${key} has no Chinese`);
    // Simplified-only forms of characters this text needs; zh/*.json is Traditional.
    assert.doesNotMatch(value, /[们这个资讯护隐与为习辅导务费让说时会证财儿负责诺]/, `${key} uses Simplified characters`);
  }
});

test('zh: the bold sentence is in the same place as en', () => {
  assert.deepEqual(boldPositions(load('zh').page), BOLD_AT);
});

test('zh is marked as a draft for Rachel to review, not final', () => {
  const status = load('zh')[REVIEW_KEY];
  assert.match(status, /DRAFT/);
  assert.match(status, /Rachel/);
});
