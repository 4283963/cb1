import { createRouter, createWebHistory } from 'vue-router'
import PlayerView from '../views/PlayerView.vue'
import TreeView from '../views/TreeView.vue'

const routes = [
  {
    path: '/',
    redirect: '/play/spy_story_001'
  },
  {
    path: '/play/:dramaId',
    name: 'Player',
    component: PlayerView
  },
  {
    path: '/tree/:dramaId',
    name: 'DramaTree',
    component: TreeView
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
