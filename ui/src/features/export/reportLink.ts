export interface ReportLink {
  project: string
  sessionId: string
  reportId: string
}

/** Address of the page that shows a report. */
export const reportHash = ({ project, sessionId, reportId }: ReportLink): string =>
  `#/${[project, sessionId, "reports", reportId].map(encodeURIComponent).join("/")}`

/** "#/<project>/<session>/reports/<report>", or null if the address is something else. */
export function parseReportHash(hash: string): ReportLink | null {
  const match = /^#\/([^/]+)\/([^/]+)\/reports\/([^/]+)$/.exec(hash)
  if (!match) return null
  try {
    const [project, sessionId, reportId] = match.slice(1).map(decodeURIComponent)
    return { project, sessionId, reportId }
  } catch {
    // an address changed by hand, e.g. "50%"
    return null
  }
}
