import mongoose from 'mongoose';

const arrayMinLength = (min) => (val) => val.length >= min;

const internshipSchema = new mongoose.Schema({
  supervisor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  duration: {
    start: Date,
    end: Date
  },
  createdAt:{
    type: Date,
    default: Date.now
  },
  type: {
    type: String,
    enum: ['individual', 'binome'],
    required: true
  },
  stageType: {
    type: String,
    enum: ['PFE', 'PFA', 'Stage d\'observation', 'Travail sur le terrain', 'Stage de Perfectionnement'],
    required: true,
    default: 'PFE'
  },
  accessCode: {
    type: String,
    index: {
      unique: true,
      sparse: true
    },
    default: undefined // Explicitly prevent null values
  },
  subject: String,
  domain: String,
  checklist: [String],
  interns: {
    type: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Intern',
      required: true
    }],
    validate: [arrayMinLength(1), 'At least one intern is required']
  },
  progress: {
    type: Number,
    default: 0
  },
  completedTasks: [Number], 
  uploadedDocuments: [{
    name: String,
    date: Date,
    size: String,
    url: String,
    ratings: [{
      value: {
        type: Number,
        min: 1,
        max: 5,
        required: true
      },
      comment: String,
      ratedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      ratedAt: {
        type: Date,
        default: Date.now
      }
    }]
  }],
  order: {
    type: Number,
    unique: true
  }
});

// Simple pre-save hook to auto-increment order
internshipSchema.pre('save', async function(next) {
  if (this.isNew && !this.order) {
    try {
      const lastInternship = await mongoose.model('Internship')
        .findOne()
        .sort('-order')
        .select('order')
        .lean();
      
      this.order = (lastInternship?.order || 0) + 1;
      next();
    } catch (err) {
      next(err);
    }
  } else {
    next();
  }
});

export default mongoose.model('Internship', internshipSchema);