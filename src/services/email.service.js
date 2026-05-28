require('dotenv').config();
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    type: 'OAuth2',
    user: process.env.EMAIL_USER,
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    refreshToken: process.env.REFRESH_TOKEN,
  },
});

// Verify the connection configuration
transporter.verify((error, success) => {
  if (error) {
    console.error('Error connecting to email server:', error);
  } else {
    console.log('Email server is ready to send messages');
  }
});

// Function to send email
const sendEmail = async (to, subject, text, html) => {
  try {
    const info = await transporter.sendMail({
      from: `"BOB Bank" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text,
      html,
    });

    console.log('Message sent: %s', info.messageId);
    console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
  } catch (error) {
    console.error('Error sending email:', error);
  }
};

async function sendRegistrationEmail(to, name) {
  const subject = 'Welcome to BOB Bank!';
  const text = `Hi ${name},\n\nThank you for registering with BOB Bank. We're excited to have you on board!\n\nBest regards,\nBOB Bank Team`;
  const html = `<p>Hi ${name},</p><p>Thank you for registering with <strong>BOB Bank</strong>. We're excited to have you on board!</p><p>Best regards,<br>BOB Bank Team</p>`;

  await sendEmail(to, subject, text, html);
}

async function sendTransactionEmail(userEmail, name, amount, toAccount) {
  const subject = 'Transaction Successful!';
  const text = `Hi ${name},\n\nYour transaction of $${amount} to account ${toAccount} was successful.\n\nBest regards,\nBOB Bank Team`;
  const html = `<p>Hi ${name},</p><p>Your transaction of <strong>$${amount}</strong> to account <strong>${toAccount}</strong> was successful.</p><p>Best regards,<br>BOB Bank Team</p>`;

  await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionFailureEmail(userEmail, name, amount, toAccount) {
  const subject = 'Transaction Failed';
  const text = `Hi ${name},\n\nUnfortunately, your transaction of $${amount} to account ${toAccount} has failed. Please try again later or contact support.\n\nBest regards,\nBOB Bank Team`;
  const html = `<p>Hi ${name},</p><p>Unfortunately, your transaction of <strong>$${amount}</strong> to account <strong>${toAccount}</strong> has failed. Please try again later or contact support.</p><p>Best regards,<br>BOB Bank Team</p>`;

  await sendEmail(userEmail, subject, text, html);
}

module.exports = { sendRegistrationEmail, sendTransactionEmail, sendTransactionFailureEmail };