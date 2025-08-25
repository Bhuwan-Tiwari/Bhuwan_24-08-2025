const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const csv = require('csv-parser');
const fs = require('fs');
const mongoose = require("mongoose");
      const StoreStatus = require('../models/StoreStatus');
const BusinessHour = require('../models/BussinessHours');
const StoreTimezone = require('../models/StoreTimeZone');

console.log('MONGO_URI:', process.env.MONGO_URI ? 'Loaded' : 'NOT loaded');

if (!process.env.MONGO_URI) {
  console.error('ERROR: MONGO_URI is not defined in environment variables');
  process.exit(1);
}

mongoose.connect(process.env.MONGO_URI);

function parseTimestamp(timestampStr) {
  try {
    const formatted = timestampStr
      .replace(' UTC', '')
      .replace(' ', 'T') + 'Z';
    return new Date(formatted);
  } catch (error) {
    console.error('Error parsing timestamp:', timestampStr, error);
    return new Date();
  }
}

async function importStoreStatus() {
  console.log('Importing store status data...');
  
  return new Promise((resolve, reject) => {
    let batch = [];
    const batchSize = 1000; 
    
    const stream = fs.createReadStream(path.resolve(__dirname, '../../data/store_status.csv'))
      .pipe(csv())
      .on('data', async (data) => {
        data.timestamp_utc = parseTimestamp(data.timestamp_utc);
        batch.push(data);
        
       
        if (batch.length >= batchSize) {
          stream.pause(); 
          try {
            await StoreStatus.insertMany(batch);
            batch = [];
            stream.resume(); 
          } catch (error) {
            stream.destroy(error);
          }
        }
      })
      .on('end', async () => {
        try {
          if (batch.length > 0) {
            await StoreStatus.insertMany(batch);
          }
          console.log('Store status data imported successfully');
          resolve();
        } catch (error) {
          reject(error);
        }
      })
      .on('error', reject);
  });
}

async function importBusinessHours() {
  console.log('Importing business hours data...');
  
  return new Promise((resolve, reject) => {
    let batch = [];
    const batchSize = 1000;
    
    const stream = fs.createReadStream(path.resolve(__dirname, '../../data/menu_hours.csv'))

      .pipe(csv())
      .on('data', async (data) => {
        batch.push(data);
        
        if (batch.length >= batchSize) {
          stream.pause();
          try {
            await BusinessHour.insertMany(batch);
            batch = [];
            stream.resume();
          } catch (error) {
            stream.destroy(error);
          }
        }
      })
      .on('end', async () => {
        try {
          if (batch.length > 0) {
            await BusinessHour.insertMany(batch);
          }
          console.log('Business hours data imported successfully');
          resolve();
        } catch (error) {
          reject(error);
        }
      })
      .on('error', reject);
  });
}

async function importTimezones() {
  console.log('Importing timezone data...');
  
  return new Promise((resolve, reject) => {
    let batch = [];
    const batchSize = 1000;
    
    const stream = fs.createReadStream(path.resolve(__dirname, '../../data/timezones.csv'))
      .pipe(csv())
      .on('data', async (data) => {
        batch.push(data);
        
        if (batch.length >= batchSize) {
          stream.pause();
          try {
            await StoreTimezone.insertMany(batch);
            batch = [];
            stream.resume();
          } catch (error) {
            stream.destroy(error);
          }
        }
      })
      .on('end', async () => {
        try {
          if (batch.length > 0) {
            await StoreTimezone.insertMany(batch);
          }
          console.log('Timezone data imported successfully');
          resolve();
        } catch (error) {
          reject(error);
        }
      })
      .on('error', reject);
  });
}

async function importAllData() {
  try {
    await StoreStatus.deleteMany({});
    await BusinessHour.deleteMany({});
    await StoreTimezone.deleteMany({});
    
    await importStoreStatus();
    await importBusinessHours();
    await importTimezones();
    
    console.log('All data imported successfully');
    process.exit(0);
  } catch (error) {
    console.error('Error importing data:', error);
    process.exit(1);
  }
}

importAllData();