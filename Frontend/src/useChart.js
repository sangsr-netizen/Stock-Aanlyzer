import { useEffect, useRef, useState } from 'react'

// Tracks container width and calls draw(svgEl, width) whenever deps or width change.
export function useChart(draw, deps) {
  const wrapRef = useRef(null)
  const svgRef = useRef(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = wrapRef.current
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (width > 0) draw(svgRef.current, width)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, ...deps])

  return { wrapRef, svgRef }
}

export const COLORS = [
  '#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f',
  '#edc948', '#b07aa1', '#ff9da7', '#9c755f', '#bab0ac',
]
export const pct = (v, d = 1) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(d)}%`
