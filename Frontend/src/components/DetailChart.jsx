import * as d3 from 'd3'
import { useChart } from '../useChart'

// Price area chart with 50-day moving average for one stock.
export default function DetailChart({ history, color }) {
  const { wrapRef, svgRef } = useChart((svg, width) => {
    const height = 300, m = { top: 12, right: 16, bottom: 28, left: 56 }
    const s = d3.select(svg).attr('width', width).attr('height', height)
    s.selectAll('*').remove()
    const pts = history.map((p) => ({ date: new Date(p.date), close: p.close }))
    const ma = pts.map((p, i) => i < 49 ? null : { date: p.date, v: d3.mean(pts.slice(i - 49, i + 1), (q) => q.close) }).filter(Boolean)

    const x = d3.scaleTime().domain(d3.extent(pts, (d) => d.date)).range([m.left, width - m.right])
    const y = d3.scaleLinear().domain([d3.min(pts, (d) => d.close) * 0.95, d3.max(pts, (d) => d.close) * 1.03]).range([height - m.bottom, m.top])

    s.append('g').attr('class', 'grid').attr('transform', `translate(${m.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(width - m.left - m.right)).tickFormat(''))
    s.append('g').attr('class', 'axis').attr('transform', `translate(0,${height - m.bottom})`).call(d3.axisBottom(x).ticks(width < 600 ? 4 : 8))
    s.append('g').attr('class', 'axis').attr('transform', `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((d) => `$${d}`))

    s.append('path').datum(pts).attr('fill', color).attr('opacity', 0.15)
      .attr('d', d3.area().x((d) => x(d.date)).y0(height - m.bottom).y1((d) => y(d.close)))
    s.append('path').datum(pts).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 1.8)
      .attr('d', d3.line().x((d) => x(d.date)).y((d) => y(d.close)))
    s.append('path').datum(ma).attr('fill', 'none').attr('stroke', '#fbbf24').attr('stroke-width', 1.5).attr('stroke-dasharray', '4 3')
      .attr('d', d3.line().x((d) => x(d.date)).y((d) => y(d.v)))
    s.append('text').attr('x', m.left + 8).attr('y', m.top + 12).attr('fill', '#fbbf24').attr('font-size', 11).text('--- 50-day average')

    const focus = s.append('g').style('display', 'none')
    focus.append('circle').attr('r', 4).attr('fill', color)
    const tip = d3.select(wrapRef.current).select('.tooltip')
    s.append('rect').attr('x', m.left).attr('y', m.top).attr('width', width - m.left - m.right)
      .attr('height', height - m.top - m.bottom).attr('fill', 'transparent')
      .on('mousemove', (e) => {
        const i = d3.bisector((d) => d.date).center(pts, x.invert(d3.pointer(e)[0]))
        const p = pts[i]
        focus.style('display', null).attr('transform', `translate(${x(p.date)},${y(p.close)})`)
        tip.style('display', 'block').style('left', `${Math.min(x(p.date) + 12, width - 130)}px`).style('top', '10px')
          .html(`<b>${d3.timeFormat('%b %d, %Y')(p.date)}</b><div>$${p.close.toFixed(2)}</div>`)
      })
      .on('mouseleave', () => { focus.style('display', 'none'); tip.style('display', 'none') })
  }, [history, color])
  return <div ref={wrapRef} className="chart-wrap"><svg ref={svgRef} /><div className="tooltip" /></div>
}
