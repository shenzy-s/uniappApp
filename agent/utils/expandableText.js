import { ref } from 'vue'

export const activeExpandableTextId = ref('')

let nextExpandableTextId = 0

export function createExpandableTextId() {
  nextExpandableTextId += 1
  return `agent-expandable-text-${nextExpandableTextId}`
}

export function collapseExpandableText() {
  activeExpandableTextId.value = ''
}
