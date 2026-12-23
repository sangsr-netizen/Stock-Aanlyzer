import * as d3 from 'd3'
import { useChart, COLORS, pct } from '../useChart'

// Growth of every top stock, normalised to % change since start of the 2-year window.
export default function ComparisonChart({ series, selected, onSelect }) {
  const { wrapRef, svgRef } = useChart((svg, width) => {
    const height = 380, m = { top: 16, right: 56, bottom: 28, left: 56 }
    const s = d3.select(svg).attr('width', width).attr('height', height)
    s.selectAll('*').remove()

    const data = series.map((x) => {
      const base = x.history[0].close
      return { symbol: x.symbol, pts: x.history.map((p) => ({ date: new Date(p.date), v: p.close / base - 1 })) }
    })
    const x = d3.scaleTime()
      .domain(d3.extent(data[0].pts, (d) => d.date)).range([m.left, width - m.right])
    const y = d3.scaleLinear()
      .domain([d3.min(data, (d) => d3.min(d.pts, (p) => p.v)), d3.max(data, (d) => d3.max(d.pts, (p) => p.v))])
      .nice().range([height - m.bottom, m.top])

    s.append('g').attr('class', 'grid').attr('transform', `translate(${m.left},0)`)
      .call(d3.axisLeft(y).ticks(6).tickSize(-(width - m.left - m.right)).tickFormat(''))
    s.append('g').attr('class', 'axis').attr('transform', `translate(0,${height - m.bottom})`)
      .call(d3.axisBottom(x).ticks(width < 600 ? 4 : 8))
    s.append('g').attr('class', 'axis').attr('transform', `translate(${m.left},0)`)
      .call(d3.axisLeft(y).ticks(6).tickFormat((d) => `${(d * 100).toFixed(0)}%`))

    const line = d3.line().x((d) => x(d.date)).y((d) => y(d.v))
    s.append('g').selectAll('path').data(data).join('path')
      .attr('fill', 'none')
      .attr('stroke', (d) => COLORS[series.findIndex((q) => q.symbol === d.symbol)])
      .attr('stroke-width', (d) => (d.symbol === selected ? 3 : 1.4))
      .attr('opacity', (d) => (d.symbol === selected ? 1 : 0.45))
      .attr('d', (d) => line(d.pts))
      .style('cursor', 'pointer')
      .on('click', (_, d) => onSelect(d.symbol))

    // end labels
    s.append('g').selectAll('text').data(data).join('text')
      .attr('x', width - m.right + 4)
      .attr('y', (d) => y(d.pts.at(-1).v) + 4)
      .attr('font-size', 11).attr('fill', '#cbd5e1').text((d) => d.symbol)

    // hover crosshair + tooltip
    const focus = s.append('line').attr('stroke', '#64748b').attr('y1', m.top).attr('y2', height - m.bottom).style('display', 'none')
    const tip = d3.select(wrapRef.current).select('.tooltip')
    s.append('rect').attr('x', m.left).attr('y', m.top)
      .attr('width', width - m.left - m.right).attr('height', height - m.top - m.bottom)
      .attr('fill', 'transparent')
      .on('mousemove', (e) => {
        const [mx] = d3.pointer(e)
        const i = d3.bisector((d) => d.date).center(data[0].pts, x.invert(mx))
        const date = data[0].pts[i].date
        focus.style('display', null).attr('x1', x(date)).attr('x2', x(date))
        const rows = data.map((d) => ({ symbol: d.symbol, v: d.pts[i].v })).sort((a, b) => b.v - a.v)
        tip.style('display', 'block')
          .style('left', `${Math.min(x(date) + 12, width - 150)}px`).style('top', '10px')
          .html(`<b>${d3.timeFormat('%b %d, %Y')(date)}</b>` + rows.map((r) =>
            `<div><span style="color:${COLORS[series.findIndex((q) => q.symbol === r.symbol)]}">●</span> ${r.symbol} ${pct(r.v, 0)}</div>`).join(''))
      })
      .on('mouseleave', () => { focus.style('display', 'none'); tip.style('display', 'none') })
  }, [series, selected])

  return (
    <div ref={wrapRef} className="chart-wrap">
      <svg ref={svgRef} />
      <div className="tooltip" />
    </div>
  )
}
