const express = require("express");
const { body, param } = require("express-validator");
const controller = require("../controllers/cropController");
const validate = require("../middleware/validateRequest");
const asyncRoute = require("./asyncRoute");

const router = express.Router();
const cropRules = [
  body("farmerId").isLength({ min: 1, max: 64 }),
  body("cropName").trim().isLength({ min: 1, max: 140 }),
  body("category").isIn(["vegetables", "fruits", "grains", "pulses"]),
  body("price").isFloat({ gt: 0 }),
  body("quantity").isFloat({ min: 0 }),
  body("unit").optional().isIn(["kg", "bunch"]),
  body("availability").optional().isIn(["available", "unavailable"]),
  body("location").trim().isLength({ min: 1, max: 255 }),
  body("description").optional().isLength({ max: 10000 }),
  body("harvestNote").optional().isLength({ max: 500 }),
  body("image").optional().isLength({ max: 500 }),
  body("distanceKm").optional().isFloat({ min: 0 }),
  body("approvalStatus").optional().isIn(["pending", "approved", "rejected", "flagged", "removed"]),
  body().custom((value) => value.availability !== "available" || Number(value.quantity) > 0),
];

router.get("/search", asyncRoute(controller.list));
router.get("/filter", asyncRoute(controller.list));
router.get("/", asyncRoute(controller.list));
router.get("/:id", param("id").isLength({ min: 1, max: 64 }), validate, asyncRoute(controller.show));
router.post("/", cropRules, validate, asyncRoute(controller.save));
router.put("/:id", param("id").isLength({ min: 1, max: 64 }), cropRules, validate, asyncRoute(controller.save));
router.delete("/:id", param("id").isLength({ min: 1, max: 64 }), validate, asyncRoute(controller.remove));

module.exports = router;
