export type EasingName = "linear" | "easeIn" | "easeOut" | "easeInOut" | "cubicBezier" | "step";

export type LoopMode = "repeat" | "pingpong";

export type AnimValue = number | string;

export interface Keyframe {
  id: string;
  /** Time in seconds on the project timeline (0..duration). */
  time: number;
  value: AnimValue;
  easing: EasingName;
}

export interface Track {
  id: string;
  /** Target id: "param" | "transform" | "camera" | "bg" | "text:<layerId>" | "logo:<layerId>" */
  target: string;
  /** Property key inside the target. */
  property: string;
  /** Human readable label for the timeline row. */
  label: string;
  keyframes: Keyframe[];
  hidden?: boolean;
  locked?: boolean;
}

export type TextAnimPreset =
  | "none"
  | "fadeIn"
  | "fadeOut"
  | "slideUp"
  | "slideDown"
  | "scaleReveal"
  | "blurReveal"
  | "typewriter"
  | "trackingReveal"
  | "pop";

export type BackgroundMode = "solid" | "gradient" | "image";
export type GradientType = "linear" | "radial";

export interface BackgroundConfig {
  mode: BackgroundMode;
  color: string;
  color2: string;
  color3?: string;
  gradientType: GradientType;
  angle: number;
  opacity: number;
  /** Media id (IndexedDB) for image backgrounds. */
  imageId?: string | null;
  fit: "cover" | "contain";
  blur: number;
  scale: number;
  x: number;
  y: number;
}

export interface TextLayer {
  id: string;
  type: "text";
  name: string;
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  align: "left" | "center" | "right";
  letterSpacing: number;
  lineHeight: number;
  background: string;
  backgroundOpacity: number;
  paddingX: number;
  paddingY: number;
  shadow: boolean;
  shadowBlur: number;
  x: number; // canvas percentage offset from center (-50..50)
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  opacity: number;
  anim: TextAnimPreset;
  animDuration: number; // seconds
  animDelay: number;
  visible: boolean;
  locked: boolean;
}

export interface LogoLayer {
  id: string;
  type: "logo";
  name: string;
  mediaId: string | null;
  x: number; // percentage offset from center
  y: number;
  z: number;
  width: number; // percentage of canvas width
  rotX: number;
  rotY: number;
  rotZ: number;
  opacity: number;
  shadow: boolean;
  shadowBlur: number;
  visible: boolean;
  locked: boolean;
}

export type Layer = TextLayer | LogoLayer;

export interface TransformConfig {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
}

export interface CameraConfig {
  orbit: number; // degrees added to template azimuth
  elevation: number; // degrees added to template elevation
  distance: number; // multiplier (0.4..2.5)
  perspective: number; // 10..80 -> field of view
  roll: number; // degrees
}

export interface AppearanceConfig {
  radius: number; // card corner radius in world units
  borderWidth: number;
  borderColor: string;
  shadow: number; // shadow strength 0..1.5
  shadowBlur: number;
  shadowOffsetY: number;
  opacity: number;
  depthFade: number; // 0..1
  blur: number; // 0..20 (px on far cards? applied as texture blur not available; used for background-style blur of cards via mip bias) - kept 0
  backface: boolean;
}

export interface TimingConfig {
  duration: number;
  speed: number;
  startDelay: number;
  stagger: number;
  easing: EasingName;
  loop: LoopMode;
  reverse: boolean;
}

export interface AnimationState {
  templateId: string;
  params: Record<string, number>;
  transform: TransformConfig;
  camera: CameraConfig;
  appearance: AppearanceConfig;
  timing: TimingConfig;
  background: BackgroundConfig;
  layers: Layer[];
  tracks: Track[];
}

export interface CanvasConfig {
  aspectRatio: string;
  width: number;
  height: number;
  fps: number;
}

export interface MediaSlot {
  index: number;
  mediaId: string | null;
  fit?: "cover" | "contain" | "fill";
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
  rotation?: number;
}

export interface ProjectState {
  id: string;
  cloudId?: string | null;
  name: string;
  templateId: string;
  aspectRatio: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  animation: AnimationState;
  slots: MediaSlot[];
  folder: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  thumbnail?: string | null;
}
