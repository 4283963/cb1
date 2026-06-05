<template>
  <div class="player-view">
    <div class="nav-header">
      <h1 class="app-title">🎬 互动短剧</h1>
      <div class="nav-links">
        <router-link :to="`/tree/${dramaId}`" class="nav-link">
          🌳 剧情树
        </router-link>
      </div>
    </div>
    
    <div class="player-wrapper">
      <DramaPlayer />
    </div>

    <div class="history-panel" v-if="watchHistory.length > 0">
      <h3 class="panel-title">📜 观看历史</h3>
      <div class="history-list">
        <div 
          v-for="(item, index) in watchHistory" 
          :key="index"
          class="history-item"
        >
          <span class="step-number">{{ index + 1 }}</span>
          <span class="step-node">{{ item.current_node_id }}</span>
          <span class="step-arrow">→</span>
          <span class="step-branch" :class="{ pending: item.selected_branch === 'pending' }">
            {{ item.selected_branch === 'pending' ? '待选择' : item.selected_branch }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useDramaStore } from '../stores/drama'
import DramaPlayer from '../components/DramaPlayer.vue'

const route = useRoute()
const store = useDramaStore()

const dramaId = computed(() => route.params.dramaId || 'spy_story_001')
const watchHistory = computed(() => store.watchHistory)

onMounted(async () => {
  await store.fetchWatchHistory()
})
</script>

<style scoped>
.player-view {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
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

.player-wrapper {
  flex: 1;
  overflow: hidden;
}

.history-panel {
  position: fixed;
  left: 20px;
  top: 50%;
  transform: translateY(-50%);
  width: 220px;
  padding: 15px;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(10px);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.panel-title {
  font-size: 14px;
  margin-bottom: 12px;
  color: #ffd93d;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
}

.step-number {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  background: #e94560;
  border-radius: 50%;
  font-weight: 700;
  font-size: 10px;
}

.step-node {
  color: rgba(255, 255, 255, 0.7);
}

.step-arrow {
  color: rgba(255, 255, 255, 0.3);
}

.step-branch {
  color: #6bcb77;
  font-weight: 500;
}

.step-branch.pending {
  color: #ffd93d;
}
</style>
