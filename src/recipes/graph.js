import { graphKitAdapter } from 'document-kit/diagrams'
import {printPages} from '@ahzs645/graph-kit/print'
import { readFigure, renderChartSvg } from '@ahzs645/graph-kit/report'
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
  function styled(source) {
    const chart = readFigure(source)
    if (chart.kind === 'xy' || chart.kind === 'distribution') {
      chart.options.axisColor ??= colours.ink
      chart.series.forEach((series, i) => { series.color ??= palette[i % palette.length] })
    }
    return chart
  }
  return {
    palette,
    render: source => renderChartSvg(styled(source), face),
    pages: source => printPages(styled(source), face),
  }
}

export function brandGraphAdapter(ctx) {
  return graphKitAdapter(brandChartRenderer(ctx).render)
}
