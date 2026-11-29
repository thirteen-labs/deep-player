import { Pressable, type PressableProps } from 'react-native';

import { useMotionEnabled } from '@/features/settings/hooks/use-motion';

export type PressableScaleProps = PressableProps & {
  /** Scale applied while pressed. Defaults to 0.97. */
  scale?: number;
  /** Opacity applied while pressed. Defaults to 0.75. */
  feedbackOpacity?: number;
};

/** A Pressable with consistent press feedback across the app. */
export function PressableScale({
  style,
  scale = 0.97,
  feedbackOpacity = 0.75,
  ...rest
}: PressableScaleProps) {
  const motionEnabled = useMotionEnabled();

  return (
    <Pressable
      {...rest}
      style={(state) => {
        const resolved = typeof style === 'function' ? style(state) : style;
        return [
          resolved,
          state.pressed && {
            opacity: feedbackOpacity,
            ...(motionEnabled ? { transform: [{ scale }] } : null),
          },
        ];
      }}
    />
  );
}
