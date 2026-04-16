# Todo Backend

Available endpoints:
- `GET /api/health`
- `GET /api/todos`
- `GET /api/todos?date=2026-04-15`
- `GET /api/todos/:id`
- `POST /api/todos`
- `PUT /api/todos/:id`
- `PATCH /api/todos/:id/toggle`
- `DELETE /api/todos/:id`

Todo notification notes:
- Send `date`, `time`, and `notificationToken` when creating or updating a todo.
- If the todo is still incomplete after the due date/time, the backend sends one Firebase Cloud Messaging push notification.
- Add these environment variables before starting the server:
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`
- `OVERDUE_CHECK_INTERVAL_MS` (optional, defaults to `60000`)
