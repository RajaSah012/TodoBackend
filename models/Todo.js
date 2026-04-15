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
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model("Todo", todoSchema);
