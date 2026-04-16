const { validationResult } = require("express-validator");
const mongoose = require("mongoose");

const Todo = require("../models/Todo");
const { buildDueDateTime } = require("../services/overdueNotificationService");

function buildDateRange(dateString) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const start = new Date(date);
  start.setHours(0, 0, 0, 0);

  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  return { start, end };
}

function sendValidationError(res, errors) {
  return res.status(400).json({
    success: false,
    message: "Validation failed",
    errors: errors.array(),
  });
}

function normalizeTodoPayload(payload, existingTodo = null) {
  const normalizedPayload = { ...payload };
  const currentTodo = existingTodo ? existingTodo.toObject() : {};

  const nextDate =
    normalizedPayload.date !== undefined ? normalizedPayload.date : currentTodo.date;
  const nextTime =
    normalizedPayload.time !== undefined ? normalizedPayload.time : currentTodo.time;
  const nextCompletionState =
    normalizedPayload.isCompleted !== undefined
      ? normalizedPayload.isCompleted
      : currentTodo.isCompleted;
  const nextToken =
    normalizedPayload.notificationToken !== undefined
      ? normalizedPayload.notificationToken
      : currentTodo.notificationToken;

  const dateChanged =
    normalizedPayload.date !== undefined &&
    String(currentTodo.date || "") !== String(normalizedPayload.date || "");
  const timeChanged =
    normalizedPayload.time !== undefined &&
    String(currentTodo.time || "") !== String(normalizedPayload.time || "");
  const tokenChanged =
    normalizedPayload.notificationToken !== undefined &&
    String(currentTodo.notificationToken || "") !==
      String(normalizedPayload.notificationToken || "");
  const reopened =
    existingTodo &&
    currentTodo.isCompleted === true &&
    normalizedPayload.isCompleted === false;

  if (nextCompletionState) {
    normalizedPayload.overdueNotificationSent = true;
    normalizedPayload.overdueNotifiedAt = null;
    return normalizedPayload;
  }

  if (!nextDate || !nextToken) {
    normalizedPayload.overdueNotificationSent = false;
    normalizedPayload.overdueNotifiedAt = null;
    return normalizedPayload;
  }

  if (!existingTodo || dateChanged || timeChanged || tokenChanged || reopened) {
    normalizedPayload.overdueNotificationSent = false;
    normalizedPayload.overdueNotifiedAt = null;
  }

  const dueAt = buildDueDateTime({
    date: nextDate,
    time: nextTime,
  });

  if (!dueAt) {
    normalizedPayload.overdueNotificationSent = false;
    normalizedPayload.overdueNotifiedAt = null;
  }

  return normalizedPayload;
}

exports.getTodos = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return sendValidationError(res, errors);
    }

    const { date, completed, priority } = req.query;
    const filter = {};

    if (date) {
      const range = buildDateRange(date);

      if (!range) {
        return res.status(400).json({
          success: false,
          message: "Invalid date. Use YYYY-MM-DD.",
        });
      }

      filter.date = {
        $gte: range.start,
        $lte: range.end,
      };
    }

    if (completed === "true" || completed === "false") {
      filter.isCompleted = completed === "true";
    }

    if (priority) {
      filter.priority = priority;
    }

    const todos = await Todo.find(filter).sort({
      date: 1,
      time: 1,
      isCompleted: 1,
      createdAt: -1,
    });

    res.json({
      success: true,
      count: todos.length,
      data: todos,
    });
  } catch (error) {
    next(error);
  }
};

exports.getTodoById = async (req, res, next) => {
  try {
    const todo = await Todo.findById(req.params.id);

    if (!todo) {
      return res.status(404).json({
        success: false,
        message: "Todo not found",
      });
    }

    res.json({
      success: true,
      data: todo,
    });
  } catch (error) {
    next(error);
  }
};

exports.createTodo = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return sendValidationError(res, errors);
    }

    const todo = await Todo.create(normalizeTodoPayload(req.body));

    res.status(201).json({
      success: true,
      message: "Todo created successfully",
      data: todo,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateTodo = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return sendValidationError(res, errors);
    }

    const existingTodo = await Todo.findById(req.params.id);

    if (!existingTodo) {
      return res.status(404).json({
        success: false,
        message: "Todo not found",
      });
    }

    const todo = await Todo.findByIdAndUpdate(
      req.params.id,
      normalizeTodoPayload(req.body, existingTodo),
      {
        new: true,
        runValidators: true,
      }
    );

    res.json({
      success: true,
      message: "Todo updated successfully",
      data: todo,
    });
  } catch (error) {
    next(error);
  }
};

exports.toggleTodoStatus = async (req, res, next) => {
  try {
    const todo = await Todo.findById(req.params.id);

    if (!todo) {
      return res.status(404).json({
        success: false,
        message: "Todo not found",
      });
    }

    todo.isCompleted = !todo.isCompleted;

    if (todo.isCompleted) {
      todo.overdueNotificationSent = true;
      todo.overdueNotifiedAt = null;
    } else {
      todo.overdueNotificationSent = false;
      todo.overdueNotifiedAt = null;
    }

    await todo.save();

    res.json({
      success: true,
      message: "Todo status updated successfully",
      data: todo,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteTodo = async (req, res, next) => {
  try {
    const todo = await Todo.findByIdAndDelete(req.params.id);

    if (!todo) {
      return res.status(404).json({
        success: false,
        message: "Todo not found",
      });
    }

    res.json({
      success: true,
      message: "Todo deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.validateObjectId = (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid todo id",
    });
  }

  next();
};
