const express = require("express");
const { param, body } = require("express-validator");
const controller = require("../controllers/adminController");
const validate = require("../middleware/validateRequest");
const asyncRoute = require("./asyncRoute");
const { requireAdmin } = require("../middleware/adminAuth");

const router = express.Router();
const idRule = param("id").isLength({ min: 1, max: 64 });

router.post("/login", body("userId").isLength({ min: 1, max: 80 }), body("password").isLength({ min: 1, max: 200 }), validate, asyncRoute(controller.login));
router.get("/session", requireAdmin, controller.session);
router.delete("/session", requireAdmin, controller.logout);
router.use(requireAdmin);
router.get("/dashboard", asyncRoute(controller.dashboard));
router.get("/farmers", asyncRoute(controller.farmers));
router.get("/crops", asyncRoute(controller.crops));
router.put("/farmers/:id/approve", idRule, validate, asyncRoute(controller.updateFarmerStatus));
router.put("/farmers/:id/reject", idRule, validate, asyncRoute(controller.updateFarmerStatus));
router.put("/crops/:id/approve", idRule, validate, asyncRoute(controller.updateCropStatus));
router.put("/crops/:id/reject", idRule, validate, asyncRoute(controller.updateCropStatus));
router.delete("/crops/:id", idRule, validate, asyncRoute(require("../controllers/cropController").remove));
module.exports = router;
