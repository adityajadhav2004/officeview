import { onUnmounted, ref, watch, type MaybeRefOrGetter, toValue } from 'vue';

/** Animates a number toward its target (ease-out, ~600ms). Respects reduced motion. */
export function useCountUp(target: MaybeRefOrGetter<number>, duration = 600) {
  const value = ref(toValue(target));
  let raf = 0;
  const reduce =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  watch(
    () => toValue(target),
    (to) => {
      cancelAnimationFrame(raf);
      const from = value.value;
      if (reduce || from === to) return void (value.value = to);
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        value.value = from + (to - from) * (1 - Math.pow(1 - t, 3));
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    },
  );
  onUnmounted(() => cancelAnimationFrame(raf));
  return value;
}
