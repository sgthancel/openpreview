import { useState } from "react";
import { Link } from "react-router-dom";

type PlotStatus = "Open" | "Growing" | "Ready to pick";
type Plot = {
  number: string;
  name: string;
  status: PlotStatus;
  detail: string;
  crop: string;
  open: boolean;
};

const plots: Plot[] = [
  { number: "02", name: "The Orchard Edge", status: "Open", detail: "A sunny corner with room for a few more hands.", crop: "Peas · kale · herbs", open: true },
  { number: "04", name: "Sunrise Beds", status: "Ready to pick", detail: "Cherry tomatoes are blushing. Come share the first bowl.", crop: "Tomatoes · basil", open: false },
  { number: "06", name: "Pollinator Patch", status: "Open", detail: "A little wild, wonderfully buzzy, and ready for a gardener.", crop: "Flowers · greens", open: true },
  { number: "08", name: "The Long Row", status: "Growing", detail: "Neighbors are tending this row together all season.", crop: "Beans · squash", open: false },
];

function SproutMark() {
  return (
    <svg className="sprout-mark" viewBox="0 0 48 48" aria-hidden="true" fill="none">
      <path d="M24 40V21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M23.8 25.4C11.9 26.5 7 20.1 8 9c11.5.2 17.2 5 15.8 16.4" fill="currentColor" opacity=".2" />
      <path d="M23.8 25.4C11.9 26.5 7 20.1 8 9c11.5.2 17.2 5 15.8 16.4Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M24 19.8C23.1 10.4 28.3 5 39.7 5c.5 10.8-4.5 16.5-15.2 17" fill="currentColor" opacity=".2" />
      <path d="M24 19.8C23.1 10.4 28.3 5 39.7 5c.5 10.8-4.5 16.5-15.2 17Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

export default function HomePage() {
  const [showOpenOnly, setShowOpenOnly] = useState(false);
  const [harvestMessage, setHarvestMessage] = useState("No harvest logged yet. A handful shared is a good start.");
  const visiblePlots = showOpenOnly ? plots.filter((plot) => plot.open) : plots;

  return (
    <main>
      <section className="hero section-wrap" aria-labelledby="op-marker">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> A little dirt, a lot of good</div>
          <h1 id="op-marker">Grow food. <span>Grow closer.</span></h1>
          <p className="hero-intro">A neighborhood garden is more than what we plant. It’s the small hellos, shared tools, and extra tomatoes that make a place feel like home.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#plots">Explore the garden <span aria-hidden="true">↓</span></a>
            <Link className="text-link" to="/about">Get to know us <span aria-hidden="true">→</span></Link>
          </div>
          <div className="hero-note">
            <div className="avatar-stack" aria-hidden="true"><span>J</span><span>M</span><span>A</span><span>+</span></div>
            <p><strong>Good neighbors, growing.</strong><br />A little space for everyone.</p>
          </div>
        </div>
        <div className="hero-visual">
          <img className="hero-photo" src="/images/community-garden.jpg" alt="A neighbor tending a raised vegetable bed in a shared community garden" />
          <div className="photo-stamp"><SproutMark /><span>Growing<br />together</span></div>
          <div className="photo-caption"><span className="caption-dot" /> OUR LITTLE PATCH · EAST SIDE</div>
          <div className="harvest-note"><span className="harvest-note-icon" aria-hidden="true">✳</span><span><strong>In season</strong><br />Tomatoes &amp; good company</span></div>
        </div>
      </section>

      <section className="garden-strip" aria-label="Garden highlights">
        <div className="garden-strip-inner">
          <div className="strip-item"><span className="strip-number">12</span><span>shared growing beds</span></div>
          <span className="strip-divider" aria-hidden="true" />
          <div className="strip-item"><span className="strip-number">38</span><span>neighbors in the garden</span></div>
          <span className="strip-divider" aria-hidden="true" />
          <div className="strip-item"><span className="strip-number">∞</span><span>ways to lend a hand</span></div>
          <span className="strip-sun" aria-hidden="true">✳</span>
        </div>
      </section>

      <section className="plots-section section-wrap" id="plots" aria-labelledby="plots-title">
        <div className="section-heading-row">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" /> Find your patch</div>
            <h2 id="plots-title">There’s room to <em>grow.</em></h2>
            <p className="section-intro">Every plot has a story, and there’s always space for one more neighbor.</p>
          </div>
          <div className="plot-controls" aria-label="Filter plots">
            <button className={!showOpenOnly ? "filter-button selected" : "filter-button"} type="button" onClick={() => setShowOpenOnly(false)}>All plots <span>04</span></button>
            <button className={showOpenOnly ? "filter-button selected" : "filter-button"} type="button" onClick={() => setShowOpenOnly(true)}>Open now <span>02</span></button>
          </div>
        </div>

        <div className="plot-grid">
          {visiblePlots.map((plot) => (
            <article className="plot-card" key={plot.number}>
              <div className="plot-card-top">
                <span className="plot-number">PLOT {plot.number}</span>
                <span className={`plot-status ${plot.open ? "status-open" : plot.status === "Ready to pick" ? "status-ripe" : "status-growing"}`}>
                  <span className="status-dot" />{plot.status}
                </span>
              </div>
              <h3>{plot.name}</h3>
              <p>{plot.detail}</p>
              <div className="plot-card-bottom"><span className="crop-label">IN THE BED</span><span>{plot.crop}</span></div>
            </article>
          ))}
        </div>
        <p className="plot-footnote"><span aria-hidden="true">↳</span> New to gardening? That’s our favorite place to start.</p>
      </section>

      <section className="harvest-section section-wrap" aria-labelledby="harvest-title">
        <div className="harvest-card">
          <div className="harvest-art" aria-hidden="true"><span className="art-sun">✳</span><span className="art-leaf art-leaf-one" /><span className="art-leaf art-leaf-two" /><span className="art-leaf art-leaf-three" /><span className="art-ground" /></div>
          <div className="harvest-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> A good thing to share</div>
            <h2 id="harvest-title">Picked a little extra?</h2>
            <p>Leave a note for the neighbors. The best part of a harvest is seeing it find its way around.</p>
            <button className="button button-dark" id="op-button" type="button" onClick={() => setHarvestMessage("Harvest logged for Plot 04 — Sunrise Beds.")}>Log this week’s harvest <span aria-hidden="true">→</span></button>
            <p className="harvest-result" id="op-result" role="status" aria-live="polite">{harvestMessage}</p>
          </div>
          <div className="harvest-quote"><span aria-hidden="true">“</span><p>What grows here<br />belongs to all of us.</p><small>A GARDEN NOTE</small></div>
        </div>
      </section>

      <section className="invite-band">
        <div className="invite-inner"><div><span className="invite-kicker">There’s always room at the table.</span><h2>Come as you are.<br /><em>Leave with something growing.</em></h2></div><Link className="button button-paper" to="/about">A little about us <span aria-hidden="true">↗</span></Link></div>
      </section>
    </main>
  );
}
