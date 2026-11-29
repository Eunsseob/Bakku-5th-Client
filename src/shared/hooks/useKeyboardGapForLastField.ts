import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import {
  Keyboard,
  Platform,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from 'react-native';

const KEYBOARD_GAP = 50;

export function useKeyboardGapForLastField(
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>,
) {
  const [focused, setFocused] = useState(false);
  const [keyboardTop, setKeyboardTop] = useState(() => Keyboard.metrics()?.screenY);
  const [overlap, setOverlap] = useState(0);
  const active = focused && keyboardTop !== undefined;
  const fieldBottom = useRef(0);
  const viewportHeight = useRef(0);
  const scrollOffset = useRef(0);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardTop(event.endCoordinates.screenY);
    });
    const frameChange =
      Platform.OS === 'ios'
        ? Keyboard.addListener('keyboardDidChangeFrame', (event) => {
            if (Keyboard.isVisible()) setKeyboardTop(event.endCoordinates.screenY);
          })
        : undefined;
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardTop(undefined));
    return () => {
      show.remove();
      frameChange?.remove();
      hide.remove();
    };
  }, []);

  const adjustScroll = useCallback(() => {
    if (!focused || !fieldBottom.current || !viewportHeight.current) return;
    const scrollView = scrollRef.current;
    if (!scrollView) return;

    const revealField = (coveredHeight: number) => {
      const targetOffset =
        fieldBottom.current + KEYBOARD_GAP + coveredHeight - viewportHeight.current;
      if (targetOffset > scrollOffset.current + 0.5) {
        scrollView.scrollTo({ y: targetOffset, animated: false });
      }
    };

    if (keyboardTop === undefined) {
      revealField(0);
      return;
    }

    scrollView.getNativeScrollRef()?.measureInWindow((_x, y, _width, height) => {
      if (!height) return;
      const coveredHeight = Math.max(0, Math.ceil(y + height - keyboardTop));
      if (coveredHeight !== overlap) setOverlap(coveredHeight);
      else revealField(coveredHeight);
    });
  }, [focused, keyboardTop, overlap, scrollRef]);

  useEffect(() => {
    const frame = requestAnimationFrame(adjustScroll);
    return () => cancelAnimationFrame(frame);
  }, [adjustScroll]);

  return {
    active,
    paddingBottom: focused ? KEYBOARD_GAP + (active ? overlap : 0) : 32,
    scrollProps: {
      onLayout: (event: LayoutChangeEvent) => {
        viewportHeight.current = event.nativeEvent.layout.height;
        adjustScroll();
      },
      onContentSizeChange: adjustScroll,
      onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        scrollOffset.current = event.nativeEvent.contentOffset.y;
      },
      scrollsChildToFocus: !focused,
      scrollEventThrottle: 16,
    },
    onFieldLayout: (event: LayoutChangeEvent) => {
      const { y, height } = event.nativeEvent.layout;
      fieldBottom.current = y + height;
      adjustScroll();
    },
    focusProps: {
      onFocus: () => {
        setKeyboardTop(Keyboard.metrics()?.screenY);
        setFocused(true);
      },
      onBlur: () => {
        setFocused(false);
        setOverlap(0);
      },
    },
  };
}
