const Report = require('../models/Report');
const { generateReport } = require('../services/ReportService');
const { generateReportId } = require('../utils/timeUtils');

const triggerReport = async (req, res) => {
  try {
    const report_id = generateReportId();
    console.log(`Triggering report generation: ${report_id}`);
    
    const report = new Report({
      report_id,
      status: 'Running'
    });
    
    await report.save();
        console.log(`Report ${report_id} saved with status: Running`);

    
  generateReport(report_id)
      .then(() => console.log(`Report ${report_id} completed successfully`))
      .catch(error => console.error(`Report ${report_id} failed:`, error));
    
    res.json({ report_id });
  } catch (error) {
    console.error('Error triggering report:', error);
    res.status(500).json({ error: 'Failed to trigger report generation' });
  }
};

const getReport = async (req, res) => {
  try {
    const { report_id } = req.query;
    
    if (!report_id) {
      return res.status(400).json({ error: 'report_id parameter is required' });
    }
    
    const report = await Report.findOne({ report_id });
    
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }
    
    if (report.status === 'Running') {
      return res.json({ status: 'Running' });
    }
    
    if (report.status === 'Complete') {
      const csvData = convertToCSV(report.data);
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=report_${report_id}.csv`);
      res.send(csvData);
    } else {
      res.status(500).json({ error: 'Report generation failed' });
    }
  } catch (error) {
    console.error('Error getting report:', error);
    res.status(500).json({ error: 'Failed to get report' });
  }
};

function convertToCSV(data) {
  const headers = 'store_id,uptime_last_hour,uptime_last_day,uptime_last_week,downtime_last_hour,downtime_last_day,downtime_last_week\n';
  
  const rows = data.map(item => 
    `${item.store_id},${item.uptime_last_hour},${item.uptime_last_day},${item.uptime_last_week},${item.downtime_last_hour},${item.downtime_last_day},${item.downtime_last_week}`
  ).join('\n');
  
  return headers + rows;
}

module.exports = {
  triggerReport,
  getReport
};