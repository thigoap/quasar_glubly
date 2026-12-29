<script setup lang="ts">
import { computed } from 'vue';
import { getProgress } from '@/domain/hydration';
import { t } from '@/i18n';
import { formatMlValue } from '@/utils/format';

const props = defineProps<{
  totalMl: number;
  goalMl: number;
}>();

const RADIUS = 102;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = 120;
const WATER_RADIUS = 86;

const progress = computed(() => getProgress(props.totalMl, props.goalMl));
const dashOffset = computed(() => CIRCUMFERENCE * (1 - progress.value));
const percent = computed(() => Math.round(progress.value * 100));
const reached = computed(() => progress.value >= 1);
const waterSurfaceY = computed(() => CENTER + WATER_RADIUS - progress.value * WATER_RADIUS * 2);

const ariaValueText = computed(
  () =>
    `${formatMlValue(props.totalMl)} ml ${t('home.of_goal', { goal: formatMlValue(props.goalMl) })}, ${percent.value}%`,
);
</script>

<template>
  <div
    class="water-progress"
    role="progressbar"
    :aria-label="t('home.progress_label')"
    aria-valuemin="0"
    :aria-valuemax="goalMl"
    :aria-valuenow="Math.min(totalMl, goalMl)"
    :aria-valuetext="ariaValueText"
  >
    <svg class="water-progress__svg" viewBox="0 0 240 240" aria-hidden="true">
      <defs>
        <linearGradient
          id="glubly-ring-gradient"
          x1="18"
          y1="18"
          x2="222"
          y2="222"
          gradientUnits="userSpaceOnUse"
        >
          <stop stop-color="#38BDF8" />
          <stop offset="1" stop-color="#0A74C4" />
        </linearGradient>
        <linearGradient
          id="glubly-water-gradient"
          x1="120"
          y1="30"
          x2="120"
          y2="210"
          gradientUnits="userSpaceOnUse"
        >
          <stop stop-color="#7DD3FC" stop-opacity="0.55" />
          <stop offset="1" stop-color="#0A74C4" stop-opacity="0.75" />
        </linearGradient>
        <clipPath id="glubly-water-clip">
          <circle :cx="CENTER" :cy="CENTER" :r="WATER_RADIUS" />
        </clipPath>
      </defs>

      <circle
        :cx="CENTER"
        :cy="CENTER"
        :r="RADIUS"
        class="water-progress__track"
        fill="none"
        stroke-width="14"
      />
      <circle
        :cx="CENTER"
        :cy="CENTER"
        :r="RADIUS"
        class="water-progress__ring"
        fill="none"
        stroke="url(#glubly-ring-gradient)"
        stroke-width="14"
        stroke-linecap="round"
        :stroke-dasharray="CIRCUMFERENCE"
        :stroke-dashoffset="dashOffset"
        transform="rotate(-90 120 120)"
      />

      <g clip-path="url(#glubly-water-clip)">
        <rect
          x="20"
          :y="waterSurfaceY"
          width="200"
          height="220"
          fill="url(#glubly-water-gradient)"
          class="water-progress__fill"
        />
        <g
          v-if="progress > 0"
          class="water-progress__wave-group"
          :transform="`translate(0 ${waterSurfaceY})`"
        >
          <path
            class="water-progress__wave"
            d="M-120 0 Q -90 -7 -60 0 T 0 0 T 60 0 T 120 0 T 180 0 T 240 0 T 300 0 T 360 0 V 10 H -120 Z"
            fill="rgba(56, 189, 248, 0.55)"
          />
          <path
            class="water-progress__wave water-progress__wave--slow"
            d="M-120 2 Q -90 7 -60 2 T 0 2 T 60 2 T 120 2 T 180 2 T 240 2 T 300 2 T 360 2 V 12 H -120 Z"
            fill="rgba(14, 165, 233, 0.35)"
          />
        </g>
      </g>
    </svg>

    <div class="water-progress__center">
      <div class="water-progress__value">
        <span class="water-progress__number">{{ formatMlValue(totalMl) }}</span>
        <span class="water-progress__unit">ml</span>
      </div>
      <div class="water-progress__goal">
        {{ t('home.of_goal', { goal: formatMlValue(goalMl) }) }}
      </div>
      <div class="water-progress__percent" :class="{ 'water-progress__percent--done': reached }">
        <q-icon v-if="reached" name="check_circle" size="16px" />
        <span>{{ percent }}%</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.water-progress {
  position: relative;
  width: min(240px, 68vw);
  aspect-ratio: 1;
  margin: 0 auto;
}

.water-progress__svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
}

.water-progress__track {
  stroke: rgba(110, 190, 240, 0.22);
}

.water-progress__ring {
  transition: stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}

.water-progress__fill {
  transition: y 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}

.water-progress__wave-group {
  transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}

.water-progress__wave {
  animation: glubly-wave 5s linear infinite;
}

.water-progress__wave--slow {
  animation-duration: 8s;
  animation-direction: reverse;
}

.water-progress__center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 2px;
  pointer-events: none;
}

.water-progress__value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.water-progress__number {
  font-size: clamp(1.9rem, 8vw, 2.35rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.water-progress__unit {
  font-size: 0.95rem;
  font-weight: 600;
  opacity: 0.75;
}

.water-progress__goal {
  font-size: 0.82rem;
  opacity: 0.72;
}

.water-progress__percent {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 700;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
}

.water-progress__percent--done {
  color: var(--glubly-success);
  background: var(--glubly-success-soft);
}

@keyframes glubly-wave {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(240px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .water-progress__wave {
    animation: none;
  }
  .water-progress__ring,
  .water-progress__fill,
  .water-progress__wave-group {
    transition: none;
  }
}
</style>
