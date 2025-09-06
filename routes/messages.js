const express = require("express")
const Message = require("../models/Message")
const User = require("../models/User")
const auth = require("../middleware/auth")

const router = express.Router()

// Get conversation messages
router.get("/conversations/:userId/messages", auth, async (req, res) => {
  try {
    const { userId } = req.params
    const { page = 1, limit = 50 } = req.query

    // Verify the other user exists
    const otherUser = await User.findById(userId)
    if (!otherUser) {
      return res.status(404).json({ error: "User not found" })
    }

    const messages = await Message.find({
      $or: [
        { sender: req.user._id, receiver: userId },
        { sender: userId, receiver: req.user._id },
      ],
    })
      .populate("sender", "username")
      .populate("receiver", "username")
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    // Mark messages as read
    await Message.updateMany(
      { sender: userId, receiver: req.user._id, isRead: false },
      { isRead: true, readAt: new Date() },
    )

    res.json({
      messages: messages.reverse(),
      otherUser: {
        id: otherUser._id,
        username: otherUser.username,
        isOnline: otherUser.isOnline,
        lastSeen: otherUser.lastSeen,
      },
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Send message
router.post("/send", auth, async (req, res) => {
  try {
    const { receiverId, content, messageType = "text" } = req.body

    // Verify receiver exists
    const receiver = await User.findById(receiverId)
    if (!receiver) {
      return res.status(404).json({ error: "Receiver not found" })
    }

    const message = new Message({
      sender: req.user._id,
      receiver: receiverId,
      content,
      messageType,
    })

    await message.save()
    await message.populate("sender", "username")
    await message.populate("receiver", "username")

    res.status(201).json({ message })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

module.exports = router
