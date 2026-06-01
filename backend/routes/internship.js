import express from 'express';
import mongoose from 'mongoose';
import { authenticate, authorize } from '../middleware/auth.js';
import Internship from '../models/Internship.js';
import Intern from '../models/Intern.js';
import User from '../models/User.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { sendInternshipAssignmentEmail } from '../utils/emailService.js';
import Notification from '../models/Notification.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router(); 

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/'); // Save files to the "uploads" directory
  },
  filename: (req, file, cb) => {
    // Preserve the original file name and extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const extension = path.extname(file.originalname); // Get the file extension
    cb(null, file.fieldname + '-' + uniqueSuffix + extension); // Save with a unique name
  },
});

const upload = multer({ storage });

// Serve static files from the "uploads" directory
router.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Create internship with interns
router.post('/', 
  authenticate,
  authorize('supervisor'),
  async (req, res) => {
    try {
      console.log('Received payload:', req.body);
      const { type, stageType, accessCode, duration, domain, subject, checklist, interns } = req.body;

      // 1. Validate required fields
      if (!stageType || !domain || !duration?.start || !duration?.end) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      // 2. Validate interns array exists and has valid length
      if (!Array.isArray(interns) || interns.length === 0) {
        return res.status(400).json({ error: 'At least one intern is required' });
      }

      // 3. Validate intern count based on type
      if (
        (type === 'individual' && interns.length !== 1) || 
        (type === 'binome' && interns.length !== 2)
      ) {
        return res.status(400).json({ error: 'Invalid intern count for type' });
      }

      // 4. Create interns with error handling
      const createdInterns = [];
      const internEmails = [];
      for (const internData of interns) {
        try {
          const existingIntern = await Intern.findOne({
            $or: [{ cin: internData.cin }, { email: internData.email }]
          });
          
          if (existingIntern) {
            await Intern.findByIdAndUpdate(existingIntern._id, internData);
            createdInterns.push(existingIntern._id);
            internEmails.push({ 
              email: internData.email, 
              name: internData.name 
            });
            continue; // Skip creation if exists
          }
          // Check for existing user first
          const existingUser = await User.findOne({ email: internData.email });
          let userToUse;

          if (existingUser) {
            // Use existing user
            userToUse = existingUser;
          } else {
            // Create new user only if doesn't exist
            const newUser = new User({
              name: internData.name,
              email: internData.email,
              password: 'temporary-password',
              role: 'intern'
            });
            await newUser.save();
            userToUse = newUser;
          }

          // Proceed with intern creation using userToUse
          const intern = new Intern({
            ...internData,
            user: userToUse._id
          });
          
          const savedIntern = await intern.save();
          createdInterns.push(savedIntern._id);
          internEmails.push({ 
            email: internData.email, 
            name: internData.name 
          });
          // Update user's intern reference
          await User.findByIdAndUpdate(userToUse._id, {
            $set: { intern: savedIntern._id }
          });

        } catch (err) {
          console.error('Failed to create intern:', err.message);
          return res.status(400).json({ 
            error: `Intern validation failed: ${err.message}` 
          });
        }
      }

      // 5. Create internship with validated intern IDs
      const internship = new Internship({
        supervisor: req.user.id,
        type,
        createdAt: new Date(),
        stageType,
        accessCode: accessCode,
        duration: {
          start: new Date(duration.start),
          end: new Date(duration.end)
        },
        domain,
        subject,
        checklist,
        interns: createdInterns.map(i => i._id)
      });

      await internship.save();

      // 6. Link interns to internship
      await Intern.updateMany(
        { _id: { $in: createdInterns } }, // Filter
        { $set: { internship: internship._id } } // Update operation
      );

      // 7. Send assignment emails to all interns
      internEmails.forEach(intern => {
        sendInternshipAssignmentEmail(
          intern.email,
          intern.name,
          accessCode,
          {
            subject,
            domain,
            duration
          }
        );
      });

      res.status(201).json(internship);
      
    } catch (err) {
      console.error('Server error:', err);
      res.status(500).json({ 
        error: 'Internal server error',
        details: process.env.NODE_ENV !== 'production' ? err.message : undefined
      });
    }
  }
);


