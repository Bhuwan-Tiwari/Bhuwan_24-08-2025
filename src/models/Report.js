const mongoose = require("mongoose");
// const { v4: uuidv4 } = require('uuid');


const reportSchema = new mongoose.Schema({
  report_id: { 
    type: String, 
    required: true, 
    unique: true,
    // default: () => uuidv4() 
  },
  status: {
    type: String,
    enum: ["Running", "Complete"],
    default: "Running",
  },
  data: [{
    store_id: String,
    uptime_last_hour: Number,
    uptime_last_day: Number,
    uptime_last_week: Number,
    downtime_last_hour: Number,
    downtime_last_day: Number,
    downtime_last_week: Number
  }],
  created_at: {
    type: Date,
    default: Date.now,
  },
  completed_at: {
    type: Date,
  }
});

module.exports = mongoose.model("Report", reportSchema);