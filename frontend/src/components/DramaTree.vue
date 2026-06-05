<template>
  <div class="drama-tree" ref="treeContainer">
    <svg :width="svgWidth" :height="svgHeight" class="tree-svg">
      <defs>
        <marker
          id="arrowhead"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="rgba(255,255,255,0.3)" />
        </marker>
        <marker
          id="arrowhead-active"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="#6bcb77" />
        </marker>
      </defs>

      <g class="branches">
        <line
          v-for="(branch, index) in positionedBranches"
          :key="'branch-' + index"
          :x1="branch.sourceX"
          :y1="branch.sourceY"
          :x2="branch.targetX"
          :y2="branch.targetY"
          :stroke="branch.isWatched ? '#6bcb77' : 'rgba(255,255,255,0.2)'"
          :stroke-width="branch.isWatched ? 3 : 2"
          :marker-end="branch.isWatched ? 'url(#arrowhead-active)' : 'url(#arrowhead)'"
        />
      </g>

      <g class="nodes">
        <g
          v-for="node in positionedNodes"
          :key="node.id"
          :transform="`translate(${node.x}, ${node.y})`"
          class="node-group"
          @click="handleNodeClick(node)"
        >
          <circle
            :r="node.radius"
            :fill="getNodeFill(node)"
            :stroke="getNodeStroke(node)"
            :stroke-width="node.isCurrent ? 4 : 2"
            class="node-circle"
            :class="{ 
              current: node.isCurrent, 
              watched: node.isWatched,
              ending: node.isEnding
            }"
          />
          
          <text
            class="node-label"
            :y="node.radius + 18"
            text-anchor="middle"
            :fill="node.isCurrent || node.isWatched ? '#fff' : 'rgba(255,255,255,0.5)'"
          >
            {{ node.title.length > 12 ? node.title.slice(0, 12) + '...' : node.title }}
          </text>

          <text
            class="node-id"
            :y="-(node.radius + 8)"
            text-anchor="middle"
            fill="rgba(255,255,255,0.4)"
            font-size="10"
          >
            {{ node.id }}
          </text>

          <text
            v-if="node.isEnding"
            class="node-badge"
            :y="node.radius + 34"
            text-anchor="middle"
            fill="#ffd93d"
            font-size="10"
          >
            🎬 结局
          </text>
        </g>
      </g>

      <g class="branch-labels">
        <g
          v-for="(branch, index) in positionedBranches"
          :key="'label-' + index"
          :transform="`translate(${branch.labelX}, ${branch.labelY})`"
        >
          <rect
            x="-50"
            y="-12"
            width="100"
            height="24"
            rx="12"
            fill="rgba(0,0,0,0.6)"
          />
          <text
            text-anchor="middle"
            y="5"
            :fill="branch.isWatched ? '#6bcb77' : 'rgba(255,255,255,0.5)'"
            font-size="11"
          >
            {{ branch.text }}
          </text>
        </g>
      </g>
    </svg>

    <div v-if="selectedNode" class="node-tooltip" :style="tooltipStyle">
      <h4>{{ selectedNode.title }}</h4>
      <p class="node-meta">时长: {{ selectedNode.video_duration }}秒</p>
      <p v-if="selectedNode.branch_label" class="node-meta">
        分支: {{ selectedNode.branch_label }}
      </p>
      <p class="node-status">
        状态: {{ getNodeStatusText(selectedNode) }}
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useDramaStore } from '../stores/drama'

const props = defineProps({
  nodes: { type: Array, required: true },
  branches: { type: Array, required: true },
  watchedNodes: { type: Array, default: () => [] }
})

const emit = defineEmits(['node-click'])

const store = useDramaStore()
const treeContainer = ref(null)
const selectedNode = ref(null)
const tooltipStyle = ref({})

const svgWidth = ref(900)
const svgHeight = ref(600)
const nodeRadius = 35

const treeStructure = computed(() => {
  const nodeMap = new Map()
  props.nodes.forEach(n => nodeMap.set(n.id, n))

  const levels = {}
  const visited = new Set()

  function getLevel(nodeId, level = 0) {
    if (visited.has(nodeId)) return levels[nodeId] || level
    visited.add(nodeId)
    
    const node = nodeMap.get(nodeId)
    if (!node) return level
    
    if (node.parent) {
      level = getLevel(node.parent, level) + 1
    }
    
    levels[nodeId] = level
    return level
  }

  props.nodes.forEach(n => getLevel(n.id))

  const levelNodes = {}
  Object.entries(levels).forEach(([id, level]) => {
    if (!levelNodes[level]) levelNodes[level] = []
    levelNodes[level].push(id)
  })

  return { nodeMap, levels, levelNodes }
})

