import { randomUUID } from "node:crypto";

const requestContext = (req, res, next) => {
  const requestId = randomUUID();
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
};

const logUnexpectedError = (res, error) => {
  const code = /^P\d{4}$/.test(error?.code) ? error.code : "INTERNAL_SERVER_ERROR";
  console.error(JSON.stringify({
    level: "error",
    event: "request_failed",
    requestId: res.locals.requestId,
    method: res.req.method,
    status: 500,
    code,
  }));
};

export { requestContext, logUnexpectedError };
