const Todo = require("../models/Todo");
const {
  isFirebaseReady,
  sendOverdueNotification,
} = require("./firebaseService");

const CHECK_INTERVAL_MS = Number(process.env.OVERDUE_CHECK_INTERVAL_MS) || 60000;

let notificationInterval = null;

function buildDueDateTime(todo) {
  const dueDate = new Date(todo.date);

  if (Number.isNaN(dueDate.getTime())) {
    return null;
  }

  const [hours, minutes] = (todo.time || "23:59").split(":").map(Number);
  dueDate.setHours(hours, minutes, 0, 0);

  return dueDate;
}

async function sendNotificationsForOverdueTodos() {
  if (!isFirebaseReady()) {
    return;
  }

  const pendingTodos = await Todo.find({
    isCompleted: false,
    overdueNotificationSent: false,
    notificationToken: { $exists: true, $nin: [null, ""] },
  });

  const now = new Date();

  for (const todo of pendingTodos) {
    const dueAt = buildDueDateTime(todo);

    if (!dueAt || dueAt > now) {
      continue;
    }

    try {
      await sendOverdueNotification({
        token: todo.notificationToken,
        title: "Task overdue",
        body: `"${todo.title}" was not completed on time.`,
        todoId: todo._id,
      });

      todo.overdueNotificationSent = true;
      todo.overdueNotifiedAt = new Date();
      await todo.save();
    } catch (error) {
      console.error(
        `Failed to send overdue notification for todo ${todo._id}:`,
        error.message
      );
    }
  }
}

function startOverdueNotificationService() {
  if (!isFirebaseReady()) {
    return;
  }

  if (notificationInterval) {
    return;
  }

  sendNotificationsForOverdueTodos().catch((error) => {
    console.error("Initial overdue notification check failed:", error.message);
  });

  notificationInterval = setInterval(() => {
    sendNotificationsForOverdueTodos().catch((error) => {
      console.error("Overdue notification check failed:", error.message);
    });
  }, CHECK_INTERVAL_MS);

  console.log(
    `Overdue notification service started with ${CHECK_INTERVAL_MS}ms interval`
  );
}

module.exports = {
  buildDueDateTime,
  sendNotificationsForOverdueTodos,
  startOverdueNotificationService,
};
