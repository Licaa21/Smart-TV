// Render Quality: the canvas draws at this height (of the layout's 1080) and the TV scales it up. A weak TV graphics chip
// pays for every pixel, so 720p draws 2.25 times fewer than 1080p. Anything else than the three choices draws at 1080.
const HEIGHTS = { 1080: 1080, 900: 900, 720: 720 }

export const renderScaleFor = (quality) => (HEIGHTS[quality] || 1080) / 1080
