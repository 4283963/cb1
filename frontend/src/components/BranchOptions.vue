<template>
  <div class="branch-options-overlay">
    <div class="options-container">
      <div class="options-header">
        <h3 class="options-title">🎬 选择你的命运</h3>
        <div class="countdown">
          <svg class="countdown-circle" viewBox="0 0 100 100">
            <circle class="countdown-bg" cx="50" cy="50" r="45" />
            <circle 
              class="countdown-progress" 
              cx="50" cy="50" r="45"
              :style="{ strokeDashoffset: strokeDashoffset }"
            />
          </svg>
          <span class="countdown-number">{{ countdown }}</span>
        </div>
      </div>

      <div class="options-list">
        <button
          v-for="(option, index) in options"
          :key="option.node_id"
          class="option-button"
          :class="{ popular: index === 0 }"
          @click="handleSelect(option.node_id)"
        >
          <span class="option-label">{{ String.fromCharCode(65 + index) }}</span>
          <span class="option-text">{{ option.branch_text }}</span>
          <div class="option-meta">
            <span class="meta-item">🔥 {{ option.popularity_score }}%</span>
            <span class="meta-item">📡 CDN: {{ (option.cdn_hit_rate * 100).toFixed(0) }}%</span>
          </div>
        </button>
      </div>

      <p class="hint-text">点击选项或等待倒计时结束自动选择</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  options: {
    type: Array,
    required: true
  },
  countdown: {
    type: Number,
    default: 10
  }
})

const emit = defineEmits(['select'])

const strokeDashoffset = computed(() => {
  const circumference = 2 * Math.PI * 45
  const progress = props.countdown / 10
  return circumference * (1 - progress)
})

function handleSelect(nodeId) {
  emit('select', nodeId)
}
</script>

<style scoped>
.branch-options-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: fadeIn 0.3s ease;
  z-index: 100;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.options-container {
  max-width: 600px;
  width: 90%;
  text-align: center;
}

.options-header {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  margin-bottom: 40px;
}

.options-title {
  font-size: 28px;
  font-weight: 700;
  background: linear-gradient(135deg, #e94560, #ffd93d);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.countdown {
  position: relative;
  width: 60px;
  height: 60px;
}

.countdown-circle {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.countdown-bg {
  fill: none;
  stroke: rgba(255,255,255,0.1);
  stroke-width: 6;
}

.countdown-progress {
  fill: none;
  stroke: #e94560;
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 283;
  transition: stroke-dashoffset 1s linear;
}

.countdown-number {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 20px;
  font-weight: 700;
  color: #fff;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 30px;
}

.option-button {
  position: relative;
  padding: 20px 30px;
  background: linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.05) 100%);
  border: 2px solid rgba(255,255,255,0.1);
  border-radius: 16px;
  color: #fff;
  font-size: 18px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
  text-align: left;
  overflow: hidden;
}

.option-button::before {
  content: '';
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
  transition: left 0.5s;
}

.option-button:hover::before {
  left: 100%;
}

.option-button:hover {
  transform: translateX(10px);
  border-color: #e94560;
  background: linear-gradient(135deg, rgba(233,69,96,0.2) 0%, rgba(233,69,96,0.05) 100%);
}

.option-button.popular {
  border-color: rgba(255,217,61,0.5);
}

.option-button.popular:hover {
  border-color: #ffd93d;
}

.option-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: #e94560;
  border-radius: 50%;
  font-weight: 700;
  margin-right: 15px;
}

.option-text {
  flex: 1;
}

.option-meta {
  display: flex;
  gap: 15px;
  margin-top: 10px;
  padding-left: 51px;
}

.meta-item {
  font-size: 12px;
  color: rgba(255,255,255,0.5);
}

.hint-text {
  font-size: 14px;
  color: rgba(255,255,255,0.4);
}
</style>
