import * as d3 from 'd3'
import { useChart, COLORS, pct } from '../useChart'

export default function RankingBars({ stocks, selected, onSelect }) {
  const { wrapRef, svgRef } = useChart((svg, width) => {
    const rowH = 32, m = { top: 6, right: 150, bottom: 6, left: 56 }
    const height = stocks.length * rowH + m.top + m.bottom
    const s = d3.select(svg).attr('width', width).attr('height', height)
    s.selectAll('*').remove()

    const y = d3.scaleBand().domain(stocks.map((d) => d.symbol)).range([m.top, height - m.bottom]).padding(0.25)
    const x = d3.scaleLinear().domain([0, d3.max(stocks, (d) => d.totalReturn)]).range([m.left, width - m.right])

    const g = s.selectAll('g.row').data(stocks).join('g').attr('class', 'row').style('cursor', 'pointer')
      .on('click', (_, d) => onSelect(d.symbol))
    g.append('text').attr('x', m.left - 8).attr('y', (d) => y(d.symbol) + y.bandwidth() / 2 + 4)
      .attr('text-anchor', 'end').attr('fill', '#e2e8f0').attr('font-size', 12).text((d) => d.symbol)
    g.append('rect').attr('x', m.left).attr('y', (d) => y(d.symbol)).attr('height', y.bandwidth()).attr('rx', 3)
      .attr('fill', (d, i) => COLORS[i]).attr('opacity', (d) => (d.symbol === selected ? 1 : 0.6))
      .attr('width', 0).transition().duration(700).attr('width', (d) => x(d.totalReturn) - m.left)
    g.append('text').attr('x', (d) => x(d.totalReturn) + 6).attr('y', (d) => y(d.symbol) + y.bandwidth() / 2 + 4)
      .attr('fill', '#e2e8f0').attr('font-size', 12).text((d) => `${pct(d.totalReturn, 0)}  ${d.sector}`)
  }, [stocks, selected])

  return <div ref={wrapRef} className="chart-wrap"><svg ref={svgRef} /></div>
}
