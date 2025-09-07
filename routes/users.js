const express = require("express")
const User = require("../models/User")
const Message = require("../models/Message")
const auth = require("../middleware/auth")

const router = express.Router()

// Get all users except current user
router.get("/", auth, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select("-password -email")
      .sort({ isOnline: -1, lastSeen: -1 })

    // Get last message for each user
    const usersWithLastMessage = await Promise.all(
      users.map(async (user) => {
        const lastMessage = await Message.findOne({
          $or: [
            { sender: req.user._id, receiver: user._id },
            { sender: user._id, receiver: req.user._id },
          ],
        })
          .sort({ createdAt: -1 })
          .populate("sender", "username")

        // Get unread count
        const unreadCount = await Message.countDocuments({
          sender: user._id,
          receiver: req.user._id,
          status: { $ne: "read" },
        })

        return {
          id: user._id,
          username: user.username,
          isOnline: user.isOnline,
          lastSeen: user.lastSeen,
          lastMessage: lastMessage
            ? {
                content: lastMessage.content,
                createdAt: lastMessage.createdAt,
                sender: lastMessage.sender.username,
                status: lastMessage.status,
              }
            : null,
          unreadCount,
        }
      }),
    )

    res.json({ users: usersWithLastMessage })
  } catch (error) {
    console.error("Get users error:", error)
    res.status(500).json({ error: "Server error" })
  }
})

module.exports = router
