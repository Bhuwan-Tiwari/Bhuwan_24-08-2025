const mongoose = require("mongoose");

const businessHourSchema = new mongoose.Schema({
  store_id: {
    type: String,
    required: true,
  },
  dayOfWeek: {
    type: Number,
    min: 0, 
    max: 6,
    required: true,
  },
  start_time_local: {
    type: String, 
    default: "00:00",
  },
  end_time_local: {
    type: String, 
    default: "23:59", 
  },
});

module.exports = mongoose.model("BusinessHour", businessHourSchema);