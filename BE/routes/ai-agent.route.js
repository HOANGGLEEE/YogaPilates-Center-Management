/**
 * Route cấu hình API cho AI Agent chatbot
 */

const express = require('express');
const router = express.Router();
const { chatHandler } = require('../controllers/ai-agent.controller');

// Endpoint gửi tin nhắn cho AI Agent
router.post('/chat', chatHandler);

module.exports = router;
