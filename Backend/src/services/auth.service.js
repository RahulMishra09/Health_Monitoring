const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

// Create email transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    },
    tls: {
      rejectUnauthorized: false
    }
  });
};

// Send verification email
const sendVerificationEmail = async (email, token, fullName) => {
  const transporter = createTransporter();
  
  const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:3001'}/verify-email?token=${token}`;
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'Health Monitoring <noreply@healthmonitoring.com>',
    to: email,
    subject: 'Verify Your Email - Health Monitoring System',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2c3e50;">Welcome to Health Monitoring System!</h2>
        <p>Hello ${fullName},</p>
        <p>Thank you for registering with our Health Monitoring System. To complete your registration and start monitoring your health, please verify your email address.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verificationUrl}" 
             style="background-color: #3498db; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">
            Verify Email Address
          </a>
        </div>
        <p>If the button doesn't work, you can also copy and paste this link into your browser:</p>
        <p style="word-break: break-all; color: #7f8c8d;">${verificationUrl}</p>
        <p><strong>This link will expire in 24 hours.</strong></p>
        <p>If you didn't create an account with us, please ignore this email.</p>
        <hr style="border: 1px solid #ecf0f1; margin: 30px 0;">
        <p style="color: #7f8c8d; font-size: 12px;">Health Monitoring System - Your Health, Our Priority</p>
      </div>
    `
  };
  
  await transporter.sendMail(mailOptions);
  logger.info(`Verification email sent to: ${email}`);
};

// Send password reset email
const sendPasswordResetEmail = async (email, token, fullName) => {
  const transporter = createTransporter();
  
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3001'}/reset-password?token=${token}`;
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'Health Monitoring <noreply@healthmonitoring.com>',
    to: email,
    subject: 'Password Reset Request - Health Monitoring System',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #e74c3c;">Password Reset Request</h2>
        <p>Hello ${fullName},</p>
        <p>We received a request to reset your password for your Health Monitoring System account.</p>
        <p>If you requested this password reset, click the button below to set a new password:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" 
             style="background-color: #e74c3c; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">
            Reset Password
          </a>
        </div>
        <p>If the button doesn't work, you can also copy and paste this link into your browser:</p>
        <p style="word-break: break-all; color: #7f8c8d;">${resetUrl}</p>
        <p><strong>This link will expire in 1 hour.</strong></p>
        <p>If you didn't request a password reset, please ignore this email. Your password will remain unchanged.</p>
        <p>For security reasons, if you continue to receive these emails without requesting them, please contact our support team.</p>
        <hr style="border: 1px solid #ecf0f1; margin: 30px 0;">
        <p style="color: #7f8c8d; font-size: 12px;">Health Monitoring System - Your Health, Our Priority</p>
      </div>
    `
  };
  
  await transporter.sendMail(mailOptions);
  logger.info(`Password reset email sent to: ${email}`);
};

// Send welcome email after verification
const sendWelcomeEmail = async (email, fullName) => {
  const transporter = createTransporter();
  
  const dashboardUrl = `${process.env.FRONTEND_URL || 'http://localhost:3001'}/dashboard`;
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'Health Monitoring <noreply@healthmonitoring.com>',
    to: email,
    subject: 'Welcome to Health Monitoring System!',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #27ae60;">Welcome Aboard!</h2>
        <p>Hello ${fullName},</p>
        <p>Congratulations! Your email has been verified and your Health Monitoring System account is now active.</p>
        <p>Here's what you can do now:</p>
        <ul>
          <li>Connect your health monitoring devices</li>
          <li>Set up your health profile and goals</li>
          <li>Start tracking your vital signs</li>
          <li>Monitor your health trends and insights</li>
          <li>Receive personalized health recommendations</li>
        </ul>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${dashboardUrl}" 
             style="background-color: #27ae60; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">
            Go to Dashboard
          </a>
        </div>
        <p>If you have any questions or need help getting started, don't hesitate to reach out to our support team.</p>
        <hr style="border: 1px solid #ecf0f1; margin: 30px 0;">
        <p style="color: #7f8c8d; font-size: 12px;">Health Monitoring System - Your Health, Our Priority</p>
      </div>
    `
  };
  
  await transporter.sendMail(mailOptions);
  logger.info(`Welcome email sent to: ${email}`);
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail
};