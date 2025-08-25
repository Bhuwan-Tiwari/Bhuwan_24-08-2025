const StoreStatus = require('../models/StoreStatus');
const BussinessHours = require('../models/BussinessHours');
const StoreTimeZone = require('../models/StoreTimeZone');
const Report = require('../models/Report');
const moment = require('moment-timezone');
const { isWithinBusinessHours } = require('../utils/timeUtils');

async function generateReport(reportId) {
  try {
    console.log(`STARTING report generation: ${reportId}`);
    console.log(`Started at: ${new Date().toISOString()}`);
    
    const maxTimestampDoc = await StoreStatus.findOne().sort({ timestamp_utc: -1 });
    if (!maxTimestampDoc) {
      console.error(' No store status data found in database');
      throw new Error('No store status data found');
    }
    
    const currentTime = maxTimestampDoc.timestamp_utc;
    console.log(`Using current time: ${currentTime}`);
    
    const storeIds = await StoreStatus.distinct('store_id');
    if (storeIds.length === 0) {
      console.error('No stores found in database');
      throw new Error('No stores found in database');
    }
    console.log(`Found ${storeIds.length} stores to process`);
    
    const reportData = [];
    let processedStores = 0;
    
    for (const storeId of storeIds) {
      processedStores++;
      console.log(`Processing store ${processedStores}/${storeIds.length}: ${storeId}`);
      
      let storeTimezone = await StoreTimeZone.findOne({ store_id: storeId });
      const timezone = storeTimezone ? storeTimezone.timezone_str : 'America/Chicago';
      
      let businessHours = await BussinessHours.find({ store_id: storeId });
      if (businessHours.length === 0) {
        businessHours = Array.from({ length: 7 }, (_, i) => ({
          dayOfWeek: i,
          start_time_local: "00:00:00",
          end_time_local: "23:59:59"
        }));
        console.log(`Using default 24/7 business hours`);
      }
      
      const uptimeLastHour = await calculateUptime(storeId, currentTime, 'hour', businessHours, timezone);
      const uptimeLastDay = await calculateUptime(storeId, currentTime, 'day', businessHours, timezone);
      const uptimeLastWeek = await calculateUptime(storeId, currentTime, 'week', businessHours, timezone);
      
      const businessMinutesLastHour = await calculateBusinessMinutes(currentTime, 'hour', businessHours, timezone);
      const businessMinutesLastDay = await calculateBusinessMinutes(currentTime, 'day', businessHours, timezone);
      const businessMinutesLastWeek = await calculateBusinessMinutes(currentTime, 'week', businessHours, timezone);
      
      const downtimeLastHour = Math.max(0, businessMinutesLastHour - uptimeLastHour);
      const downtimeLastDay = Math.max(0, businessMinutesLastDay - uptimeLastDay);
      const downtimeLastWeek = Math.max(0, businessMinutesLastWeek - uptimeLastWeek);
      
      reportData.push({
        store_id: storeId,
        uptime_last_hour: Math.round(uptimeLastHour),
        uptime_last_day: Math.round(uptimeLastDay / 60),
        uptime_last_week: Math.round(uptimeLastWeek / 60),
        downtime_last_hour: Math.round(downtimeLastHour),
        downtime_last_day: Math.round(downtimeLastDay / 60),
        downtime_last_week: Math.round(downtimeLastWeek / 60)
      });
      
      console.log(`Store ${storeId} processed`);
    }
    
    console.log(`Saving report data to database...`);
    await Report.findOneAndUpdate(
      { report_id: reportId },
      { status: 'Complete', data: reportData }
    );
    
    console.log(`Report ${reportId} completed successfully at: ${new Date().toISOString()}`);
    
  } catch (error) {
    console.error(' Error generating report:', error);
    await Report.findOneAndUpdate(
      { report_id: reportId },
      { status: 'Error' }
    );
  }
}

async function calculateUptime(storeId, currentTime, period, businessHours, timezone) {
  let startTime;
  switch (period) {
    case 'hour': startTime = new Date(currentTime.getTime() - 60 * 60 * 1000); break;
    case 'day':  startTime = new Date(currentTime.getTime() - 24 * 60 * 60 * 1000); break;
    case 'week': startTime = new Date(currentTime.getTime() - 7 * 24 * 60 * 60 * 1000); break;
    default:     startTime = new Date(currentTime.getTime() - 60 * 60 * 1000);
  }
  
  const observations = await StoreStatus.find({
    store_id: storeId,
    timestamp_utc: { $gte: startTime, $lte: currentTime }
  }).sort({ timestamp_utc: 1 });
  
  if (observations.length === 0) return 0;
  
  let totalUptime = 0;
  let lastObservationTime = startTime;
  let lastStatus = null;
  
  for (const observation of observations) {
    const observationTime = observation.timestamp_utc;
    if (isWithinBusinessHours(observationTime, businessHours, timezone)) {
      const timeSinceLast = (observationTime - lastObservationTime) / 1000 / 60;
      if (lastStatus === 'active') totalUptime += timeSinceLast;
      lastObservationTime = observationTime;
      lastStatus = observation.status;
    }
  }
  
  const timeToEnd = (currentTime - lastObservationTime) / 1000 / 60;
  if (lastStatus === 'active' && isWithinBusinessHours(currentTime, businessHours, timezone)) {
    totalUptime += timeToEnd;
  }
  
  return totalUptime;
}

async function calculateBusinessMinutes(currentTime, period, businessHours, timezone) {
  let startTime;
  switch (period) {
    case 'hour': startTime = new Date(currentTime.getTime() - 60 * 60 * 1000); break;
    case 'day':  startTime = new Date(currentTime.getTime() - 24 * 60 * 60 * 1000); break;
    case 'week': startTime = new Date(currentTime.getTime() - 7 * 24 * 60 * 60 * 1000); break;
    default:     startTime = new Date(currentTime.getTime() - 60 * 60 * 1000);
  }
  
  let totalMinutes = 0;
  let current = moment(startTime);
  const end = moment(currentTime);
  
  while (current.isBefore(end)) {
    const localTime = current.tz(timezone);
    const dayOfWeek = localTime.day();
    const adjustedDay = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const hoursForDay = businessHours.find(bh => bh.dayOfWeek === adjustedDay);
    
    if (hoursForDay) {
      const startTimeLocal = moment.tz(`${localTime.format('YYYY-MM-DD')}T${hoursForDay.start_time_local}`, timezone);
      const endTimeLocal = moment.tz(`${localTime.format('YYYY-MM-DD')}T${hoursForDay.end_time_local}`, timezone);
      
      if (endTimeLocal.isBefore(startTimeLocal)) endTimeLocal.add(1, 'day');
      
      const windowStart = moment.max(current.clone(), startTimeLocal);
      const windowEnd = moment.min(end.clone(), endTimeLocal);
      
      if (windowStart.isBefore(windowEnd)) {
        totalMinutes += (windowEnd - windowStart) / 1000 / 60;
      }
    }
    
    current.add(1, 'day').startOf('day');
  }
  
  return totalMinutes;
}

module.exports = { generateReport };
