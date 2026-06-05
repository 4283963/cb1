<template>
  <div class="drama-player">
    <div class="video-container">
      <video
        ref="mainVideo"
        class="main-video"
        :poster="posterImage"
        @timeupdate="handleTimeUpdate"
        @loadedmetadata="handleLoadedMetadata"
        @ended="handleVideoEnded"
        @canplay="handleCanPlay"
      ></video>

      <div class="video-overlay">
        <div class="node-info">
          <span class="node-title">{{ currentNode?.title || '加载中...' }}</span>
          <span class="user-badge">用户: {{ userId }}</span>
        </div>

        <div v-if="isBuffering" class="buffering-indicator">
          <div class="spinner"></div>
          <span>缓冲中...</span>
        </div>
      </div>

      <div v-if="showControls" class="controls-bar">
        <div class="progress-bar" @click="seekVideo">
          <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
          <div class="decision-marker" :style="{ left: decisionPointPercent + '%' }" v-if="!isEnding">
            <div class="marker-dot"></div>
            <span class="marker-label">选择分支</span>
          </div>
        </div>
        <div class="controls-buttons">
          <button @click="togglePlay" class="control-btn">
            {{ isPlaying ? '⏸️' : '▶️' }}
          </button>
          <span class="time-display">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>
          <button @click="toggleMute" class="control-btn">
            {{ isMuted ? '🔇' : '🔊' }}
          </button>
        </div>
      </div>

      <BranchOptions
        v-if="showBranchOptions"
        :options="branchOptions"
        :countdown="optionCountdown"
        @select="handleBranchSelect"
      />
    </div>

    <div class="preload-status" v-if="preloadedBranches.size > 0">
      <span class="preload-title">🎬 预加载分支:</span>
      <span v-for="(status, nodeId) in preloadedBranches" :key="nodeId" class="preload-item"
        :class="{ loaded: status === 'loaded' }">
        {{ nodeId }}: {{ status === 'loaded' ? '✅ 就绪' : '⏳ 加载中' }}
      </span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useDramaStore } from '../stores/drama'
import { useRoute } from 'vue-router'
import BranchOptions from './BranchOptions.vue'
import Hls from 'hls.js'

const store = useDramaStore()
const route = useRoute()

const mainVideo = ref(null)
const hlsInstance = ref(null)
const isPlaying = ref(false)
const isMuted = ref(false)
const currentTime = ref(0)
const duration = ref(0)
const isBuffering = ref(false)
const showControls = ref(true)
const showBranchOptions = ref(false)
const branchOptions = ref([])
const optionCountdown = ref(10)
const preloadedBranches = ref(new Map())
const posterImage = ref('')

let countdownTimer = null
let controlsTimer = null

const userId = computed(() => store.userId)
const currentNode = computed(() => store.currentNode)
const isEnding = computed(() => store.currentNode?.is_ending || false)

const progressPercent = computed(() => {
  return duration.value > 0 ? (currentTime.value / duration.value) * 100 : 0
})

const decisionPointPercent = computed(() => {
  const decisionTime = store.currentNode?.decision_time || 0
  return duration.value > 0 ? (decisionTime / duration.value) * 100 : 0
})

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function loadVideo(videoUrl) {
  if (!mainVideo.value) return

  isBuffering.value = true

  if (hlsInstance.value) {
    hlsInstance.value.destroy()
  }

  if (Hls.isSupported()) {
    hlsInstance.value = new Hls({
      enableWorker: true,
      lowLatencyMode: true,
      maxBufferLength: 30,
      maxMaxBufferLength: 60
    })

    hlsInstance.value.loadSource(videoUrl)
    hlsInstance.value.attachMedia(mainVideo.value)

    hlsInstance.value.on(Hls.Events.MANIFEST_PARSED, () => {
      isBuffering.value = false
      if (isPlaying.value) {
        mainVideo.value.play().catch(() => {})
      }
    })

    hlsInstance.value.on(Hls.Events.ERROR, (event, data) => {
      console.error('HLS error:', data)
      if (data.fatal) {
        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR:
            hlsInstance.value.startLoad()
            break
          case Hls.ErrorTypes.MEDIA_ERROR:
            hlsInstance.value.recoverMediaError()
            break
          default:
            hlsInstance.value.destroy()
        }
      }
    })
  } else if (mainVideo.value.canPlayType('application/vnd.apple.mpegurl')) {
    mainVideo.value.src = videoUrl
  }
}

function preloadBranchVideos(options) {
  options.forEach((option, index) => {
    if (preloadedBranches.value.has(option.node_id)) return

    preloadedBranches.value.set(option.node_id, 'loading')
    store.preloadVideo(option.node_id, option.video_url)

    if (Hls.isSupported()) {
      const tempHls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        maxBufferLength: 10
      })

      tempHls.loadSource(option.video_url)
      const tempVideo = document.createElement('video')
      tempHls.attachMedia(tempVideo)

      tempHls.on(Hls.Events.LEVEL_LOADED, () => {
        preloadedBranches.value.set(option.node_id, 'loaded')
        console.log(`Branch ${option.node_id} preloaded successfully`)
      })
    }
  })
}

async function handleTimeUpdate() {
  if (!mainVideo.value) return
  currentTime.value = mainVideo.value.currentTime

  const decisionTime = store.currentNode?.decision_time || 0
  if (decisionTime > 0 && currentTime.value >= decisionTime && !showBranchOptions.value && !isEnding.value) {
    await showOptions()
  }
}

function handleLoadedMetadata() {
  duration.value = mainVideo.value.duration
}

function handleVideoEnded() {
  if (isEnding.value) {
    console.log('🎬 剧情已结束')
  }
}

