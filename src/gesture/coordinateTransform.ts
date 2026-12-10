// Directly reused from J-Space src/gesture/coordinateTransform.ts + active-zone sensitivity mapping

import type { NormalizedPoint, ScreenPoint } from './gestureTypes'

export const toMirroredPreviewPoint = (point: NormalizedPoint): NormalizedPoint => ({
  x: 1 - point.x,
  y: point.y,
})

export const toScreenPoint = (
  point: NormalizedPoint,
  width: number,
  height: number,
  previewMirrored: boolean,
): ScreenPoint => {
  const visual = previewMirrored ? toMirroredPreviewPoint(point) : point
  return {
    x: visual.x * width,
    y: visual.y * height,
  }
}

export type ViewportSize = {
  width: number
  height: number
}

export const normalizedToCoverViewport = (
  point: NormalizedPoint,
  video: ViewportSize,
  viewport: ViewportSize,
  mirrored: boolean,
  activeMargin = 0,
  sensitivity = 1,
): ScreenPoint => {
  const visualX = mirrored ? 1 - point.x : point.x
  const visualY = point.y

  // Apply comfortable active reach margin & sensitivity around center (0.5, 0.5)
  const margin = Math.max(0, Math.min(0.25, activeMargin))
  const span = Math.max(0.4, 1 - margin * 2)
  const remappedX = (visualX - margin) / span
  const remappedY = (visualY - margin) / span
  const scaledX = Math.max(0, Math.min(1, 0.5 + (remappedX - 0.5) * sensitivity))
  const scaledY = Math.max(0, Math.min(1, 0.5 + (remappedY - 0.5) * sensitivity))

  if (!video.width || !video.height || !viewport.width || !viewport.height) {
    return { x: scaledX * viewport.width, y: scaledY * viewport.height }
  }
  const scale = Math.max(viewport.width / video.width, viewport.height / video.height)
  const renderedWidth = video.width * scale
  const renderedHeight = video.height * scale
  const offsetX = (viewport.width - renderedWidth) / 2
  const offsetY = (viewport.height - renderedHeight) / 2
  return {
    x: Math.max(0, Math.min(viewport.width, offsetX + scaledX * renderedWidth)),
    y: Math.max(0, Math.min(viewport.height, offsetY + scaledY * renderedHeight)),
  }
}

export const clampPoint = (point: NormalizedPoint): NormalizedPoint => ({
  x: Math.max(0, Math.min(1, point.x)),
  y: Math.max(0, Math.min(1, point.y)),
})
