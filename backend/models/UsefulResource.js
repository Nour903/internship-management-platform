import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema({
  domain: {
    type: String,
    required: true
  },
  supervisorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  links: [{
    title: {
      type: String,
      required: true
    },
    url: {
      type: String,
      validate: {
        validator: function(v) {
          return /^(https?:\/\/)?([\w\d\-_]+\.)+[\w]{2,}(\/.*)?$/.test(v);
        },
        message: props => `${props.value} is not a valid URL!`
      }
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  documents: [{
    name: {
      type: String,
      required: true
    },
    size: String,
    filePath: {
      type: String,
      required: true
    },
    mimeType: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});


resourceSchema.index({ domain: 1, supervisorId: 1 }, { unique: true });

export default mongoose.model('UsefulResource', resourceSchema);