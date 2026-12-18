import { reactive, watch } from 'vue'
import { cueSfx, loadPref, pref } from './catalog'

const defaults = cueSfx.defaults.cues
function loadSettings() {
  const settings = structuredClone(defaults)
  try {
    const stored = JSON.parse(loadPref('cues', '{}'))
    for (const [key, item] of Object.entries(settings)) {
      const saved = stored?.[key]
      if (typeof saved?.visible === 'boolean') item.visible = saved.visible
      if (item.sound !== null && typeof saved?.sound === 'boolean') item.sound = saved.sound
    }
  } catch {}
  return settings
}

export const cueSettings = reactive(loadSettings())
watch(cueSettings, () => pref('cues', JSON.stringify(cueSettings)))
export function resetCues() {
  Object.assign(cueSettings, structuredClone(defaults))
}
