import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { PlexusTheme } from './usePlexusTheme';

interface PostProcessingProps {
  theme: PlexusTheme;
  onFirstRender?: () => void;
}

export function PostProcessing({ theme, onFirstRender }: PostProcessingProps) {
  const { gl, scene, camera, size } = useThree();
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);
  const outputPassRef = useRef<OutputPass | null>(null);
  const hasRenderedRef = useRef(false);
  const onFirstRenderRef = useRef(onFirstRender);
  onFirstRenderRef.current = onFirstRender;
  const initialSizeRef = useRef(size);
  const initialBloomRef = useRef(theme.bloom);

  const composer = useMemo(() => {
    // WebGLBackground 首次 render 前 clearAlpha 仍为 1，提前置零防止 RenderPass 首帧清出不透明黑底
    gl.setClearColor(0x000000, 0);

    const comp = new EffectComposer(gl);
    comp.addPass(new RenderPass(scene, camera, null, new THREE.Color(0x000000), 0));

    const initSize = initialSizeRef.current;
    const initBloom = initialBloomRef.current;
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(initSize.width, initSize.height),
      initBloom.strength,
      initBloom.radius,
      initBloom.threshold,
    );
    comp.addPass(bloomPass);
    bloomPassRef.current = bloomPass;

    const outputPass = new OutputPass();
    comp.addPass(outputPass);
    outputPassRef.current = outputPass;
    return comp;
  }, [gl, scene, camera]);

  useEffect(() => {
    hasRenderedRef.current = false;
    return () => {
      composer.dispose();
      bloomPassRef.current?.dispose();
      outputPassRef.current?.dispose();
    };
  }, [composer]);

  useEffect(() => {
    if (size.width <= 0 || size.height <= 0) return;
    composer.setSize(size.width, size.height);
    if (bloomPassRef.current) {
      bloomPassRef.current.resolution.set(size.width, size.height);
    }
  }, [size, composer]);

  useEffect(() => {
    if (bloomPassRef.current) {
      bloomPassRef.current.strength = theme.bloom.strength;
      bloomPassRef.current.radius = theme.bloom.radius;
      bloomPassRef.current.threshold = theme.bloom.threshold;
    }
  }, [theme]);

  useFrame(() => {
    if (size.width <= 0 || size.height <= 0) return;
    composer.render();
    if (!hasRenderedRef.current) {
      hasRenderedRef.current = true;
      onFirstRenderRef.current?.();
    }
  }, 1);

  return null;
}
