import { graphKitAdapter } from 'document-kit/diagrams'
import { readChart, renderChartSvg } from '@ahzs645/graph-kit/report'
import { consumerProfile } from '../engine/consumer.js'

// Both the document editor and recipe writer outline the labels. An SVG opened
// by Word or an image rasterizer cannot use the host document's embedded fonts.
export function brandChartRenderer(ctx) {
  const { colours } = consumerProfile(ctx)
  const palette = [...new Set([colours.primary, colours.muted, colours.ink])]
  const face = {
    measure: (value, size) => ctx.fonts.width(value, 'body', size),
    outline: (value, size, x, y) => ctx.fonts.path(value, 'body', size, x, y),
  }
  function render(source) {
    const chart = readChart(source)
    chart.options.axisColor ??= colours.ink
    chart.series.forEach((series, i) => { series.color ??= palette[i % palette.length] })
    return renderChartSvg(chart, face)
  }
  return { render, palette }
}

export function brandGraphAdapter(ctx) {
  return graphKitAdapter(brandChartRenderer(ctx).render)
}
