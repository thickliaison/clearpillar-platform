// Route-level specs for POST /api/bootcamp-register. Nodemailer and the
// Google Sheets CSV fetch are mocked; nothing leaves the machine.

const mockSendMail = jest.fn();
jest.mock('nodemailer', () => ({
  createTransport: () => ({ sendMail: mockSendMail }),
}));

const request = require('supertest');
const app = require('../app');

const WORKSHOPS_CSV = [
  'id,title,date,startTime,endTime,shortDescription,status,format,location,meetingLink',
  'essays,College Essays,"December 5, 2026",3:00 PM,4:30 PM,Write a strong essay,Open,In-Person & Remote,Elmhurst,https://zoom.example/essays',
  'fafsa,Financial Aid,"January 9, 2027",11:00 AM,,FAFSA walkthrough,,Remote,,',
  'old,Old Workshop,"October 1, 2026",1:00 PM,2:00 PM,Past,Closed,,,',
].join('\n');

function mockSheet(csv = WORKSHOPS_CSV) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: () => Promise.resolve(csv),
  });
}

function registration(overrides = {}) {
  return {
    firstName: 'Mei',
    lastName: 'Chen',
    gradeLevel: '11th Grade',
    gradeOther: '',
    highSchool: 'Newtown High School',
    studentEmail: 'student@example.com',
    studentPhone: '7185550100',
    parentName: 'Lin Chen',
    parentEmail: 'parent@example.com',
    parentPhone: '7185550101',
    preferredLanguage: 'Both',
    attendanceFormat: 'In Person',
    workshopIds: ['essays', 'fafsa'],
    topics: ['College Essays', 'Scholarships'],
    hearAbout: 'Flyer',
    hearAboutOther: '',
    photoPermission: true,
    communicationConsent: true,
    registrationConfirmation: true,
    ...overrides,
  };
}

const officeMail = () => mockSendMail.mock.calls[0][0];
const confirmationMail = () => mockSendMail.mock.calls[1][0];

function register(overrides) {
  return request(app).post('/api/bootcamp-register').send(registration(overrides));
}

beforeEach(() => {
  process.env.EMAIL_USER = 'office@example.com';
  mockSendMail.mockReset().mockResolvedValue({});
  mockSheet();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  delete global.fetch;
});

