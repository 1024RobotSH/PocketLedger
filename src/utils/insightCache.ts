let revision = 0

export function invalidateInsightCache(): void {
  revision += 1
}

export function getInsightCacheRevision(): number {
  return revision
}
