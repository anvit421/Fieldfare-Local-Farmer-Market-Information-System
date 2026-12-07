const { validationResult } = require("express-validator");

function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: "Please check the submitted information.", details: errors.array() });
  }
  next();
}

module.exports = validateRequest;
