// Stop on account or configuration errors. A single malformed result can be retried separately.
export function stopBatch(status, data) {
  return [401, 403, 429].includes(status) || [401, 403, 404, 429].includes(data?.upstreamStatus)
    || (status === 503 && !data?.upstreamStatus);
}