function handleCanPlay() {
  isBuffering.value = false
}

async function showOptions() {
  mainVideo.value.pause()
  isPlaying.value = false

  const data = await store.fetchNextOptions()
  if (data && data.next_options) {
    branchOptions.value = data.next_options
    showBranchOptions.value = true
    optionCountdown.value = 10

    preloadBranchVideos(data.next_options)

    startCountdown()
  }
}

function startCountdown() {
  countdownTimer = setInterval(() => {
    optionCountdown.value--
    if (optionCountdown.value <= 0) {
      clearInterval(countdownTimer)
      if (branchOptions.value.length > 0) {
        handleBranchSelect(branchOptions.value[0].node_id)
      }
    }
  }, 1000)
}

async function handleBranchSelect(nodeId) {
  clearInterval(countdownTimer)
  showBranchOptions.value = false

  isBuffering.value = true

  const selectedOption = branchOptions.value.find(o => o.node_id === nodeId)
  
  await store.selectBranch(nodeId)
  
  if (selectedOption) {
    loadVideo(selectedOption.video_url)
    mainVideo.value.play().then(() => {
      isPlaying.value = true
    }).catch(() => {})
  }

  preloadedBranches.value.clear()
  store.cleanupOldPreloads()
}

function togglePlay() {
  if (!mainVideo.value) return
  if (isPlaying.value) {
    mainVideo.value.pause()
    isPlaying.value = false
  } else {
    mainVideo.value.play().then(() => {
      isPlaying.value = true
    }).catch(() => {})
  }
  resetControlsTimer()
}

function toggleMute() {
  if (!mainVideo.value) return
  mainVideo.value.muted = !mainVideo.value.muted
  isMuted.value = mainVideo.value.muted
  resetControlsTimer()
}

function seekVideo(event) {
  if (!mainVideo.value || !duration.value) return
  const rect = event.currentTarget.getBoundingClientRect()
  const percent = (event.clientX - rect.left) / rect.width
  mainVideo.value.currentTime = percent * duration.value
  resetControlsTimer()
}

function resetControlsTimer() {
  showControls.value = true
  clearTimeout(controlsTimer)
  controlsTimer = setTimeout(() => {
    if (isPlaying.value) {
      showControls.value = false
    }
  }, 3000)
}

async function initPlayer() {
  const dramaId = route.params.dramaId || 'spy_story_001'
  store.currentDramaId = dramaId

  if (!store.currentNode) {
    store.currentNode = {
      node_id: 'start',
      title: '故事开始 - 神秘的敲门声',
      video_url: 'https://cdn.example.com/videos/spy/start/playlist.m3u8',
      video_duration: 120,
      decision_time: 110,
      is_ending: false
    }
  }

  loadVideo(store.currentNode.video_url)
  
  await store.fetchWatchHistory()
}

watch(() => store.currentNode, (newNode) => {
  if (newNode && newNode.video_url && mainVideo.value) {
    loadVideo(newNode.video_url)
  }
}, { deep: true })

onMounted(() => {
  initPlayer()
})

onUnmounted(() => {
  if (hlsInstance.value) {
    hlsInstance.value.destroy()
  }
  clearInterval(countdownTimer)
  clearTimeout(controlsTimer)
})
</script>

<style scoped>
.drama-player {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #000;
}

.video-container {
  flex: 1;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.main-video {
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000;
}

.video-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.node-info {
  position: absolute;
  top: 20px;
  left: 20px;
  right: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
  background: linear-gradient(180deg, rgba(0,0,0,0.7) 0%, transparent 100%);
}

.node-title {
  font-size: 18px;
  font-weight: 600;
  color: #fff;
  text-shadow: 0 2px 4px rgba(0,0,0,0.5);
}

.user-badge {
  padding: 6px 12px;
  background: rgba(255,255,255,0.15);
  border-radius: 20px;
  font-size: 12px;
  backdrop-filter: blur(10px);
}

.buffering-indicator {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.spinner {
  width: 50px;
  height: 50px;
  border: 4px solid rgba(255,255,255,0.2);
  border-top-color: #e94560;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.controls-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 20px;
  background: linear-gradient(0deg, rgba(0,0,0,0.8) 0%, transparent 100%);
  transition: opacity 0.3s ease;
}

.progress-bar {
  width: 100%;
  height: 6px;
  background: rgba(255,255,255,0.2);
  border-radius: 3px;
  cursor: pointer;
  margin-bottom: 15px;
  position: relative;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #e94560, #ff6b6b);
  border-radius: 3px;
  transition: width 0.1s linear;
}

.decision-marker {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
}

.marker-dot {
  width: 14px;
  height: 14px;
  background: #ffd93d;
  border-radius: 50%;
  box-shadow: 0 0 10px #ffd93d;
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.2); opacity: 0.8; }
}

.marker-label {
  position: absolute;
  top: -25px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 10px;
  color: #ffd93d;
  white-space: nowrap;
}

.controls-buttons {
  display: flex;
  align-items: center;
  gap: 20px;
}

.control-btn {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  padding: 5px;
  transition: transform 0.2s;
}

.control-btn:hover {
  transform: scale(1.1);
}

.time-display {
  font-size: 14px;
  color: rgba(255,255,255,0.8);
  font-family: 'Courier New', monospace;
}

.preload-status {
  position: absolute;
  bottom: 80px;
  right: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 15px;
  background: rgba(0,0,0,0.6);
  border-radius: 8px;
  font-size: 12px;
  backdrop-filter: blur(10px);
}

.preload-title {
  color: rgba(255,255,255,0.6);
}

.preload-item {
  color: #ffd93d;
}

.preload-item.loaded {
  color: #6bcb77;
}
</style>
