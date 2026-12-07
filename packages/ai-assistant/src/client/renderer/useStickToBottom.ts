import { useCallback, useEffect, useRef, useState } from 'react';

export function useStickToBottom(scrollContainerRef: React.RefObject<HTMLDivElement | null>) {
  const isPinnedRef = useRef(true);
  const rafIdRef = useRef<number | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isAtBottom = distanceToBottom < 100;
    isPinnedRef.current = isAtBottom;
    setShowScrollBottom(!isAtBottom);
  }, [scrollContainerRef]);

  const scheduleScrollToBottom = useCallback(() => {
    if (!isPinnedRef.current) return;
    if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);

    rafIdRef.current = requestAnimationFrame(() => {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }, [scrollContainerRef]);

  const scrollToBottom = useCallback(
    (smooth = true) => {
      const el = scrollContainerRef.current;
      if (!el) return;
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
      isPinnedRef.current = true;
      setShowScrollBottom(false);
    },
    [scrollContainerRef],
  );

  useEffect(() => {
    return () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    };
  }, []);

  return {
    handleScroll,
    scheduleScrollToBottom,
    scrollToBottom,
    showScrollBottom,
    isPinned: isPinnedRef,
  };
}
