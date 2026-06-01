import express from 'express';
import { authenticate } from '../middleware/auth.js';
import Notification from '../models/Notification.js';

const router = express.Router();

// Get all notifications
router.get('/', authenticate, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user.id })
      .sort({ createdAt: -1 })
      .populate('sender', 'name email role')
      .populate('internship', 'subject');

    const transformed = notifications.map(n => ({
      _id: n._id,
      title: getNotificationTitle(n.type),
      message: getNotificationMessage(n),
      actionUrl: getActionUrl(n),
      type: n.type,
      senderType: n.senderType,
      sender: n.sender,
      createdAt: n.createdAt,
      read: n.read,
      files: n.files || []
    }));

    res.json({
      notifications: transformed,
      hasUnread: transformed.some(n => !n.read)
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Helper functions
function getNotificationTitle(type) {
  const titles = {
    document_upload: 'Nouveau travail rendu',
    document_review: 'Document évalué',
    task_completion: 'Tâche complétée',
    message: 'Nouveau message'
  };
  return titles[type] || 'Nouvelle notification';
}

function getNotificationMessage(notification) {
  if (notification.type === 'document_upload') {
    const fileCount = notification.files?.length || 0;
    const senderName = notification.sender?.name || 'Un utilisateur';
    return `${senderName} a soumis ${fileCount} fichier(s)`;
  }
  if (notification.type === 'document_review') {
    // Use sender.role if populated, otherwise fallback to senderType
    const role = notification.sender?.role || notification.senderType;
    const senderRole = role === 'admin' ? 'admin' : 'encadrant';
    return `Votre ${senderRole} a évalué votre document "${notification.files?.[0]?.name || 'document'}"`;
  }
  if (notification.type === 'message') {
    const senderName = notification.sender?.name || 'Quelqu\'un';
    return `${senderName}: ${notification.message || 'Nouveau message'}`;
  }
  return 'Nouvelle activité dans votre stage';
}

function getActionUrl(notification) {
  if (!notification.internship) return '/internships';
  
  // Document review notifications
  if (notification.type === 'document_review') {
    return {
      url: `/internships/${notification.internship._id}/documents`,
      hash: notification.files?.[0]?._id || ''
    };
  }
  
  // Message notifications
  if (notification.type === 'message') {
    if (['supervisor', 'admin'].includes(notification.recipientRole)) {
      return {
        url: '/chat',
        query: { internship: notification.internship._id }
      };
    }
    
    return {
      url: '/chat',
      query: { type: notification.senderType || 'supervisor' }
    };
  }
  
  // For all other types (including document_upload), return simple URL string
  return `/internships/${notification.internship._id}/documents`;
}

// Mark as read
router.put('/:id/read', authenticate, async (req, res) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { read: true },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Mark all as read
router.put('/mark-all-read', authenticate, async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user.id, read: false },
      { $set: { read: true } }
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;