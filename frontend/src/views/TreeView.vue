<template>
  <div class="tree-view">
    <div class="nav-header">
      <h1 class="app-title">🌳 剧情树状图</h1>
      <div class="nav-links">
        <router-link :to="`/play/${dramaId}`" class="nav-link">
          🎬 返回播放
        </router-link>
      </div>
    </div>

    <div class="tree-container">
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <span>加载剧情树中...</span>
      </div>
      
      <DramaTree 
        v-else
        :nodes="dramaTree.nodes"
        :branches="dramaTree.branches"
        :watched-nodes="watchedNodeIds"
      />
    </div>

    <div class="legend-panel">
      <h3 class="legend-title">图例</h3>
      <div class="legend-items">
        <div class="legend-item">
          <span class="legend-dot current"></span>
          <span>当前节点</span>
        </div>
        <div class="legend-item">
          <span class="legend-dot watched"></span>
          <span>已观看</span>
        </div>
        <div class="legend-item">
          <span class="legend-dot available"></span>
          <span>可观看</span>
        </div>
        <div class="legend-item">
          <span class="legend-dot ending"></span>
          <span>结局节点</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useDramaStore } from '../stores/drama'
import DramaTree from '../components/DramaTree.vue'

const route = useRoute()
const store = useDramaStore()

const loading = ref(true)
const dramaId = computed(() => route.params.dramaId || 'spy_story_001')
const dramaTree = computed(() => store.dramaTree || { nodes: [], branches: [] })
const watchedNodeIds = computed(() => store.watchedNodeIds)

onMounted(async () => {
  await store.fetchDramaTree()
  await store.fetchWatchHistory()
  loading.value = false
})
</script>

<style scoped>
.tree-view {
  width: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.nav-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 30px;
  background: rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.app-title {
  font-size: 20px;
  font-weight: 700;
  background: linear-gradient(135deg, #e94560, #ffd93d);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.nav-links {
  display: flex;
  gap: 15px;
}

.nav-link {
  padding: 8px 16px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  color: #fff;
  text-decoration: none;
  font-size: 14px;
  transition: all 0.3s ease;
}

.nav-link:hover {
  background: rgba(233, 69, 96, 0.3);
  transform: translateY(-2px);
}

.tree-container {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  overflow: auto;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
  color: rgba(255, 255, 255, 0.6);
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(255, 255, 255, 0.2);
  border-top-color: #e94560;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.legend-panel {
  position: fixed;
  right: 30px;
  top: 50%;
  transform: translateY(-50%);
  padding: 20px;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(10px);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.legend-title {
  font-size: 14px;
  margin-bottom: 15px;
  color: #ffd93d;
}

.legend-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.7);
}

.legend-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}

.legend-dot.current {
  background: #e94560;
  box-shadow: 0 0 10px #e94560;
}

.legend-dot.watched {
  background: #6bcb77;
}

.legend-dot.available {
  background: rgba(255, 255, 255, 0.3);
}

.legend-dot.ending {
  background: #ffd93d;
}
</style>
