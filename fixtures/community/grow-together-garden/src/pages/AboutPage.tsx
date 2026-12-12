import { Link } from "react-router-dom";

export default function AboutPage() {
  return (
    <main className="about-page">
      <section className="about-hero section-wrap">
        <div className="eyebrow"><span className="eyebrow-line" /> The people behind the patch</div>
        <h1 id="op-page">A better harvest starts with neighbors.</h1>
        <p className="about-lede">Grow Together is a small, shared garden with a big idea: when we make room for each other, good things take root.</p>
        <Link className="button button-primary" to="/">Back to the garden <span aria-hidden="true">←</span></Link>
      </section>
      <section className="about-story section-wrap">
        <div className="about-image-wrap"><img src="/images/community-garden.jpg" alt="A neighbor caring for vegetables in a community garden bed" /><span className="image-note">A shared patch, tended by many hands.</span></div>
        <div className="about-story-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> Rooted in our neighborhood</div>
          <h2>Not just a garden.<br /><em>A reason to gather.</em></h2>
          <p>We started with a few raised beds and a borrowed wheelbarrow. Now the garden is a place to trade seedlings, learn by doing, and catch up while the kettle boils.</p>
          <p>There are no green-thumb requirements here. Bring a little curiosity, a pair of hands, or simply an appetite for good company. We’ll figure out the rest together.</p>
          <div className="about-signoff"><span className="signoff-mark">✳</span><span>See you among the rows,<br /><strong>Your garden neighbors</strong></span></div>
        </div>
      </section>
      <section className="about-values section-wrap" aria-labelledby="values-title">
        <div className="values-heading"><div className="eyebrow"><span className="eyebrow-line" /> How we grow</div><h2 id="values-title">A few things we <em>believe.</em></h2></div>
        <div className="value-list">
          <article className="value-item"><span>01</span><div><h3>Everyone belongs.</h3><p>Start wherever you are. The garden is better with you in it.</p></div></article>
          <article className="value-item"><span>02</span><div><h3>Sharing makes more.</h3><p>We pass around the harvest, the know-how, and the good tools.</p></div></article>
          <article className="value-item"><span>03</span><div><h3>Small things take root.</h3><p>A five-minute hello can grow into something wonderful.</p></div></article>
        </div>
      </section>
      <section className="about-cta"><p>Got a little time, a little space, or a little something to share?</p><Link className="text-link" to="/">Find your place in the garden <span aria-hidden="true">→</span></Link></section>
    </main>
  );
}
