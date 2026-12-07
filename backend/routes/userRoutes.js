const express = require("express");
const { body, param } = require("express-validator");
const controller = require("../controllers/userController");
const validate = require("../middleware/validateRequest");
const asyncRoute = require("./asyncRoute");

const router = express.Router();
const userRules = [
  body("name").trim().isLength({ min: 1, max: 120 }),
  body("role").isIn(["farmer", "consumer", "admin"]),
  body("preferredLanguage").optional().isIn(["en", "hi", "kn"]),
  body("phone").optional({ values: "falsy" }).isLength({ max: 20 }),
  body("fruitsFarmerId").optional({ values: "falsy" }).isString().isLength({ max: 80 }),
];

router.get("/", asyncRoute(controller.list));
router.get("/farmers", asyncRoute(controller.farmerList));
router.get("/:id/crops", param("id").isLength({ min: 1, max: 64 }), validate, asyncRoute(controller.farmerCrops));
router.get("/:id", param("id").isLength({ min: 1, max: 64 }), validate, asyncRoute(controller.show));
router.post("/", userRules, validate, asyncRoute(controller.save));
router.put("/:id", param("id").isLength({ min: 1, max: 64 }), userRules, validate, asyncRoute(controller.save));

module.exports = router;
