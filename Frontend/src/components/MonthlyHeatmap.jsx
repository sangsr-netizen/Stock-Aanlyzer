import * as d3 from 'd3'
import { useChart, pct } from '../useChart'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function MonthlyHeatmap({ monthly }) {
  const { wrapRef, svgRef } = useChart((svg, width) => {
    const years = [...new Set(monthly.map((d) => d.month.slice(0, 4)))]
    const m = { top: 22, right: 8, bottom: 4, left: 44 }
    const cell = Math.max(24, (width - m.left - m.right) / 12)
    const ch = 34
    const height = m.top + years.length * ch + m.bottom
    const s = d3.select(svg).attr('width', width).attr('height', height)
    s.selectAll('*').remove()
    const max = d3.max(monthly, (d) => Math.abs(d.return))
    const color = d3.scaleDiverging(d3.interpolateRdYlGn).domain([-max, 0, max])

    MONTHS.forEach((mn, i) => s.append('text').attr('x', m.left + i * cell + cell / 2).attr('y', 14)
      .attr('text-anchor', 'middle').attr('fill', '#94a3b8').attr('font-size', 11).text(mn))
    years.forEach((yr, i) => s.append('text').attr('x', m.left - 8).attr('y', m.top + i * ch + ch / 2 + 4)
      .attr('text-anchor', 'end').attr('fill', '#94a3b8').attr('font-size', 11).text(yr))

    const g = s.selectAll('g.c').data(monthly).join('g').attr('class', 'c')
    g.append('rect')
      .attr('x', (d) => m.left + (+d.month.slice(5) - 1) * cell + 1)
      .attr('y', (d) => m.top + years.indexOf(d.month.slice(0, 4)) * ch + 1)
      .attr('width', cell - 2).attr('height', ch - 2).attr('rx', 3).attr('fill', (d) => color(d.return))
    g.append('text')
      .attr('x', (d) => m.left + (+d.month.slice(5) - 1) * cell + cell / 2)
      .attr('y', (d) => m.top + years.indexOf(d.month.slice(0, 4)) * ch + ch / 2 + 4)
      .attr('text-anchor', 'middle').attr('font-size', 10).attr('fill', '#0f172a').text((d) => (d.return * 100).toFixed(0))
    g.append('title').text((d) => `${d.month}: ${pct(d.return)}`)
  }, [monthly])
  return <div ref={wrapRef} className="chart-wrap"><svg ref={svgRef} /></div>
}
