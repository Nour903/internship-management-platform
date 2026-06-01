import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { authenticate, authorize } from '../middleware/auth.js';
import UsefulResource from '../models/UsefulResource.js';

const router = express.Router();

// Configure file storage
const storage = multer.diskStorage({
  destination: 'uploads/resources/',
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// File filter for documents
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Only document files are allowed (PDF, Word, Excel, PowerPoint)'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Create or update resources for a domain
router.post('/:domain',
  authenticate,
  authorize(['supervisor']),
  upload.array('documents', 5),
  async (req, res) => {
    try {
      const { domain } = req.params;
      const { links } = req.body;

      // Parse links if provided, default to empty array
      let linksArray = [];
      if (links) {
        try {
          linksArray = typeof links === 'string' ? JSON.parse(links) : links;
          if (!Array.isArray(linksArray)) {
            throw new Error('Links must be an array');
          }
        } catch (e) {
          return res.status(400).json({ error: 'Invalid links format' });
        }
      }

      // Validate links format
      for (const link of linksArray) {
        if (!link.title || !link.url) {
          return res.status(400).json({ error: 'Each link must have a title and URL' });
        }
      }

      // Prepare documents data
      const newDocuments = req.files?.map(file => ({
        name: file.originalname,
        size: `${(file.size / 1024).toFixed(1)} KB`,
        filePath: file.path,
        mimeType: file.mimetype,
        uploadedAt: new Date()
      })) || [];

      // First get the existing resource to preserve current documents
      const existingResource = await UsefulResource.findOne({
        domain,
        supervisorId: req.user.id
      });

      // Combine existing documents with new ones
      const allDocuments = [
        ...(existingResource?.documents?.filter(doc =>
          !req.body.deletedDocuments?.includes(doc._id.toString())
        ) || []),
        ...newDocuments
      ];

      // Update or create the resource
      const resource = await UsefulResource.findOneAndUpdate(
        { domain, supervisorId: req.user.id },
        {
          $set: {
            links: linksArray,
            documents: allDocuments
          }
        },
        { new: true, upsert: true }
      );

      // Return formatted response
      res.status(201).json({
        domain: resource.domain,
        supervisorId: resource.supervisorId,
        links: resource.links.map(link => ({
          _id: link._id,
          title: link.title,
          url: link.url,
          createdAt: link.createdAt
        })),
        documents: resource.documents.map(doc => ({
          _id: doc._id,
          name: doc.name,
          size: doc.size,
          filePath: doc.filePath.replace(/\\/g, '/'),
          mimeType: doc.mimetype,
          uploadedAt: doc.uploadedAt
        }))
      });
    } catch (error) {
      // Clean up uploaded files if error occurs
      if (req.files?.length) {
        await Promise.all(req.files.map(file =>
          fs.unlink(file.path).catch(console.error)
        ));
      }
      // Check for duplicate key error
      if (error.code === 11000) {
        return res.status(400).json({
          error: `A resource for domain "${req.params.domain}" already exists for another supervisor.`
        });
      }
      console.error('Error in POST /:domain:', error);
      res.status(400).json({ error: error.message });
    }
  }
);

// Get resources for a domain (supervisor)
router.get('/:domain', authenticate, async (req, res) => {
  try {
    const resource = await UsefulResource.findOne({
      domain: req.params.domain,
      supervisorId: req.user.id
    });

    res.json(resource || {
      domain: req.params.domain,
      supervisorId: req.user.id,
      links: [],
      documents: []
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get resources for a domain and supervisor (intern/admin)
router.get('/by-domain-and-supervisor/:domain',
  authenticate,
  async (req, res) => {
    try {
      const { domain } = req.params;
      const { supervisorId } = req.query;

      if (!supervisorId) {
        return res.status(400).json({ error: 'supervisorId is required' });
      }

      const resource = await UsefulResource.findOne({
        domain: decodeURIComponent(domain),
        supervisorId
      });

      res.json(resource || {
        domain: decodeURIComponent(domain),
        supervisorId,
        links: [],
        documents: []
      });
    } catch (error) {
      console.error('Domain resources error:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Delete a document
router.delete('/:domain/documents/:docId',
  authenticate,
  authorize(['supervisor']),
  async (req, res) => {
    try {
      const resource = await UsefulResource.findOne({
        domain: req.params.domain,
        supervisorId: req.user.id
      });

      if (!resource) return res.status(404).json({ error: 'Resource not found' });

      const doc = resource.documents.id(req.params.docId);
      if (!doc) return res.status(404).json({ error: 'Document not found' });

      // Delete the file from storage first
      await fs.unlink(doc.filePath).catch(err => {
        console.error('Failed to delete file:', err);
      });

      // Remove the document reference without validation
      resource.documents.pull(req.params.docId);
      await resource.save({ validateBeforeSave: false });

      res.json({
        success: true,
        message: 'Document deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting document:', error);
      res.status(500).json({
        error: 'Failed to delete document',
        details: process.env.NODE_ENV !== 'production' ? error.message : undefined
      });
    }
  }
);

// Delete a link
router.delete('/:domain/links/:linkId',
  authenticate,
  authorize(['supervisor']),
  async (req, res) => {
    try {
      const resource = await UsefulResource.findOne({
        domain: req.params.domain,
        supervisorId: req.user.id
      });

      if (!resource) {
        return res.status(404).json({ error: 'Resource not found' });
      }

      const linkToDelete = resource.links.id(req.params.linkId);
      if (!linkToDelete) {
        return res.status(404).json({ error: 'Link not found' });
      }

      resource.links.pull(req.params.linkId);

      await resource.save({ validateBeforeSave: false });

      const updatedResource = await UsefulResource.findOne({
        domain: req.params.domain,
        supervisorId: req.user.id
      });

      res.json({
        domain: updatedResource.domain,
        supervisorId: updatedResource.supervisorId,
        links: updatedResource.links.map(link => ({
          _id: link._id,
          title: link.title,
          url: link.url,
          createdAt: link.createdAt
        })),
        documents: updatedResource.documents.map(doc => ({
          _id: doc._id,
          name: doc.name,
          size: doc.size,
          filePath: doc.filePath.replace(/\\/g, '/'),
          mimeType: doc.mimetype,
          uploadedAt: doc.uploadedAt
        }))
      });
    } catch (error) {
      console.error('Error deleting link:', error);
      res.status(500).json({
        error: 'Failed to delete link',
        details: process.env.NODE_ENV !== 'production' ? error.message : undefined
      });
    }
  }
);

export default router;