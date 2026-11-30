/**
 * Shows the face region of the uploaded poster using CSS background positioning
 * (no canvas, no re-upload). bbox is in the coordinate space of `imageSize`.
 */
export default function FaceCrop({
  src,
  bbox,
  imageSize,
  size = 64,
  className = "",
}: {
  src: string;
  bbox: [number, number, number, number];
  imageSize: { width: number; height: number };
  size?: number;
  className?: string;
}) {
  const [x1, y1, x2, y2] = bbox;
  const { width: W, height: H } = imageSize;
  // square crop with ~30% padding around the face, kept inside the image
  let side = Math.max(x2 - x1, y2 - y1) * 1.3;
  side = Math.min(side, W, H);
  let cx = (x1 + x2) / 2 - side / 2;
  let cy = (y1 + y2) / 2 - side / 2;
  cx = Math.max(0, Math.min(cx, W - side));
  cy = Math.max(0, Math.min(cy, H - side));

  const style: React.CSSProperties = {
    width: size,
    height: size,
    backgroundImage: `url(${src})`,
    backgroundSize: `${(W / side) * 100}% ${(H / side) * 100}%`,
    backgroundPosition: `${W === side ? 0 : (cx / (W - side)) * 100}% ${H === side ? 0 : (cy / (H - side)) * 100}%`,
    backgroundRepeat: "no-repeat",
  };
  return <div role="img" aria-label="Face from your image" className={`shrink-0 rounded-xl ${className}`} style={style} />;
}
