const express = require("express")
const User = require("../models/User")
const Message = require("../models/Message")
const auth = require("../middleware/auth")

const router = express.Router()

// Get all users except current user
router.get("/", auth, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select("-password")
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

        return {
          id: user._id,
          username: user.username,
          email: user.email,
          isOnline: user.isOnline,
          lastSeen: user.lastSeen,
          lastMessage: lastMessage
            ? {
                content: lastMessage.content,
                createdAt: lastMessage.createdAt,
                sender: lastMessage.sender.username,
              }
            : null,
        }
      }),
    )

    res.json({ users: usersWithLastMessage })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

module.exports = router
