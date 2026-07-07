<template>
  <view class="echarts-view" :option="option" :change:option="echartsModule.updateChart">
    <view :id="chartId" class="echarts-dom"></view>
  </view>
</template>

<script>
export default {
  name: 'EchartsView',
  props: {
    option: {
      type: Object,
      default: () => ({}),
    },
    chartId: {
      type: String,
      default: 'echarts-view',
    },
  },
}
</script>

<script module="echartsModule" lang="renderjs">
import * as echarts from 'echarts'

export default {
  data() {
    return {
      chart: null,
      resizeObserver: null,
    }
  },
  mounted() {
    this.$nextTick(() => {
      this.initChart()
      this.updateChart(this.option)
    })
  },
  beforeDestroy() {
    this.disposeChart()
  },
  methods: {
    initChart() {
      const el = this.$el.querySelector('.echarts-dom')
      if (!el || this.chart) return
      this.chart = echarts.init(el, null, { renderer: 'canvas' })
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          this.chart && this.chart.resize()
        })
        this.resizeObserver.observe(el)
      }
      setTimeout(() => {
        this.chart && this.chart.resize()
      }, 80)
    },
    updateChart(option) {
      this.$nextTick(() => {
        this.initChart()
        if (!this.chart || !option) return
        this.chart.setOption(option, true)
        setTimeout(() => {
          this.chart && this.chart.resize()
        }, 40)
      })
    },
    disposeChart() {
      if (this.resizeObserver) {
        this.resizeObserver.disconnect()
        this.resizeObserver = null
      }
      if (this.chart) {
        this.chart.dispose()
        this.chart = null
      }
    },
  },
}
</script>

<style scoped>
.echarts-view {
  width: 100%;
  height: 360rpx;
}

.echarts-dom {
  width: 100%;
  height: 100%;
}
</style>
