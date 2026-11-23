import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import {
  findNodeHandle,
  Keyboard,
  Platform,
  ScrollView,
  UIManager,
  type ScrollViewProps,
  type TextInputProps,
} from 'react-native';

const FIELD_GAP = 20;

const KeyboardAwareFocusContext = createContext<((inputHandle: number) => void) | null>(null);

/** Scroll focused fields above the keyboard, including in bottom-sheet modals. */
export function KeyboardAwareScrollView({ onScroll, ...props }: ScrollViewProps) {
  const scrollRef = useRef<ScrollView>(null);
  const focusedInput = useRef<number | null>(null);
  const keyboardTop = useRef<number | null>(null);
  const scrollOffset = useRef(0);

  const revealFocusedInput = useCallback(() => {
    const inputHandle = focusedInput.current;
    const scrollHandle = findNodeHandle(scrollRef.current);
    if (inputHandle === null || scrollHandle === null) return;

    UIManager.measureInWindow(inputHandle, (_inputX, inputY, _inputWidth, inputHeight) => {
      UIManager.measureInWindow(scrollHandle, (_scrollX, scrollY, _scrollWidth, scrollHeight) => {
        const visibleBottom = Math.min(scrollY + scrollHeight, keyboardTop.current ?? Infinity) - FIELD_GAP;
        const hiddenBy = inputY + inputHeight - visibleBottom;
        if (hiddenBy > 0) {
          scrollRef.current?.scrollTo({ y: Math.max(0, scrollOffset.current + hiddenBy), animated: true });
        }
      });
    });
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      requestAnimationFrame(revealFocusedInput);
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [revealFocusedInput]);

  const handleFocus = useCallback(
    (inputHandle: number) => {
      if (Platform.OS === 'web') return;
      focusedInput.current = inputHandle;
      if (keyboardTop.current !== null) requestAnimationFrame(revealFocusedInput);
    },
    [revealFocusedInput],
  );

  return (
    <KeyboardAwareFocusContext.Provider value={handleFocus}>
      <ScrollView
        {...props}
        ref={scrollRef}
        onScroll={event => {
          scrollOffset.current = event.nativeEvent.contentOffset.y;
          onScroll?.(event);
        }}
        scrollEventThrottle={16}
      />
    </KeyboardAwareFocusContext.Provider>
  );
}

export function useKeyboardAwareFocus(onFocus: TextInputProps['onFocus']) {
  const revealInput = useContext(KeyboardAwareFocusContext);
  return useCallback(
    (event: Parameters<NonNullable<TextInputProps['onFocus']>>[0]) => {
      onFocus?.(event);
      revealInput?.(event.nativeEvent.target);
    },
    [onFocus, revealInput],
  );
}
