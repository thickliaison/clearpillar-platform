require('dotenv').config();
const express = require('express');
const multer = require('multer');
const router = express.Router();
const nodemailer = require('nodemailer');
const {
  fetchWorkshopsByIds,
  describeWorkshop,
} = require('../utils/bootcampWorkshops');

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  // debug: true,
  // logger: true
});

router.post('/interest-form', async (req, res) => {
  console.log('In interest form route');
  const { fullname, email, phonenumber, services, message } = req.body;

  console.log("Services: ", services);
  
  console.log('Interest route: selected services are ', services);

  // send new interest form to home office email
  const mailOptionsOffice = {
    from: process.env.EMAIL_USER,
    to: process.env.EMAIL_USER, 
    subject: 'New Client Interest Submission',
    text: `
      A potential client has submitted their interest form:

      Full Name: ${fullname}
      Email: ${email}
      Phone Number: ${phonenumber}
      
      Services Interested In:
      ${services}
      
      Additional Message: ${message}
    `
  };

  // email confirmation student
  const mailOptionsStudent = {
    from: process.env.EMAIL_USER,
    to: email, // send confirmation to the student's email
    subject: 'Thank You for Your Interest',
    html: `
    <html>
      <body>
        <h3>Hi ${fullname},</h3>
        <p>Thank you for your interest in ClearPillar!</p>
        <p>We have received your inquiry and someone from our team will reach out to you shortly.</p>
        <p>If you have any immediate questions, feel free to reply to this email.</p>
        <p>Best regards,</p>
        <p>ClearPillar Team</p>
        <p><img src="https://clearpillar.us/favicon.png" alt="Brand Logo" style="width: 50px; height: 50px;" /></p>
        <p>+1 (347) 400-4166</p>
        <p>https://clearpillar.us</p>
      </body>
    </html>
  `
  };

  try {
    console.log("Sending office email");
    await transporter.sendMail(mailOptionsOffice);
    console.log("Sent office email");

    console.log("Sending confirmation email to student");
    await transporter.sendMail(mailOptionsStudent);
    console.log("Sent confirmation email to student");

    res.status(200).send({ message: 'Interest form submitted, and emails sent successfully!' });
  } catch (error) {
    console.error('Error sending emails:', error);
    res.status(500).send({ error: 'Failed to send emails' });
  }
});

const upload = multer();

router.post('/application-form', upload.single('resume'), async (req, res) => {
  const { fullname, email, phonenumber, linkedin, position } = req.body;
  const resume = req.file;
  console.log(req.body)  
  console.log(resume)

  const mailOptionsOffice = {
    from: process.env.EMAIL_USER,
    to: process.env.EMAIL_USER, 
    subject: 'New Applicant Form Submission',
    text: `
      A potential ${position} has submitted their application form:

      Full Name: ${fullname}
      Email: ${email}
      Phone Number: ${phonenumber}
      
      LinkedIn: ${linkedin}
    `,
    attachments: [
      {
          filename: resume.originalname,
          content: resume.buffer,
      },
    ],
  };

  const mailOptionsApplicant = {
    from: process.env.EMAIL_USER,
    to: email, // send confirmation to the applicant's email
    subject: 'Thank You for Your Application to ClearPillar',
    html: `
    <html>
      <body>
        <h3>Hi ${fullname},</h3>
        <p>Thank you for your application! We are excited that you want to be part of ClearPillar!</p>
        <p>Your application has been received for the position: ${position}.</p>
        <p>If your application is selected to move forward, you will be contacted directly.</p>
        <p>Best regards,</p>
        <p>ClearPillar Team</p>
        <p><img src="https://clearpillar.us/favicon.png" alt="Brand Logo" style="width: 50px; height: 50px;" /></p>
        <p>+1 (347) 400-4166</p>
        <p>https://clearpillar.us</p>
      </body>
    </html>
  `
  };

  try {
    console.log("Sending office email");
    await transporter.sendMail(mailOptionsOffice);
    console.log("Sent office email");

    console.log("Sending confirmation email to applicant");
    await transporter.sendMail(mailOptionsApplicant);
    console.log("Sent confirmation email to applicant");

    res.status(200).send({ message: 'Application form submitted, and emails sent successfully!' });
  } catch (error) {
    console.error('Error sending emails:', error);
    res.status(500).send({ error: 'Failed to send emails' });
  }
})

// "Invite others" in the bootcamp confirmation email: a mailto link with no
// recipient, so the registrant picks who to invite. encodeURIComponent (not
// URLSearchParams) so spaces become %20; some mail apps show "+" literally.
const BOOTCAMP_REGISTER_URL = 'https://clearpillar.us/resources/bootcamp/register';
const INVITE_SUBJECT = 'Join me at the ClearPillar College Bootcamp';
const INVITE_BODY = [
  'Hi,',
  '',
  "I just registered for ClearPillar's College Bootcamp for high school students and families, and thought you might be interested too.",
  '',
  `You can see the workshops and register here: ${BOOTCAMP_REGISTER_URL}`,
].join('\n');
const INVITE_MAILTO = `mailto:?subject=${encodeURIComponent(INVITE_SUBJECT)}&body=${encodeURIComponent(INVITE_BODY)}`;

