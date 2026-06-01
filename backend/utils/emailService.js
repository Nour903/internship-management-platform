import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
  tls: {
    //bypass certificate verification (for development only)
    rejectUnauthorized: false
  }
});

export const sendWelcomeEmail = async (email, name, role) => {
  try {
    const template = role === 'intern' 
      ? {
          subject: 'Bienvenue sur la plateforme des stagiaires',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #2563eb;">Bonjour ${name},</h2>
              <p>Votre compte stagiaire a été créé avec succès.</p>
              <p>Vous pouvez maintenant vous connecter à la plateforme.</p>
              <p>Cordialement,<br>L'équipe de gestion des stages</p>
            </div>
          `
        }
      : {
          subject: 'Bienvenue sur la plateforme des encadrants',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #2563eb;">Bonjour ${name},</h2>
              <p>Votre compte encadrant a été créé avec succès.</p>
              <p>Vous pouvez maintenant gérer vos stagiaires sur la plateforme.</p>
              <p>Cordialement,<br>L'équipe de gestion des stages</p>
            </div>
          `
        };

    await transporter.sendMail({
      from: `"Gestion des Stages" <${process.env.EMAIL_FROM}>`,
      to: email,
      ...template,
    });

    console.log(`Welcome email sent to ${email}`);
  } catch (error) {
    console.error('Error sending welcome email:', error);
  }
};

export const sendInternshipAssignmentEmail = async (email, name, accessCode, internshipDetails) => {
  try {
    await transporter.sendMail({
      from: `"Gestion des Stages" <${process.env.EMAIL_FROM}>`,
      to: email,
      subject: 'Votre code d\'accès pour votre stage',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Bonjour ${name},</h2>
          <p>Vous avez été assigné à un nouveau stage :</p>
          
          <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <p><strong>Sujet :</strong> ${internshipDetails.subject}</p>
            <p><strong>Domaine :</strong> ${internshipDetails.domain}</p>
            <p><strong>Période :</strong> Du ${new Date(internshipDetails.duration.start).toLocaleDateString()} au ${new Date(internshipDetails.duration.end).toLocaleDateString()}</p>
          </div>
          
          <div style="background: #e5e7eb; padding: 16px; border-radius: 8px; margin: 16px 0; text-align: center;">
            <p style="margin-bottom: 8px;">Votre code d'accès unique :</p>
            <p style="font-size: 24px; font-weight: bold; letter-spacing: 2px; margin: 0; color: #2563eb;">${accessCode}</p>
          </div>
          
          <p>Utilisez ce code pour accéder à votre espace stagiaire et consulter les détails de votre stage.</p>
          <p>Cordialement,<br>L'équipe de gestion des stages</p>
        </div>
      `,
    });

    console.log(`Internship assignment email sent to ${email}`);
  } catch (error) {
    console.error('Error sending internship assignment email:', error);
  }
};

export const sendPasswordResetEmail = async (email, resetToken) => {
  try {
    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    
    await transporter.sendMail({
      from: `"Gestion des Stages" <${process.env.EMAIL_FROM}>`,
      to: email,
      subject: 'Réinitialisation de votre mot de passe',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Réinitialisation de mot de passe</h2>
          <p>Vous avez demandé à réinitialiser votre mot de passe. Cliquez sur le lien ci-dessous pour continuer:</p>
          
          <div style="text-align: center; margin: 20px 0;">
            <a href="${resetLink}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
              Réinitialiser le mot de passe
            </a>
          </div>
          
          <p>Si vous n'avez pas demandé cette réinitialisation, veuillez ignorer cet email.</p>
          <p>Cordialement,<br>L'équipe de gestion des stages</p>
          
          <p style="font-size: 12px; color: #666; margin-top: 20px;">
            Lien de réinitialisation: ${resetLink}
          </p>
        </div>
      `,
    });

    console.log(`Password reset email sent to ${email}`);
    return { success: true };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    return { success: false, error: error.message };
  }
};