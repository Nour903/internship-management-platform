import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
  tls: {
    // bypass certificate verification (ONLY FOR TESTING)
    rejectUnauthorized: false
  }
});

async function sendTest() {
  try {
    const info = await transporter.sendMail({
      from: `"Test" <${process.env.EMAIL_FROM}>`,
      to: process.env.EMAIL_USER,
      subject: 'TEST: Nodemailer is working!',
      text: 'If you see this, emails are working!',
      html: '<b>HTML version works too!</b>',
    });
    console.log('Message sent:', info.messageId);
  } catch (error) {
    console.error('Error sending email:', error);
  }
}

sendTest();