import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useDramaStore = defineStore('drama', () => {
  const currentDramaId = ref('spy_story_001')
  const currentNodeId = ref('start')
  const currentNode = ref(null)
  const userId = ref('user_' + Math.random().toString(36).substr(2, 9))
  const nextOptions = ref([])
  const watchHistory = ref([])
  const isLoading = ref(false)
  const showOptions = ref(false)
  const preloadedVideos = ref(new Map())
  const dramaTree = ref(null)

  const watchedNodeIds = computed(() => {
    return watchHistory.value.map(h => h.current_node_id)
  })

  async function fetchNextOptions() {
    isLoading.value = true
    try {
      const response = await fetch('/api/v1/drama/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          drama_id: currentDramaId.value,
          current_node_id: currentNodeId.value,
          user_id: userId.value,
          region: 'cn-east'
        })
      })
      const data = await response.json()
      nextOptions.value = data.next_options || []
      return data
    } catch (error) {
      console.error('Failed to fetch options:', error)
      return null
    } finally {
      isLoading.value = false
    }
  }

  async function selectBranch(nodeId) {
    try {
      const response = await fetch('/api/v1/drama/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          drama_id: currentDramaId.value,
          node_id: currentNodeId.value,
          user_id: userId.value,
          selected_branch: nodeId,
          region: 'cn-east'
        })
      })
      const data = await response.json()
      
      if (data.success && data.next_node) {
        watchHistory.value.push({
          current_node_id: currentNodeId.value,
          selected_branch: nodeId
        })
        currentNodeId.value = data.next_node.node_id
        currentNode.value = data.next_node
        showOptions.value = false
      }
      
      return data
    } catch (error) {
      console.error('Failed to select branch:', error)
      return null
    }
  }

  async function fetchDramaTree() {
    try {
      const response = await fetch(`/api/v1/drama/tree/${currentDramaId.value}`)
      dramaTree.value = await response.json()
      return dramaTree.value
    } catch (error) {
      console.error('Failed to fetch drama tree:', error)
      return null
    }
  }

  async function fetchWatchHistory() {
    try {
      const response = await fetch(
        `/api/v1/drama/history?drama_id=${currentDramaId.value}&user_id=${userId.value}`
      )
      const data = await response.json()
      watchHistory.value = data.history || []
    } catch (error) {
      console.error('Failed to fetch history:', error)
    }
  }

  function preloadVideo(nodeId, videoUrl) {
    if (preloadedVideos.value.has(nodeId)) return
    
    const video = document.createElement('video')
    video.preload = 'auto'
    video.src = videoUrl
    video.style.display = 'none'
    document.body.appendChild(video)
    
    preloadedVideos.value.set(nodeId, {
      video,
      url: videoUrl,
      timestamp: Date.now()
    })
  }

  function getPreloadedVideo(nodeId) {
    return preloadedVideos.value.get(nodeId)
  }

  function cleanupOldPreloads(maxAge = 5 * 60 * 1000) {
    const now = Date.now()
    for (const [nodeId, data] of preloadedVideos.value) {
      if (now - data.timestamp > maxAge) {
        if (data.video && data.video.parentNode) {
          data.video.parentNode.removeChild(data.video)
        }
        preloadedVideos.value.delete(nodeId)
      }
    }
  }

  return {
    currentDramaId,
    currentNodeId,
    currentNode,
    userId,
    nextOptions,
    watchHistory,
    isLoading,
    showOptions,
    preloadedVideos,
    dramaTree,
    watchedNodeIds,
    fetchNextOptions,
    selectBranch,
    fetchDramaTree,
    fetchWatchHistory,
    preloadVideo,
    getPreloadedVideo,
    cleanupOldPreloads
  }
})
