const express = require("express")
const Message = require("../models/Message")
const User = require("../models/User")
const auth = require("../middleware/auth")

const router = express.Router()

// Get messages between two users
router.get("/conversations/:userId/messages", auth, async (req, res) => {
  try {
    const { userId } = req.params
    const { page = 1, limit = 50 } = req.query

    const messages = await Message.find({
      $or: [
        { sender: req.user._id, receiver: userId },
        { sender: userId, receiver: req.user._id },
      ],
    })
      .populate("sender", "username")
      .populate("receiver", "username")
      .sort({ createdAt: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    // Get other user info
    const otherUser = await User.findById(userId).select("-password")

    res.json({
      messages: messages.map((msg) => ({
        id: msg._id,
        content: msg.content,
        sender: {
          id: msg.sender._id,
          username: msg.sender.username,
        },
        receiver: {
          id: msg.receiver._id,
          username: msg.receiver.username,
        },
        status: msg.status,
        createdAt: msg.createdAt,
        deliveredAt: msg.deliveredAt,
        readAt: msg.readAt,
      })),
      otherUser: {
        id: otherUser._id,
        username: otherUser.username,
        isOnline: otherUser.isOnline,
        lastSeen: otherUser.lastSeen,
      },
    })
  } catch (error) {
    console.error("Get messages error:", error)
    res.status(500).json({ error: "Server error" })
  }
})

// Send message (HTTP endpoint - backup)
router.post("/send", auth, async (req, res) => {
  try {
    const { receiverId, content } = req.body

    const message = new Message({
      sender: req.user._id,
      receiver: receiverId,
      content: content.trim(),
    })

    await message.save()
    await message.populate("sender", "username")
    await message.populate("receiver", "username")

    res.status(201).json({
      message: {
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
      },
    })
  } catch (error) {
    console.error("Send message error:", error)
    res.status(500).json({ error: "Server error" })
  }
})

module.exports = router
