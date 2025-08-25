const mongoose = require("mongoose");

const StoreTimezoneSchema = new mongoose.Schema({
  store_id: {
    type: String,
    required: true,
  },
  timezone_str: {
    type: String,
    default: "America/Chicago",
  },
});

module.exports = mongoose.model("StoreTimezone", StoreTimezoneSchema);