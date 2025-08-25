const moment = require('moment-timezone');
const { v4: uuidv4 } = require('uuid');


function generateReportId() {
    return uuidv4(); 

}

function isWithinBusinessHours(utcTimestamp, businessHours, timezone) {
  const localTime = moment(utcTimestamp).tz(timezone);
  const dayOfWeek = localTime.day();
  
  const adjustedDay = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  
  const hoursForDay = businessHours.find(bh => bh.dayOfWeek === adjustedDay);
  
  if (!hoursForDay) return false;
  
  const startTime = moment.tz(`${localTime.format('YYYY-MM-DD')}T${hoursForDay.start_time_local}`, timezone);
  const endTime = moment.tz(`${localTime.format('YYYY-MM-DD')}T${hoursForDay.end_time_local}`, timezone);
  
  return localTime.isBetween(startTime, endTime, null, '[)');
}

module.exports = {
  generateReportId,
  isWithinBusinessHours
};