router.get('/my-internships',
  authenticate,
  authorize(['supervisor', 'admin']),
  async (req, res) => {
    try {
        const filter = req.user.role === 'admin' 
          ? {} 
          : { supervisor: req.user.id };

        const internships = await Internship.find(filter)
        .populate({
          path: 'interns',
          select: '_id name birthDate cin address universityType universityName branch email progress',
          options: { lean: true }
        })
        .populate({
          path: 'supervisor',
          select: 'name email'
        })

      res.json(internships);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

router.put('/:id', 
  authenticate,
  authorize('supervisor'),
  async (req, res) => {
    try {
      const updatedInternship = await Internship.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true }
      ).populate({
        path: 'interns',
        select: '_id name birthDate cin address universityType universityName branch email', 
        options: { lean: true }
      })
      
      res.json(updatedInternship);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
);

// Update progress (only interns can update)
router.put('/:id/progress', 
  authenticate,
  authorize(['intern']), // Only interns can update progress
  async (req, res) => {
    try {
      const { progress, completedTasks } = req.body;

      // Log the received data
      console.log('Received progress:', progress);
      console.log('Received completedTasks:', completedTasks);

      const updatedInternship = await Internship.findByIdAndUpdate(
        req.params.id,
        { progress, completedTasks }, // Update both progress and completedTasks
        { new: true }
      );

      // Log the updated document
      console.log('Updated internship:', updatedInternship);

      res.json(updatedInternship);
    } catch (err) {
      console.error('Error updating progress:', err);
      res.status(400).json({ error: err.message });
    }
  }
);

router.post('/:id/documents', 
  authenticate,
  authorize(['supervisor', 'intern', 'admin']),
  upload.array('files'),
  async (req, res) => {
    try {
      console.log("Uploaded files:", req.files);

      // 1. Process uploaded files
      const files = req.files.map(file => ({
        name: file.originalname,
        date: new Date(),
        size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
        url: `${req.protocol}://${req.get('host')}/uploads/${path.basename(file.path)}`
      }));

      // 2. Update internship and get supervisor/admins
      const updatedInternship = await Internship.findByIdAndUpdate(
        req.params.id,
        { $push: { uploadedDocuments: { $each: files } } },
        { new: true }
      ).populate('supervisor', 'name email');

      // 3. Only notify if uploader is an intern
      if (req.user.role === 'intern') {
        const [admins, io] = await Promise.all([
          User.find({ role: 'admin' }, '_id name email'),
          req.app.get('socketio')
        ]);

        // Use the user ID from your middleware (req.user.id)
        const senderId = req.user.id;
        console.log('Using sender ID from middleware:', senderId);

        // Send to supervisor + all admins
        const recipients = [
          updatedInternship.supervisor.id,
          ...admins.map(a => a._id)
        ];

        // Create properly structured notifications
        const notifications = recipients.map(recipientId => ({
          recipient: recipientId,
          recipientRole: recipientId === updatedInternship.supervisor.id ? 'supervisor' : 'admin',
          sender: senderId,  // Using the ID from middleware
          senderType: 'intern',
          internship: updatedInternship._id,
          type: 'document_upload',
          files: files.map(f => ({
            name: f.name,
            url: f.url
          })),
          read: false,
          // Additional optional fields
          senderEmail: req.user.email  // From middleware
        }));

        try {
          const created = await Notification.insertMany(notifications);
          console.log('Created document upload notifications:', created);
        } catch (err) {
          console.error('Notification creation failed:', err);
          if (err.name === 'ValidationError') {
            console.error('Validation errors:', err.errors);
          }
        }

        // Create database notifications
        try {
          await Notification.insertMany(notifications);
          console.log('Notifications created successfully');
        } catch (err) {
          console.error('Notification creation error:', err);
          // Don't fail the request
        }

        // Real-time emit if Socket.IO available
        if (io) {
          const notificationPayload = {
            sender: {
              _id: senderId,
              email: req.user.email
            },
            internship: {
              _id: updatedInternship._id,
              subject: updatedInternship.subject
            },
            documents: files.map(f => f.name),
            message: `New document(s) uploaded to ${updatedInternship.subject}`,
            actionUrl: `/internships/${updatedInternship._id}/documents`
          };

          recipients.forEach(recipientId => {
            io.to(recipientId.toString()).emit('document-uploaded', notificationPayload);
          });
        }
      }

      res.json(files);
    } catch (err) {
      console.error("File upload error:", err);
      res.status(400).json({ 
        error: 'Document upload failed',
        details: process.env.NODE_ENV !== 'production' ? err.message : undefined
      });
    }
  }
);

// Delete a document from an internship
router.delete('/:internshipId/documents/:fileId', 
  authenticate,
  authorize(['intern']), // Only interns can delete their own files
  async (req, res) => {
    try {
      const { internshipId, fileId } = req.params;

      // Find the internship
      const internship = await Internship.findById(internshipId);
      if (!internship) {
        return res.status(404).json({ error: 'Internship not found' });
      }

      // Find the file in the uploadedDocuments array
      const fileIndex = internship.uploadedDocuments.findIndex(
        (file) => file._id.toString() === fileId
      );
      if (fileIndex === -1) {
        return res.status(404).json({ error: 'File not found' });
      }

      // Remove the file from the array
      internship.uploadedDocuments.splice(fileIndex, 1);

      // Save the updated internship
      await internship.save();

      res.json({ message: 'File deleted successfully' });
    } catch (error) {
      console.error('Error deleting file:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.post('/verify-access',
  authenticate,
  authorize(['intern']), 
  async (req, res) => {
    try {
      const { accessCode } = req.body;
      const userId = req.user.id; 

      // Trim and uppercase the access code for consistency
      const formattedAccessCode = accessCode.trim();

      // First find the intern document for this user
      const intern = await Intern.findOne({ user: userId });
      if (!intern) {
        return res.status(404).json({ 
          error: 'Aucun stagiaire trouvé pour cet utilisateur',
          code: 'INTERN_NOT_FOUND'
        });
      }

      // Debug logging
      console.log(`Verifying access for intern: ${intern._id}, access code: ${formattedAccessCode}`);

      // Find internship with matching access code and intern ID
      const internship = await Internship.findOne({
        accessCode: formattedAccessCode,
        interns: intern._id
      })
      .populate('supervisor', 'name email');

      if (!internship) {
        
        const accessCodeExists = await Internship.exists({ accessCode: formattedAccessCode });
        const internInAnyInternship = await Internship.exists({ interns: intern._id });
        
        let errorDetail = '';
        if (!accessCodeExists) {
          errorDetail = 'Code d\'accès inexistant';
        } else if (!internInAnyInternship) {
          errorDetail = 'Stagiaire non associé à un stage';
        } else {
          errorDetail = 'Stagiaire non associé à ce stage spécifique';
        }

        return res.status(404).json({ 
          error: 'Code d\'accès invalide ou vous n\'êtes pas associé à ce stage',
          detail: errorDetail,
          code: 'INVALID_ACCESS_CODE'
        });
      }

      // Update the intern's internship reference if not already set
      if (!intern.internship || !intern.internship.equals(internship._id)) {
        intern.internship = internship._id;
        await intern.save();
      }

      res.json({ 
        success: true,
        internship: {
          _id: internship._id,
          subject: internship.subject,
          domain: internship.domain,
          supervisor: internship.supervisor
        }
      });
      
    } catch (error) {
      console.error('Access verification error:', error);
      res.status(500).json({ 
        error: 'Erreur du serveur lors de la vérification',
        details: process.env.NODE_ENV !== 'production' ? error.message : undefined
      });
    }
  }
);

router.get('/check-access',
  authenticate,
  authorize(['intern']),
  async (req, res) => {
    try {
      // 1. Find the intern document linked to the user
      const intern = await Intern.findOne({ user: req.user.id }); 
      
      if (!intern) {
        return res.status(403).json({ 
          error: 'Profil stagiaire introuvable',
          code: 'INTERN_PROFILE_MISSING'
        });
      }

      // 2. Find internship using the intern's ID
      const internship = await Internship.findOne({
        interns: intern._id // Use intern's database ID
      })
      .populate('supervisor', 'name email')
      .populate({
        path: 'interns',
        select: 'name email',
        populate: {
          path: 'user',
          select: 'email'
        }
      });

      if (!internship) {
        return res.status(403).json({ 
          error: 'Aucun stage trouvé pour cet utilisateur',
          code: 'NO_INTERNSHIP_FOUND'
        });
      }

      res.json({ 
        success: true,
        internship: {
          _id: internship._id,
          subject: internship.subject,
          domain: internship.domain,
          duration: internship.duration,
          progress: internship.progress,
          supervisor: internship.supervisor,
          interns: internship.interns,
          checklist: internship.checklist
        }
      });

    } catch (error) {
      console.error('Check access error:', error);
      res.status(500).json({ 
        error: 'Erreur du serveur lors de la vérification d\'accès',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
);

// Backend route to fetch internship details
router.get('/:id', 
  authenticate,
  authorize(['supervisor', 'admin']), // Only supervisors and admins can access
  async (req, res) => {
    try {
      const internship = await Internship.findById(req.params.id)
        .select('uploadedDocuments'); // Only fetch uploadedDocuments
      if (!internship) {
        return res.status(404).json({ error: 'Internship not found' });
      }
      res.json(internship);
    } catch (error) {
      console.error('Error fetching internship:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.delete('/:id', 
  authenticate,
  authorize(['supervisor', 'admin']),
  async (req, res) => {
    try {
      const internship = await Internship.findByIdAndDelete(req.params.id);
      
      if (!internship) {
        return res.status(404).json({ error: 'Internship not found' });
      }

      // Clean up related interns
      await Intern.updateMany(
        { _id: { $in: internship.interns } },
        { $unset: { internship: "" } }
      );

      res.json({ message: 'Internship deleted successfully' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// Rate a document
router.post('/documents/:fileId/rate', 
  authenticate,
  authorize(['admin', 'supervisor']),
  async (req, res) => {
    try {
      const { rating, comment } = req.body;
      const { fileId } = req.params;
      const userId = req.user._id;
      const userRole = req.user.role;

      // Validate rating
      if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Rating must be between 1 and 5' });
      }

      // Validate fileId format
      if (!mongoose.Types.ObjectId.isValid(fileId)) {
        return res.status(400).json({ error: 'Invalid document ID format' });
      }

      // Find internship containing this document with populated interns
      const internship = await Internship.findOne({
        'uploadedDocuments._id': fileId
      }).populate({
        path: 'interns',
        populate: {
          path: 'user',
          select: '_id name'
        }
      });

      if (!internship) {
        return res.status(404).json({ error: 'Document not found in any internship' });
      }

      // Find the specific document
      const document = internship.uploadedDocuments.id(fileId);
      if (!document) {
        return res.status(404).json({ error: 'Document not found in this internship' });
      }

      // Update the document rating
      document.ratings = [{
        value: rating,
        comment: comment || '',
        ratedBy: userId,
        ratedAt: new Date()
      }];

      // Save the internship with updated rating
      await internship.save();

      // Create notifications for interns
      const io = req.app.get('socketio');
      let notificationsSent = 0;
      
      // Filter valid interns with proper user references
      const validInterns = internship.interns.filter(intern => 
        intern.user && mongoose.Types.ObjectId.isValid(intern.user._id)
      );
      
      if (validInterns.length > 0) {
        try {
          // Prepare notifications
          const notifications = validInterns.map(intern => ({
            recipient: new mongoose.Types.ObjectId(intern.user._id),
            recipientRole: 'intern',
            sender: new mongoose.Types.ObjectId(userId),
            senderType: userRole,
            internship: new mongoose.Types.ObjectId(internship._id),
            type: 'document_review',
            files: [{
              name: document.name,
              url: document.url,
              _id: document._id
            }],
            rating: rating,
            comment: comment,
            read: false,
            createdAt: new Date()
          }));

          // Create notifications in database
          const createdNotifications = await Notification.insertMany(notifications);
          notificationsSent = createdNotifications.length;
          console.log('Successfully created notifications:', createdNotifications);

          // Send real-time notifications if Socket.IO is available
          if (io) {
            const senderTitle = userRole === 'admin' ? 'admin' : 'encadrant';
            createdNotifications.forEach(notification => {
              io.to(notification.recipient.toString()).emit('document-reviewed', {
                _id: notification._id,
                title: 'Document évalué',
                message: `L'${senderTitle} a évalué votre document "${document.name}"`,
                actionUrl: `/internships/${internship._id}/documents#${document._id}`,
                createdAt: new Date(),
                read: false,
                files: notification.files,
                rating: rating,
                comment: comment
              });
            });
          }
        } catch (notificationError) {
          console.error('Notification creation failed:', notificationError);
          // Continue with the response even if notifications failed
        }
      } else {
        console.warn('No valid interns with user references found for notifications');
      }

      res.json({
        success: true,
        rating: document.ratings[0],
        notificationsSent: notificationsSent,
        ...(validInterns.length === 0 && { warning: 'No interns to notify' })
      });

    } catch (error) {
      console.error('Error rating document:', {
        message: error.message,
        stack: error.stack,
        userId: req.user?.id,
        body: req.body,
        params: req.params
      });
      
      res.status(500).json({ 
        error: 'Failed to rate document',
        ...(process.env.NODE_ENV === 'development' && {
          details: error.message
        })
      });
    }
  }
);

export default router;