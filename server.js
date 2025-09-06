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

// API Request Logging Middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString()
  const method = req.method
  const url = req.originalUrl
  const ip = req.ip || req.connection.remoteAddress
  
  console.log(`[${timestamp}] ${method} ${url} - IP: ${ip}`)
  
  // Log request body for POST/PUT/PATCH requests (be careful with sensitive data)
  if (['POST', 'PUT', 'PATCH'].includes(method) && req.body && Object.keys(req.body).length > 0) {
    console.log('Request Body:', JSON.stringify(req.body, null, 2))
  }
  
  // Log query parameters if they exist
  if (Object.keys(req.query).length > 0) {
    console.log('Query Params:', JSON.stringify(req.query, null, 2))
  }
  
  // Log response when it's sent
  const originalSend = res.send
  res.send = function(body) {
    const statusCode = res.statusCode
    console.log(`[${timestamp}] Response: ${method} ${url} - Status: ${statusCode}`)
    originalSend.call(this, body)
  }
  
  next()
})

// Routes
app.use("/api/auth", authRoutes)
app.use("/api/users", userRoutes)
app.use("/api/messages", messageRoutes)

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "Server is running!" })
})

// Socket.IO connection handling
const connectedUsers = new Map()

io.on("connection", (socket) => {
  console.log("User connected:", socket.id)

  // User joins with their ID
  socket.on("join", async (userId) => {
    try {
      socket.userId = userId
      connectedUsers.set(userId, socket.id)

      // Update user online status
      await User.findByIdAndUpdate(userId, {
        isOnline: true,
        lastSeen: new Date(),
      })

      // Notify all users about online status
      socket.broadcast.emit("user_online", userId)

      console.log(`User ${userId} joined`)
    } catch (error) {
      console.error("Error in join:", error)
    }
  })

  // Handle sending messages
  socket.on("message:send", async (data) => {
    try {
      const { receiverId, content, senderId } = data

      // Save message to database
      const message = new Message({
        sender: senderId,
        receiver: receiverId,
        content,
        messageType: "text",
      })

      await message.save()
      await message.populate("sender", "username")
      await message.populate("receiver", "username")

      // Send to receiver if online
      const receiverSocketId = connectedUsers.get(receiverId)
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("message:new", {
          id: message._id,
          content: message.content,
          sender: message.sender,
          receiver: message.receiver,
          createdAt: message.createdAt,
          isRead: message.isRead,
        })
      }

      // Confirm to sender
      socket.emit("message:sent", {
        id: message._id,
        content: message.content,
        sender: message.sender,
        receiver: message.receiver,
        createdAt: message.createdAt,
        isRead: message.isRead,
      })
    } catch (error) {
      console.error("Error sending message:", error)
      socket.emit("message:error", { error: "Failed to send message" })
    }
  })

  // Handle typing indicators
  socket.on("typing:start", (data) => {
    const { receiverId, senderId } = data
    const receiverSocketId = connectedUsers.get(receiverId)
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("typing:start", { senderId })
    }
  })

  socket.on("typing:stop", (data) => {
    const { receiverId, senderId } = data
    const receiverSocketId = connectedUsers.get(receiverId)
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("typing:stop", { senderId })
    }
  })

  // Handle message read receipts
  socket.on("message:read", async (data) => {
    try {
      const { messageId, senderId } = data

      await Message.findByIdAndUpdate(messageId, {
        isRead: true,
        readAt: new Date(),
      })

      const senderSocketId = connectedUsers.get(senderId)
      if (senderSocketId) {
        io.to(senderSocketId).emit("message:read", { messageId })
      }
    } catch (error) {
      console.error("Error marking message as read:", error)
    }
  })

  // Handle disconnection
  socket.on("disconnect", async () => {
    try {
      if (socket.userId) {
        connectedUsers.delete(socket.userId)

        // Update user offline status
        await User.findByIdAndUpdate(socket.userId, {
          isOnline: false,
          lastSeen: new Date(),
        })

        // Notify all users about offline status
        socket.broadcast.emit("user_offline", socket.userId)

        console.log(`User ${socket.userId} disconnected`)
      }
    } catch (error) {
      console.error("Error in disconnect:", error)
    }
  })
})

// Connect to MongoDB
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("Connected to MongoDB")

    // Start server
    const PORT = process.env.PORT || 3000
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)
    })
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error)
  })