import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {localSyncDev} from './scripts/local-sync-dev'
export default defineConfig({plugins:[vue(),localSyncDev()],base:'./'})
