const express = require("express");
const { body, query } = require("express-validator");

const todoController = require("../controller/todoController");

const router = express.Router();

const priorityValues = ["high", "medium", "low", "none"];
const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

const reminderTimeValidator = body("reminderTime")
  .optional({ nullable: true })
  .custom((value) => {
    if (value === null || value === undefined) {
      return true;
    }

    if (
      typeof value.hour !== "number" ||
      typeof value.minute !== "number" ||
      value.hour < 0 ||
      value.hour > 23 ||
      value.minute < 0 ||
      value.minute > 59
    ) {
      throw new Error("reminderTime must include valid hour and minute");
    }

    return true;
  });

const createTodoValidation = [
  body("title")
    .trim()
    .notEmpty()
    .withMessage("Title is required")
    .isLength({ max: 120 })
    .withMessage("Title must be at most 120 characters"),
  body("description")
    .optional({ nullable: true })
    .isString()
    .withMessage("Description must be a string")
    .isLength({ max: 500 })
    .withMessage("Description must be at most 500 characters"),
  body("isCompleted")
    .optional()
    .isBoolean()
    .withMessage("isCompleted must be boolean"),
  body("priority")
    .optional()
    .isIn(priorityValues)
    .withMessage("Priority must be high, medium, low, or none"),
  body("date")
    .notEmpty()
    .withMessage("Date is required")
    .isISO8601()
    .withMessage("Date must be a valid ISO date"),
  body("time")
    .optional({ nullable: true })
    .matches(timePattern)
    .withMessage("Time must be in HH:mm format"),
  body("notificationToken")
    .optional({ nullable: true })
    .isString()
    .withMessage("notificationToken must be a string")
    .isLength({ max: 500 })
    .withMessage("notificationToken must be at most 500 characters"),
  body("hasReminder")
    .optional()
    .isBoolean()
    .withMessage("hasReminder must be boolean"),
  reminderTimeValidator,
  body("reminderAlertShown")
    .optional()
    .isBoolean()
    .withMessage("reminderAlertShown must be boolean"),
  body("overdueNotificationSent")
    .optional()
    .isBoolean()
    .withMessage("overdueNotificationSent must be boolean"),
];

const updateTodoValidation = [
  body("title")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Title cannot be empty")
    .isLength({ max: 120 })
    .withMessage("Title must be at most 120 characters"),
  body("description")
    .optional({ nullable: true })
    .isString()
    .withMessage("Description must be a string")
    .isLength({ max: 500 })
    .withMessage("Description must be at most 500 characters"),
  body("isCompleted")
    .optional()
    .isBoolean()
    .withMessage("isCompleted must be boolean"),
  body("priority")
    .optional()
    .isIn(priorityValues)
    .withMessage("Priority must be high, medium, low, or none"),
  body("date")
    .optional()
    .isISO8601()
    .withMessage("Date must be a valid ISO date"),
  body("time")
    .optional({ nullable: true })
    .matches(timePattern)
    .withMessage("Time must be in HH:mm format"),
  body("notificationToken")
    .optional({ nullable: true })
    .isString()
    .withMessage("notificationToken must be a string")
    .isLength({ max: 500 })
    .withMessage("notificationToken must be at most 500 characters"),
  body("hasReminder")
    .optional()
    .isBoolean()
    .withMessage("hasReminder must be boolean"),
  reminderTimeValidator,
  body("reminderAlertShown")
    .optional()
    .isBoolean()
    .withMessage("reminderAlertShown must be boolean"),
  body("overdueNotificationSent")
    .optional()
    .isBoolean()
    .withMessage("overdueNotificationSent must be boolean"),
];

router.get(
  "/",
  query("priority")
    .optional()
    .isIn(priorityValues)
    .withMessage("Priority must be high, medium, low, or none"),
  todoController.getTodos
);
router.get("/:id", todoController.validateObjectId, todoController.getTodoById);
router.post("/", createTodoValidation, todoController.createTodo);
router.put(
  "/:id",
  todoController.validateObjectId,
  updateTodoValidation,
  todoController.updateTodo
);
router.patch(
  "/:id/toggle",
  todoController.validateObjectId,
  todoController.toggleTodoStatus
);
router.delete("/:id", todoController.validateObjectId, todoController.deleteTodo);

module.exports = router;
