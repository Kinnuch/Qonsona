/** Browser history remembers catalog locations only, scoped to their account session. */
interface CollectionLocation {
  owner: string
  tab: string
  shopTier: string
  speciesId: string
  selected: string
}

interface MountedCatalog {
  read: () => CollectionLocation
  restore: (location: CollectionLocation) => void
}

let mounted: MountedCatalog | null = null

export function bindCollectionLocation(catalog: MountedCatalog): () => void {
  mounted = catalog
  return () => {
    if (mounted === catalog) mounted = null
  }
}

export function captureCollectionLocation(): (() => void) | undefined {
  const location = mounted?.read()
  return location ? () => mounted?.restore(location) : undefined
}
