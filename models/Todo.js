const mongoose = require("mongoose");

const reminderTimeSchema = new mongoose.Schema(
  {
    hour: {
      type: Number,
      min: 0,
      max: 23,
    },
    minute: {
      type: Number,
      min: 0,
      max: 59,
    },
  },
  { _id: false }
);

const todoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: String,
      enum: ["high", "medium", "low", "none"],
      default: "none",
    },
    date: {
      type: Date,
      required: true,
    },
    time: {
      type: String,
      trim: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
      default: null,
    },
    notificationToken: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    hasReminder: {
      type: Boolean,
      default: false,
    },
    reminderTime: {
      type: reminderTimeSchema,
      default: null,
    },
    reminderAlertShown: {
      type: Boolean,
      default: false,
    },
    overdueNotificationSent: {
      type: Boolean,
      default: false,
    },
    overdueNotifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model("Todo", todoSchema);
