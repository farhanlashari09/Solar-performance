export function registerServiceRequestRoutes(app, { db, requireAuth, requireAdmin }) {
  app.get('/api/requests/user/:userId', requireAuth, (req, res) => {
    const { userId } = req.params;
    if (req.user.role !== 'admin' && userId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'You can only view your own service requests.' });
    }
    const requests = req.user.role === 'admin'
      ? db.getAllServiceRequests()
      : db.getServiceRequestsForUser(req.user.id);
    res.json({ success: true, requests });
  });

  app.post('/api/requests', requireAuth, (req, res) => {
    const { systemId } = req.body;
    const system = systemId ? db.getSolarSystem(systemId) : null;
    if (!system || (req.user.role !== 'admin' && system.userId !== req.user.id)) {
      return res.status(404).json({ success: false, message: 'Solar system not found.' });
    }
    const newRequest = db.addServiceRequest({ ...req.body, userId: system.userId });
    res.status(201).json({ success: true, request: newRequest });
  });

  app.patch('/api/requests/:id', requireAuth, requireAdmin, (req, res) => {
    const { status, note } = req.body;
    if (typeof status !== 'string' || !status.trim()) {
      return res.status(400).json({ success: false, message: 'A service request status is required.' });
    }
    const updated = db.updateServiceRequestStatus(req.params.id, status, note, { isAdmin: true });
    if (!updated) return res.status(404).json({ success: false, message: 'Request not found.' });
    res.json({ success: true, request: updated });
  });
}
