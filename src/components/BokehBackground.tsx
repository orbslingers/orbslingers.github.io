/**
 * Bokeh background — soft blurred colour orbs drifting slowly behind content.
 * Pure CSS (no canvas), pointer-events none, respects prefers-reduced-motion.
 * Sits under WaveBackground's canvas (z -2) so waves still render on top.
 */
export function BokehBackground() {
  return (
    <div className="bokeh" aria-hidden="true">
      <span className="bokeh-orb b1" />
      <span className="bokeh-orb b2" />
      <span className="bokeh-orb b3" />
      <span className="bokeh-orb b4" />
      <span className="bokeh-orb b5" />
    </div>
  );
}