const positionedNodes = computed(() => {
  const { levels, levelNodes, nodeMap } = treeStructure.value
  
  const maxLevel = Math.max(...Object.values(levels))
  const levelWidth = svgWidth.value / (maxLevel + 2)

  return props.nodes.map(node => {
    const level = levels[node.id] || 0
    const nodesInLevel = levelNodes[level] || []
    const nodeIndex = nodesInLevel.indexOf(node.id)
    const levelHeight = svgHeight.value / (nodesInLevel.length + 1)

    return {
      ...node,
      x: levelWidth * (level + 1),
      y: levelHeight * (nodeIndex + 1),
      radius: nodeRadius,
      isWatched: props.watchedNodes.includes(node.id) || store.currentNodeId === node.id,
      isCurrent: store.currentNodeId === node.id,
      isEnding: node.is_ending
    }
  })
})

const positionedBranches = computed(() => {
  const nodePosMap = new Map()
  positionedNodes.value.forEach(n => nodePosMap.set(n.id, n))

  return props.branches.map(branch => {
    const source = nodePosMap.get(branch.source)
    const target = nodePosMap.get(branch.target)
    
    if (!source || !target) return null

    const isWatched = props.watchedNodes.includes(branch.target)

    return {
      ...branch,
      sourceX: source.x + source.radius,
      sourceY: source.y,
      targetX: target.x - target.radius,
      targetY: target.y,
      labelX: (source.x + target.x) / 2,
      labelY: (source.y + target.y) / 2 - 15,
      isWatched
    }
  }).filter(Boolean)
})

function getNodeFill(node) {
  if (node.isCurrent) return '#e94560'
  if (node.isWatched) return '#6bcb77'
  if (node.isEnding) return '#ffd93d'
  return 'rgba(255, 255, 255, 0.1)'
}

function getNodeStroke(node) {
  if (node.isCurrent) return '#fff'
  if (node.isWatched) return '#6bcb77'
  if (node.isEnding) return '#ffd93d'
  return 'rgba(255, 255, 255, 0.3)'
}

function getNodeStatusText(node) {
  if (node.isCurrent) return '🟢 正在播放'
  if (node.isWatched) return '✅ 已观看'
  if (node.isEnding) return '🎬 结局节点'
  return '⏳ 未观看'
}

function handleNodeClick(node) {
  selectedNode.value = node
  tooltipStyle.value = {
    left: `${node.x + 60}px`,
    top: `${node.y - 30}px`
  }
  emit('node-click', node)
}

watch(() => props.nodes, () => {
  if (positionedNodes.value.length > 4) {
    svgWidth.value = Math.max(900, positionedNodes.value.length * 150)
  }
}, { deep: true })
</script>

<style scoped>
.drama-tree {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: auto;
}

.tree-svg {
  display: block;
  margin: 0 auto;
}

.node-group {
  cursor: pointer;
  transition: transform 0.2s ease;
}

.node-group:hover {
  transform: scale(1.1);
}

.node-circle.current {
  filter: drop-shadow(0 0 15px #e94560);
  animation: pulse 2s ease-in-out infinite;
}

.node-circle.watched {
  filter: drop-shadow(0 0 8px #6bcb77);
}

.node-circle.ending {
  filter: drop-shadow(0 0 8px #ffd93d);
}

@keyframes pulse {
  0%, 100% { filter: drop-shadow(0 0 15px #e94560); }
  50% { filter: drop-shadow(0 0 25px #e94560); }
}

.node-label {
  font-size: 11px;
  font-weight: 500;
}

.node-tooltip {
  position: absolute;
  padding: 15px;
  background: rgba(0, 0, 0, 0.9);
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
  z-index: 100;
  min-width: 180px;
  pointer-events: none;
}

.node-tooltip h4 {
  font-size: 14px;
  margin-bottom: 10px;
  color: #fff;
}

.node-meta {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  margin: 4px 0;
}

.node-status {
  font-size: 12px;
  color: #ffd93d;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
</style>
