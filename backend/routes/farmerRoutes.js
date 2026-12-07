const express = require("express");
const { body, param } = require("express-validator");
const controller = require("../controllers/userController");
const validate = require("../middleware/validateRequest");
const asyncRoute = require("./asyncRoute");

const router = express.Router();
const profileRules = [
  body("name").trim().isLength({ min: 1, max: 120 }),
  body("role").equals("farmer"),
  body("village").trim().isLength({ min: 1, max: 120 }),
  body("district").trim().isLength({ min: 1, max: 120 }),
  body("state").trim().isLength({ min: 1, max: 120 }),
  body("location").trim().isLength({ min: 1, max: 255 }),
  body("preferredLanguage").optional().isIn(["en", "hi", "kn"]),
  body("fruitsFarmerId").optional({ values: "falsy" }).isString().isLength({ max: 80 }),
];

router.get("/", asyncRoute(controller.farmerList));
router.get("/:id/crops", param("id").isLength({ min: 1, max: 64 }), validate, asyncRoute(controller.farmerCrops));
router.get("/:id", param("id").isLength({ min: 1, max: 64 }), validate, asyncRoute(controller.show));
router.put("/:id", param("id").isLength({ min: 1, max: 64 }), profileRules, validate, asyncRoute(controller.save));

module.exports = router;
