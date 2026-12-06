import { findReportsWithFiles } from '../models/db';

export const getMyReports = async (req: any, res: any) => {
  try {
    const reports = await findReportsWithFiles({ patientId: req.user.id });
    res.json({ reports });
  } catch (error) {
    console.error('MongoDB: Error fetching reports:', error);
    res.status(503).json({ error: 'Reports are temporarily unavailable. Please try again shortly.' });
  }
};