router.post('/bootcamp-register', async (req, res) => {
  const {
    firstName,
    lastName,
    gradeLevel,
    gradeOther,
    highSchool,
    studentEmail,
    studentPhone,
    parentName,
    parentEmail,
    parentPhone,
    preferredLanguage,
    attendanceFormat,
    workshopIds,
    topics,
    hearAbout,
    hearAboutOther,
    photoPermission,
    communicationConsent,
    registrationConfirmation,
  } = req.body;

  // Look the chosen workshops up in the sheet instead of trusting titles or
  // times from the browser. Older clients don't send workshopIds at all.
  const requestedIds = Array.isArray(workshopIds)
    ? [...new Set(workshopIds.filter((id) => typeof id === 'string'))]
    : [];
  let workshops = [];
  let workshopLookupFailed = false;
  if (requestedIds.length > 0) {
    try {
      const open = (await fetchWorkshopsByIds(requestedIds)).filter(
        (w) => w.isOpen,
      );
      // If two sheet rows share an id, keep the first.
      workshops = open.filter(
        (w, i) => open.findIndex((other) => other.id === w.id) === i,
      );
    } catch (error) {
      // Don't lose a registration because Google Sheets is unreachable;
      // the office email still gets the raw ids.
      console.error('Failed to look up bootcamp workshops:', error);
      workshopLookupFailed = true;
    }
    const foundIds = new Set(workshops.map((w) => w.id));
    if (
      !workshopLookupFailed &&
      requestedIds.some((id) => !foundIds.has(id))
    ) {
      return res.status(400).send({
        error: 'One or more selected workshops are closed or no longer available.',
      });
    }
  }

  const workshopsOfficeText = workshopLookupFailed
    ? `(Could not load workshop details. Selected ids: ${requestedIds.join(', ')})`
    : workshops.map(describeWorkshop).join('\n      ') || 'None selected';

  const workshopsParentHtml = workshops.length
    ? `<p><strong>Workshops you registered for:</strong></p>
        <ul>${workshops
          .map((w) => `<li>${escapeHtml(describeWorkshop(w))}</li>`)
          .join('')}</ul>`
    : '';

  const gradeDisplay = gradeLevel === 'Other' ? gradeOther : gradeLevel;
  const hearAboutDisplay = hearAbout === 'Other' ? hearAboutOther : hearAbout;

  const mailOptionsOffice = {
    from: process.env.EMAIL_USER,
    to: process.env.EMAIL_USER,
    subject: 'New Bootcamp Registration',
    text: `
      A new bootcamp registration has been submitted:

      Student First Name: ${firstName}
      Student Last Name: ${lastName}
      Grade Level: ${gradeDisplay}
      High School: ${highSchool}
      Student Email: ${studentEmail}
      Student Phone: ${studentPhone || 'Not provided'}

      Parent/Guardian Name: ${parentName}
      Parent/Guardian Email: ${parentEmail}
      Parent/Guardian Phone: ${parentPhone}

      Preferred Language: ${preferredLanguage}
      Attendance Format: ${attendanceFormat}

      Workshops:
      ${workshopsOfficeText}

      Topics of Interest:
      ${topics.join(', ')}

      How They Heard About the Program: ${hearAboutDisplay}

      Photo/Video Permission: ${photoPermission ? 'Yes' : 'No'}
      Communication Consent: ${communicationConsent ? 'Yes' : 'No'}
      Registration Confirmation Acknowledged: ${registrationConfirmation ? 'Yes' : 'No'}
    `,
  };

  const mailOptionsParent = {
    from: process.env.EMAIL_USER,
    to: [parentEmail, studentEmail].filter(Boolean),
    subject: 'Bootcamp Registration Confirmation',
    html: `
    <html>
      <body>
        <h3>Hi ${escapeHtml(parentName)},</h3>
        <p>Thank you for registering ${escapeHtml(firstName)} ${escapeHtml(lastName)} for the ClearPillar Bootcamp!</p>
        <p>We have received your registration and will follow up with additional program information and a short participant questionnaire.</p>
        ${workshopsParentHtml}
        <p><strong>To Attend In Person:</strong><br />
        90-02 Queens Blvd, Suite 2D<br />
        Elmhurst, NY 11373</p>
        <p><strong>To Attend Remotely:</strong><br />
        Zoom Meeting ID: 826 3526 0340<br />
        Passcode: 2026CP<br />
        <a href="https://us06web.zoom.us/meeting/register/deAswTdcR52TZxvQDO5F3g">Register for the Zoom link</a></p>
        <p>Students and families who attend in person will receive a complimentary gift with a retail value of $33, sponsored by <a href="https://www.arborelife.com">Arboré</a>.</p>
        <p><strong>Note:</strong> Sessions are not recorded, so please plan to attend live.</p>
        <p>If you have any questions, feel free to reply to this email.</p>
        <p>Questions? Let us know at <a href="mailto:support@clearpillar.us">support@clearpillar.us</a> or at 347-400-4166.</p>
        <p>Know someone who'd benefit? Invite them to register:</p>
        <p><a href="${escapeHtml(INVITE_MAILTO)}" style="display: inline-block; padding: 10px 24px; background-color: #FFE144; color: #0f062a; font-weight: bold; text-decoration: none; border-radius: 24px;">Invite others</a></p>
        <p>Or share this link: <a href="${BOOTCAMP_REGISTER_URL}">${BOOTCAMP_REGISTER_URL}</a></p>
        <p>Best regards,</p>
        <p>ClearPillar Team</p>
        <p><img src="https://clearpillar.us/favicon.png" alt="Brand Logo" style="width: 50px; height: 50px;" /></p>
        <p>+1 (347) 400-4166</p>
        <p>https://clearpillar.us</p>
      </body>
    </html>
    `,
  };

  try {
    await transporter.sendMail(mailOptionsOffice);
    await transporter.sendMail(mailOptionsParent);
    res.status(200).send({ message: 'Bootcamp registration submitted successfully!' });
  } catch (error) {
    console.error('Error sending bootcamp registration emails:', error);
    res.status(500).send({ error: 'Failed to send registration emails' });
  }
});

module.exports = router;