describe('POST /api/bootcamp-register', () => {
  test('sends the office and confirmation emails for open workshops', async () => {
    const res = await register();
    expect(res.status).toBe(200);
    expect(mockSendMail).toHaveBeenCalledTimes(2);
    expect(officeMail()).toMatchSnapshot('office email');
    expect(confirmationMail()).toMatchSnapshot('confirmation email');
  });

  test('sends the confirmation to both parent and student', async () => {
    await register();
    expect(confirmationMail().to).toEqual(['parent@example.com', 'student@example.com']);
  });

  test('rejects a closed workshop with 400 and sends no email', async () => {
    const res = await register({ workshopIds: ['essays', 'old'] });
    expect(res.status).toBe(400);
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  test('rejects an unknown workshop id with 400 and sends no email', async () => {
    const res = await register({ workshopIds: ['nope'] });
    expect(res.status).toBe(400);
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  test('still registers when the sheet is unreachable, listing raw ids for the office', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network down'));
    const res = await register();
    expect(res.status).toBe(200);
    expect(officeMail().text).toContain(
      'Could not load workshop details. Selected ids: essays, fafsa',
    );
    expect(confirmationMail().html).not.toContain('Workshops you registered for');
  });

  test('works with no workshops selected (older clients)', async () => {
    const res = await register({ workshopIds: undefined });
    expect(res.status).toBe(200);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(officeMail().text).toContain('None selected');
  });

  test('escapes HTML in parent and student names (regression)', async () => {
    await register({
      parentName: '<a href="https://evil.example">Click</a>',
      firstName: 'Mei<img src=x>',
      lastName: 'O"Brien & Co',
    });
    const { html } = confirmationMail();
    expect(html).not.toContain('<a href="https://evil.example">');
    expect(html).not.toContain('<img src=x>');
    expect(html).toContain('Hi &lt;a href=&quot;https://evil.example&quot;&gt;Click&lt;/a&gt;,');
    expect(html).toContain('Mei&lt;img src=x&gt; O&quot;Brien &amp; Co');
  });

  test('returns 500 when an email fails to send', async () => {
    mockSendMail.mockRejectedValueOnce(new Error('smtp down'));
    const res = await register();
    expect(res.status).toBe(500);
  });
});

describe('"Invite others" in the confirmation email', () => {
  const WORKSHOPS_URL = 'https://clearpillar.us/resources/bootcamp';

  // The raw href attribute of the "Invite others" link, as written in the HTML.
  function rawInviteHref(html) {
    const match = html.match(/<a\b[^>]*\bhref="(mailto:[^"]*)"[^>]*>\s*Invite others\s*<\/a>/);
    return match ? match[1] : null;
  }

  // The mailto: URL a mail client would open (HTML attribute escaping undone).
  async function inviteMailto(overrides) {
    await register(overrides);
    const raw = rawInviteHref(confirmationMail().html);
    expect(raw).not.toBeNull();
    const href = raw.replace(/&amp;/g, '&');
    const [address, query = ''] = href.slice('mailto:'.length).split('?');
    return { address, query, params: new URLSearchParams(query) };
  }

  test('has an "Invite others" mailto link', async () => {
    await register();
    expect(rawInviteHref(confirmationMail().html)).not.toBeNull();
  });

  test('leaves the recipient empty so the sender chooses who to invite', async () => {
    const { address } = await inviteMailto();
    expect(address).toBe('');
  });

  test('pre-fills a subject about the ClearPillar Bootcamp', async () => {
    const subject = (await inviteMailto()).params.get('subject');
    expect(subject).toMatch(/ClearPillar/);
    expect(subject).toMatch(/Bootcamp/i);
  });

  test('pre-fills a body linking to the workshops page, not the registration form', async () => {
    const body = (await inviteMailto()).params.get('body');
    expect(body.match(/https?:\/\/\S+/g)).toEqual([WORKSHOPS_URL]);
  });

  test('offers the workshops page as the plain share link', async () => {
    await register();
    const match = confirmationMail().html.match(/Or share this link: <a href="([^"]*)">([^<]*)<\/a>/);
    expect(match).not.toBeNull();
    expect(match[1]).toBe(WORKSHOPS_URL);
    expect(match[2]).toBe(WORKSHOPS_URL);
  });

  test('encodes spaces as %20, never + or a literal space', async () => {
    const { query } = await inviteMailto();
    expect(query).toContain('%20');
    expect(query).not.toContain('+');
    expect(query).not.toContain(' ');
  });

  test('writes the & between subject and body as &amp; in the HTML', async () => {
    await register();
    const raw = rawInviteHref(confirmationMail().html);
    expect(raw).not.toBeNull();
    expect(raw).toContain('&amp;body=');
    expect(raw).not.toMatch(/&(?!amp;)/);
  });

  test('never includes the registrant’s names or emails in the invite', async () => {
    const { params } = await inviteMailto();
    const invite = `${params.get('subject')} ${params.get('body')}`;
    for (const value of ['Mei', 'Chen', 'student@example.com', 'parent@example.com']) {
      expect(invite).not.toContain(value);
    }
  });

  test('still appears when the workshop lookup failed', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network down'));
    await register();
    expect(rawInviteHref(confirmationMail().html)).not.toBeNull();
  });

  test('sits after the workshop list and before the sign-off', async () => {
    await register();
    const { html } = confirmationMail();
    const invite = html.indexOf('Invite others');
    expect(invite).toBeGreaterThan(html.indexOf('Workshops you registered for'));
    expect(invite).toBeLessThan(html.indexOf('Best regards'));
  });

  test('is not added to the office email', async () => {
    await register();
    expect(officeMail().text).not.toMatch(/invite/i);
  });
});
