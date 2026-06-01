import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import Internship from '../models/Internship.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import Intern from '../models/Intern.js';
import User from '../models/User.js';

const router = express.Router();

// GET internships for current supervisor/admin 
router.get('/internships', 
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
          select: 'name email',
          options: { lean: true }
        })
        .populate('supervisor', 'name email');

      const formattedInternships = internships.map(internship => ({
        _id: internship._id,
        type: internship.type,
        stageType: internship.stageType,
        subject: internship.subject,
        domain: internship.domain,
        duration: internship.duration,
        interns: internship.interns,
        progress: internship.progress || 0,
        createdAt: internship.createdAt
      }));

      res.json(formattedInternships);
    } catch (error) {
      console.error('Error fetching internships:', error);
      res.status(500).json({ 
        error: 'Server error',
        details: process.env.NODE_ENV !== 'production' ? error.message : null
      });
    }
  }
);

// GET messages for a specific internship 
router.get('/messages', authenticate, async (req, res) => {
  try {
    const { internship: internshipId } = req.query;
    
    if (!internshipId) {
      return res.status(400).json({ error: 'Internship ID is required' });
    }

    const internship = await Internship.findOne({
      _id: internshipId,
      $or: [
        { supervisor: req.user.id },
        { interns: req.user.id },
        ...(req.user.role === 'admin' ? [{}] : [])
      ]
    }).select('_id supervisor interns').lean();

    if (!internship) {
      return res.status(403).json({ error: 'Access denied' });
    }

    let intern = null;
    if (req.user.role === 'intern') {
      intern = await Intern.findOne({ user: req.user.id });
    }

    const messageQuery = {
      internship: internshipId,
      $or: [
        { sender: req.user.id },
        ...(intern ? [{ recipient: intern._id }] : [{ recipient: req.user.id }]),
        { 
          recipient: null,
          sender: { $in: [req.user.id, internship.supervisor, ...internship.interns] }
        }
      ]
    };

    if (req.user.role === 'admin' || req.user.role === 'supervisor') {
      messageQuery.$or[2].sender.$nin = req.user.role === 'admin' 
        ? await User.find({ role: 'admin' }).distinct('_id')
        : await User.find({ role: 'supervisor' }).distinct('_id');
    }

    const messages = await Message.find(messageQuery)
      .populate('sender', 'name role')
      .sort({ createdAt: 1 })
      .lean();

    res.json(messages.map(msg => ({
      ...msg,
      isFromCurrentUser: msg.sender._id.toString() === req.user.id,
      isFromIntern: msg.sender.role === 'intern'
    })));
    
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET messages specifically for interns 
router.get('/messages/intern', authenticate, authorize(['intern']), async (req, res) => {
  try {
    const { internship: internshipId } = req.query;
    
    if (!internshipId) {
      return res.status(400).json({ error: 'Internship ID is required' });
    }

    const intern = await Intern.findOne({ user: req.user.id });
    if (!intern) {
      return res.status(403).json({ error: 'No intern profile found' });
    }

    const messages = await Message.find({
      internship: internshipId,
      $or: [
        { sender: req.user.id },
        { recipient: req.user.id },
        { recipient: intern._id },
        { 
          recipient: null,
          internship: internshipId
        }
      ]
    })
    .populate('sender', 'name role')
    .sort({ createdAt: 1 })
    .lean();

    res.json(messages);
    
  } catch (error) {
    console.error('Error fetching intern messages:', error);
    res.status(500).json({ 
      error: 'Server error',
      details: process.env.NODE_ENV !== 'production' ? error.message : undefined
    });
  }
});

// POST a new message 
router.post('/messages',
  authenticate,
  authorize(['supervisor', 'admin', 'intern']),
  async (req, res) => {
    try {
      const { text, internship: internshipId, recipient } = req.body;
      
      if (!text?.trim()) {
        return res.status(400).json({ error: 'Message text is required' });
      }
      if (!internshipId) {
        return res.status(400).json({ error: 'Internship ID is required' });
      }

      const internship = await Internship.findOne({
        _id: internshipId,
        $or: [
          { supervisor: req.user.id },
          { interns: req.user.id },
          ...(req.user.role === 'admin' ? [{}] : [])
        ]
      });

      if (!internship) {
        return res.status(403).json({ error: 'Access to internship denied' });
      }

      let finalRecipient = recipient;
      if (req.user.role === 'intern' && recipient) {
        if (!internship.interns.includes(recipient) && 
            recipient !== internship.supervisor.toString()) {
          return res.status(400).json({ error: 'Invalid recipient' });
        }
      } else if (recipient) {
        const isToIntern = internship.interns.includes(recipient);
        if (!isToIntern && recipient !== internship.supervisor.toString()) {
          return res.status(400).json({ error: 'Invalid recipient' });
        }
      }

      const newMessage = new Message({
        sender: req.user.id,
        text: text.trim(),
        internship: internshipId,
        recipient: finalRecipient || null
      });

      const savedMessage = await newMessage.save();
      await savedMessage.populate('sender', 'name role');

      // Create notification for recipient
      if (finalRecipient) {
        // Check if recipient is an intern (their ID is in internship.interns array)
        const isRecipientIntern = internship.interns.some(intern => 
          intern._id.toString() === finalRecipient.toString()
        );

        if (isRecipientIntern) {
          // Find the user ID associated with this intern
          const internUser = await Intern.findById(finalRecipient).select('user');
          if (internUser) {
            const notification = new Notification({
              recipient: internUser.user,// Use the user ID, not intern ID
              recipientRole: 'intern', 
              sender: req.user.id,
              senderType: req.user.role === 'admin' ? 'admin' : 
                          req.user.role === 'supervisor' ? 'supervisor' : 'intern',
              internship: internshipId,
              type: 'message',
              read: false
            });
            await notification.save();
          }
        } else {
          // For non-intern recipients (like other supervisors)
          const recipientUser = await User.findById(finalRecipient).select('role');
          const notification = new Notification({
            recipient: finalRecipient,
            recipientRole: recipientUser?.role || 'supervisor',
            sender: req.user.id,
            internship: internshipId,
            type: 'message',
            read: false
          });
          await notification.save();
        }
      }


      // Emit Socket.IO event
      const io = req.app.get('socketio');
      const messagePayload = {
        _id: savedMessage._id,
        text: savedMessage.text,
        sender: {
          _id: savedMessage.sender._id,
          name: savedMessage.sender.name,
          role: savedMessage.sender.role
        },
        internship: savedMessage.internship.toString(),
        recipient: savedMessage.recipient?.toString() || null,
        createdAt: savedMessage.createdAt
      };

      // Emit to internship room and recipient (if specified)
      io.to(internshipId).emit('new-message', messagePayload);
      if (finalRecipient) {
        // Check if recipient is an intern
        const isRecipientIntern = internship.interns.some(intern => 
          intern._id.toString() === finalRecipient.toString()
        );
        
        if (isRecipientIntern) {
          // Find the user ID associated with this intern
          const internUser = await Intern.findById(finalRecipient).select('user');
          if (internUser) {
            io.to(internUser.user.toString()).emit('new-message', messagePayload);
          }
        } else {
          io.to(finalRecipient.toString()).emit('new-message', messagePayload);
        }
      }

      // Format response
      res.status(201).json({
        ...messagePayload,
        isCurrentUser: true
      });

    } catch (error) {
      console.error('Error creating message:', error);
      res.status(500).json({ 
        error: 'Failed to send message',
        details: process.env.NODE_ENV !== 'production' ? error.message : null
      });
    }
  }
);

// POST a new message for interns 
router.post('/messages/intern',
  authenticate,
  authorize(['intern']),
  async (req, res) => {
    try {
      const { text, internship: internshipId, recipientType } = req.body;
      
      if (!text?.trim()) {
        return res.status(400).json({ error: 'Message text is required' });
      }
      if (!internshipId) {
        return res.status(400).json({ error: 'Internship ID is required' });
      }
      if (!['supervisor', 'admin'].includes(recipientType)) {
        return res.status(400).json({ error: 'Invalid recipient type' });
      }

      const intern = await Intern.findOne({ user: req.user.id });
      if (!intern) {
        return res.status(403).json({ error: 'No intern profile found' });
      }

      const internship = await Internship.findOne({
        _id: internshipId,
        interns: intern._id
      }).populate('supervisor', '_id');

      if (!internship) {
        return res.status(403).json({ error: 'Not part of this internship' });
      }

      let recipientId = null;
      if (recipientType === 'supervisor') {
        recipientId = internship.supervisor._id;
      } else if (recipientType === 'admin') {
        const admin = await User.findOne({ role: 'admin' });
        if (!admin) {
          return res.status(404).json({ error: 'No admin found' });
        }
        recipientId = admin._id;
      }

      const newMessage = new Message({
        sender: req.user.id,
        text: text.trim(),
        internship: internshipId,
        recipient: recipientId,
        recipientType
      });

      const savedMessage = await newMessage.save();
      await savedMessage.populate('sender', 'name role');

      // Create notification for recipient
      if (recipientId) {
        const notification = new Notification({
          recipient: recipientId,
          recipientRole: recipientType,
          sender: req.user.id,
          senderType: 'intern',
          internship: internshipId,
          type: 'message',
          read: false
        });
        await notification.save();
      }

      // Emit Socket.IO event
      const io = req.app.get('socketio');
      const messagePayload = {
        _id: savedMessage._id,
        text: savedMessage.text,
        sender: {
          _id: savedMessage.sender._id,
          name: savedMessage.sender.name,
          role: savedMessage.sender.role
        },
        internship: savedMessage.internship.toString(),
        recipient: savedMessage.recipient?.toString() || null,
        recipientType: savedMessage.recipientType,
        createdAt: savedMessage.createdAt
      };

      // Emit to internship room and recipient
      io.to(internshipId).emit('new-message', messagePayload);
      if (recipientId) {
        io.to(recipientId.toString()).emit('new-message', messagePayload);
      }

      res.status(201).json(messagePayload);

    } catch (error) {
      console.error('Error creating intern message:', error);
      res.status(500).json({ 
        error: 'Failed to send message',
        details: process.env.NODE_ENV !== 'production' ? error.message : null
      });
    }
  }
);

// messages.js routes file
router.delete('/messages/:id', 
  authenticate,
  authorize(['supervisor', 'admin']),
  async (req, res) => {
    try {
      console.log('Deleting message:', req.params.id, 'by user:', req.user.id);
      const message = await Message.findOne({
        _id: req.params.id,
        sender: req.user.id
      });

      if (!message) {
        console.log('Message not found or unauthorized:', req.params.id);
        return res.status(404).json({ error: 'Message not found or unauthorized' });
      }

      await Message.deleteOne({ _id: req.params.id });
      console.log('Message deleted:', req.params.id);

      // Emit deletion event via Socket.IO
      const io = req.app.get('socketio');
      io.to(message.internship.toString()).emit('message-deleted', {
        _id: message._id.toString(),
        internship: message.internship.toString()
      });

      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting message:', error);
      res.status(500).json({ 
        error: 'Failed to delete message',
        details: process.env.NODE_ENV !== 'production' ? error.message : null
      });
    }
  }
);

// DELETE a message (for interns)
router.delete('/messages/intern/:id', 
  authenticate,
  authorize(['intern']),
  async (req, res) => {
    try {
      console.log('Intern deleting message:', req.params.id, 'by user:', req.user.id);
      const intern = await Intern.findOne({ user: req.user.id });
      if (!intern) {
        console.log('No intern profile found for user:', req.user.id);
        return res.status(403).json({ error: 'No intern profile found' });
      }

      const message = await Message.findOne({
        _id: req.params.id,
        sender: req.user.id
      });

      if (!message) {
        console.log('Message not found or unauthorized:', req.params.id);
        return res.status(404).json({ error: 'Message not found or unauthorized' });
      }

      await Message.deleteOne({ _id: req.params.id });
      console.log('Message deleted:', req.params.id);

      // Emit deletion event via Socket.IO
      const io = req.app.get('socketio');
      io.to(message.internship.toString()).emit('message-deleted', {
        _id: message._id.toString(),
        internship: message.internship.toString()
      });

      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting intern message:', error);
      res.status(500).json({ 
        error: 'Failed to delete message',
        details: process.env.NODE_ENV !== 'production' ? error.message : null
      });
    }
  }
);

export default router;