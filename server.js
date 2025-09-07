const express = require("express")
const http = require("http")
const socketIo = require("socket.io")
const mongoose = require("mongoose")
const cors = require("cors")
require("dotenv").config()

const authRoutes = require("./routes/auth")
const userRoutes = require("./routes/users")
const messageRoutes = require("./routes/messages")

const User = require("./models/User")
const Message = require("./models/Message")

const app = express()
const server = http.createServer(app)
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
})

// Middleware
app.use(cors())
app.use(express.json())

// Routes
app.use("/api/auth", authRoutes)
app.use("/api/users", userRoutes)
app.use("/api/messages", messageRoutes)

// Connect to MongoDB
mongoose
  .connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => console.error("❌ MongoDB connection error:", err))

// Socket.IO connection handling
io.on("connection", (socket) => {
  console.log("👤 User connected:", socket.id)

  // User joins with their ID
  socket.on("join", async (userId) => {
    try {
      socket.userId = userId
      socket.join(userId)

      // Update user online status
      await User.findByIdAndUpdate(userId, {
        isOnline: true,
        socketId: socket.id,
        lastSeen: new Date(),
      })

      // Notify others that user is online
      socket.broadcast.emit("user_online", { userId })

      console.log(`✅ User ${userId} joined and is online`)
    } catch (error) {
      console.error("Join error:", error)
    }
  })

  // Handle message sending
  socket.on("message:send", async (data) => {
    try {
      const { receiverId, senderId, content } = data

      // Create and save message
      const message = new Message({
        sender: senderId,
        receiver: receiverId,
        content: content.trim(),
      })

      await message.save()
      await message.populate("sender", "username")
      await message.populate("receiver", "username")

      const messageData = {
        id: message._id,
        content: message.content,
        sender: {
          id: message.sender._id,
          username: message.sender.username,
        },
        receiver: {
          id: message.receiver._id,
          username: message.receiver.username,
        },
        status: message.status,
        createdAt: message.createdAt,
      }

      // Send to sender (confirmation)
      socket.emit("message:sent", messageData)

      // Send to receiver
      socket.to(receiverId).emit("message:new", messageData)

      console.log(`📤 Message sent from ${senderId} to ${receiverId}`)
    } catch (error) {
      console.error("Message send error:", error)
      socket.emit("message:error", { error: "Failed to send message" })
    }
  })

  // Handle message delivered
  socket.on("message:delivered", async (data) => {
    try {
      const { messageId } = data
      const deliveredAt = new Date()

      await Message.findByIdAndUpdate(messageId, {
        status: "delivered",
        deliveredAt,
      })

      // Find the message to get sender info
      const message = await Message.findById(messageId)
      if (message) {
        socket.to(message.sender.toString()).emit("message:delivered", {
          messageId,
          deliveredAt,
        })
      }

      console.log(`📬 Message ${messageId} delivered`)
    } catch (error) {
      console.error("Message delivered error:", error)
    }
  })

  // Handle message read
  socket.on("message:read", async (data) => {
    try {
      const { messageId, senderId } = data
      const readAt = new Date()

      await Message.findByIdAndUpdate(messageId, {
        status: "read",
        readAt,
      })

      socket.to(senderId).emit("message:read", {
        messageId,
        readAt,
      })

      console.log(`👁️ Message ${messageId} read`)
    } catch (error) {
      console.error("Message read error:", error)
    }
  })

  // Handle marking all messages as read
  socket.on("messages:mark_read", async (data) => {
    try {
      const { senderId, receiverId } = data
      const readAt = new Date()

      await Message.updateMany(
        {
          sender: senderId,
          receiver: receiverId,
          status: { $ne: "read" },
        },
        {
          status: "read",
          readAt,
        },
      )

      socket.to(senderId).emit("messages:read", {
        receiverId,
        readAt,
      })

      console.log(`👁️ All messages from ${senderId} to ${receiverId} marked as read`)
    } catch (error) {
      console.error("Mark messages read error:", error)
    }
  })

  // Handle typing events
  socket.on("typing:start", (data) => {
    const { receiverId, senderId } = data
    socket.to(receiverId).emit("typing:start", { senderId })
    console.log(`⌨️ ${senderId} started typing to ${receiverId}`)
  })

  socket.on("typing:stop", (data) => {
    const { receiverId, senderId } = data
    socket.to(receiverId).emit("typing:stop", { senderId })
    console.log(`⌨️ ${senderId} stopped typing to ${receiverId}`)
  })

  // Handle disconnection
  socket.on("disconnect", async () => {
    try {
      if (socket.userId) {
        const lastSeen = new Date()

        // Update user offline status
        await User.findByIdAndUpdate(socket.userId, {
          isOnline: false,
          socketId: null,
          lastSeen,
        })

        // Notify others that user is offline
        socket.broadcast.emit("user_offline", {
          userId: socket.userId,
          lastSeen,
        })

        console.log(`❌ User ${socket.userId} disconnected and is offline`)
      }
    } catch (error) {
      console.error("Disconnect error:", error)
    }
  })
})

const PORT = process.env.PORT || 3000

server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`)
  console.log(`📱 Socket.IO server ready for connections`)
})
