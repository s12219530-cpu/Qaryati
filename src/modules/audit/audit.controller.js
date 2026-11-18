import * as auditService from "./audit.service.js";

const listAuditLogs = async (req, res) => {
  const { logs, pagination } = await auditService.listAuditLogs(
    req.validated.query
  );

  return res.status(200).json({ data: logs, pagination });
};

export { listAuditLogs };
