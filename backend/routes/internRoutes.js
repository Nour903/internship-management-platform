import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import Intern from '../models/Intern.js';

const router = express.Router();

// Get intern's own profile with internship details
router.get('/me', 
  authenticate,
  authorize(['intern']),
  async (req, res) => {
    try {
      // Debugging: Log the authenticated user's details
      console.log('Authenticated User:', req.user);

      // Ensure the user ID is correctly extracted from the token
      const userId = req.user.id; // Use id from the token
      console.log('Querying Intern for User ID:', userId);

      // Query the Intern collection using the correct user ID
      const internProfile = await Intern.findOne({ user: userId })
        .populate('user', '_id name email')

        .populate({
          path: 'internship',
          select: 'subject domain checklist duration supervisor progress completedTasks uploadedDocuments',
          populate:[
          {
            path: 'supervisor',
            select: '_id name email'
          },
          {
            path: 'interns',
            select: '_id name email'
          }
        ]
        })
        .lean();

      // Debugging: Log the query result
      console.log('Query Result:', internProfile);

      // Handle case where no internship is found
      if (!internProfile?.internship) {
        return res.status(404).json({ 
          error: 'Aucun stage trouvé',
          hasInternship: false,
          internship: null
        });
      }

      // Format the data for the frontend
      const formattedData = {
        hasInternship: true,
        userId: userId, 
        user: internProfile.user,
        internship: {
          _id: internProfile.internship._id,
          subject: internProfile.internship.subject || 'Non spécifié',
          domain: internProfile.internship.domain || 'Non spécifié',
          duration: {
            start: internProfile.internship.duration?.start?.toISOString() || null,
            end: internProfile.internship.duration?.end?.toISOString() || null
          },
          checklist: Array.isArray(internProfile.internship.checklist) ? internProfile.internship.checklist : [],
          supervisor: internProfile.internship.supervisor || { name: 'Non spécifié', email: null },
          progress: internProfile.internship.progress || 0, // Include progress in the response
          completedTasks: internProfile.internship.completedTasks || [],
          uploadedDocuments: internProfile.internship.uploadedDocuments || [],
          interns: internProfile.internship.interns?.map(intern => ({
            _id: intern._id,
            name: intern.name,
            email: intern.email
          })) || [],
          type: internProfile.internship.type || 'individual'
        }
      };

      // Debugging: Log the formatted data
      console.log('Formatted Data:', formattedData);

      // Send the response
      res.json(formattedData);

    } catch (error) {
      console.error('Error:', error);
      res.status(500).json({ 
        error: 'Erreur du serveur',
        details: process.env.NODE_ENV !== 'production' ? error.message : null
      });
    }
  }
);


export default router;