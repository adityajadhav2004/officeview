import { ref } from 'vue';

/** Zen mode: hide every widget and the app chrome so only the 3D office remains. */
export const zen = ref(false);
export const toggleZen = (on = !zen.value) => (zen.value = on);
