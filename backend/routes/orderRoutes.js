const express = require("express");
const { body, param } = require("express-validator");
const controller = require("../controllers/orderController");
const validate = require("../middleware/validateRequest");
const asyncRoute = require("./asyncRoute");

const router = express.Router();
const id = (name) => param(name).isLength({ min: 1, max: 100 });

router.get("/cart/:customerId", id("customerId"), validate, asyncRoute(controller.cart));
router.post("/cart/:customerId/items", id("customerId"), body("cropId").isLength({ min: 1, max: 100 }), body("quantity").isFloat({ gt: 0 }), validate, asyncRoute(controller.addCartItem));
router.put("/cart/:customerId/items/:cropId", id("customerId"), id("cropId"), body("quantity").isFloat({ gt: 0 }), validate, asyncRoute(controller.updateCartItem));
router.delete("/cart/:customerId/items/:cropId", id("customerId"), id("cropId"), validate, asyncRoute(controller.removeCartItem));

router.post("/checkout",
  body("customerId").isLength({ min: 1, max: 100 }),
  body("pickups").isArray({ min: 1 }),
  body("pickups.*.farmerId").isLength({ min: 1, max: 100 }),
  body("pickups.*.location").trim().isLength({ min: 1, max: 255 }),
  body("pickups.*.date").isString().isLength({ min: 10, max: 10 }),
  body("pickups.*.time").isString().isLength({ min: 5, max: 5 }),
  validate, asyncRoute(controller.checkout));
router.get("/customer/:customerId", id("customerId"), validate, asyncRoute(controller.listCustomerOrders));
router.get("/customer/:customerId/checkout/:checkoutId", id("customerId"), id("checkoutId"), validate, asyncRoute(controller.getCheckout));
router.get("/farmer/:farmerId", id("farmerId"), validate, asyncRoute(controller.listFarmerOrders));
router.put("/:orderId/status", id("orderId"), body("farmerId").isLength({ min: 1, max: 100 }), body("status").isIn(["accepted", "ready_for_pickup", "completed", "cancelled"]), validate, asyncRoute(controller.changeStatus));
router.put("/:orderId/cancel", id("orderId"), body("customerId").isLength({ min: 1, max: 100 }), validate, asyncRoute(controller.cancelCustomerOrder));

module.exports = router;
