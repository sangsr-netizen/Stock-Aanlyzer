import * as d3 from 'd3'
import { useChart, COLORS } from '../useChart'

// Annualised volatility (risk) vs CAGR (return). Top-left = better risk-adjusted.
export default function RiskReturn({ stocks, selected, onSelect }) {
  const { wrapRef, svgRef } = useChart((svg, width) => {
    const height = 300, m = { top: 16, right: 20, bottom: 40, left: 52 }
    const s = d3.select(svg).attr('width', width).attr('height', height)
    s.selectAll('*').remove()
    const x = d3.scaleLinear().domain([0, d3.max(stocks, (d) => d.volatility) * 1.15]).range([m.left, width - m.right])
    const y = d3.scaleLinear().domain([0, d3.max(stocks, (d) => d.cagr) * 1.15]).range([height - m.bottom, m.top])
    s.append('g').attr('class', 'grid').attr('transform', `translate(${m.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(width - m.left - m.right)).tickFormat(''))
    s.append('g').attr('class', 'axis').attr('transform', `translate(0,${height - m.bottom})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat((d) => `${(d * 100).toFixed(0)}%`))
    s.append('g').attr('class', 'axis').attr('transform', `translate(${m.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${(d * 100).toFixed(0)}%`))
    s.append('text').attr('x', (width + m.left) / 2).attr('y', height - 6).attr('text-anchor', 'middle')
      .attr('fill', '#94a3b8').attr('font-size', 11).text('Volatility (annualised)')
    s.append('text').attr('transform', 'rotate(-90)').attr('x', -height / 2).attr('y', 14).attr('text-anchor', 'middle')
      .attr('fill', '#94a3b8').attr('font-size', 11).text('Annual return (CAGR)')

    const g = s.selectAll('g.pt').data(stocks).join('g').attr('class', 'pt').style('cursor', 'pointer')
      .on('click', (_, d) => onSelect(d.symbol))
    g.append('circle').attr('cx', (d) => x(d.volatility)).attr('cy', (d) => y(d.cagr))
      .attr('r', (d) => (d.symbol === selected ? 10 : 7)).attr('fill', (d, i) => COLORS[i])
      .attr('stroke', (d) => (d.symbol === selected ? '#fff' : 'none')).attr('stroke-width', 2).attr('opacity', 0.9)
    g.append('text').attr('x', (d) => x(d.volatility) + 11).attr('y', (d) => y(d.cagr) + 4)
      .attr('fill', '#cbd5e1').attr('font-size', 11).text((d) => d.symbol)
  }, [stocks, selected])
  return <div ref={wrapRef} className="chart-wrap"><svg ref={svgRef} /></div>
}
