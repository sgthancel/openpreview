import { useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { recipes, type Recipe } from './recipes'

function RecipeCard({ recipe, saved, onToggle }: { recipe: Recipe; saved: boolean; onToggle: () => void }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <article className="recipe-card">
      <img className="recipe-art" src={`/${recipe.art}.svg`} alt={`Illustration of ${recipe.name.toLowerCase()}`} />
      <div className="card-body">
        <div className="flex items-center justify-between gap-2">
          <span className="eyebrow">{recipe.category} · {recipe.time} min</span>
          <button className="heart" aria-label={`${saved ? 'Remove' : 'Save'} ${recipe.name}`} aria-pressed={saved} onClick={onToggle}>{saved ? '♥' : '♡'}</button>
        </div>
        <h3>{recipe.name}</h3>
        <p>{recipe.description}</p>
        <button className="text-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide recipe −' : 'View recipe +'}</button>
        {expanded && <div className="recipe-details">
          <h4>Ingredients</h4><ul>{recipe.ingredients.map(item => <li key={item}>{item}</li>)}</ul>
          <h4>Method</h4><ol>{recipe.steps.map(step => <li key={step}>{step}</li>)}</ol>
        </div>}
      </div>
    </article>
  )
}

const categories = ['All', 'Breakfast', 'Lunch', 'Dinner'] as const

function Home({ favorites, toggle }: { favorites: string[]; toggle: (id: string) => void }) {
  const [category, setCategory] = useState<(typeof categories)[number]>('All')
  const [search, setSearch] = useState('')
  const featured = recipes[0]
  const featuredSaved = favorites.includes(featured.id)
  const visible = recipes.filter(recipe => (category === 'All' || recipe.category === category) && `${recipe.name} ${recipe.description}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">The good food club / No. 01</span>
          <h1 id="op-marker">Good food, every day.</h1>
          <p>Simple seasonal recipes for the days you want something delicious without making life complicated.</p>
          <div className="hero-actions">
            <button id="op-button" className="primary" onClick={() => toggle(featured.id)} aria-pressed={featuredSaved}>{featuredSaved ? 'Remove from favourites' : 'Save featured recipe'}</button>
            <Link className="secondary" to="/about">Our kitchen ↗</Link>
          </div>
          <p id="op-result" className="status" aria-live="polite">{featuredSaved ? 'Featured recipe saved!' : 'Featured recipe not saved.'}</p>
        </div>
        <div className="hero-visual">
          <img src="/bowl.svg" alt="A garden bowl of chickpeas, cucumber, tomatoes and herbs" />
          <div className="feature-label"><span>THIS WEEK'S PICK</span><strong>{featured.name}</strong><small>Fresh &amp; ready in 20 minutes</small></div>
        </div>
      </section>
      <section className="collection" aria-labelledby="collection-title">
        <div className="section-heading"><div><span className="eyebrow">From the kitchen</span><h2 id="collection-title">Find your next favourite.</h2></div><label className="search"><span aria-hidden="true">⌕</span><input aria-label="Search recipes" placeholder="Search recipes" value={search} onChange={e => setSearch(e.target.value)} /></label></div>
        <div className="filters" aria-label="Filter recipes">{categories.map(item => <button key={item} aria-pressed={item === category} className={item === category ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
        <div className="recipe-grid">{visible.map(recipe => <RecipeCard key={recipe.id} recipe={recipe} saved={favorites.includes(recipe.id)} onToggle={() => toggle(recipe.id)} />)}</div>
        {!visible.length && <p className="empty">No recipes match. Try another search or category.</p>}
      </section>
    </main>
  )
}

function About() {
  return <main className="inner-page"><span className="eyebrow">A little about us</span><h1 id="op-page">Welcome to our kitchen.</h1><p className="intro">Harvest Table celebrates uncomplicated cooking, seasonal ingredients and taking a little time for yourself.</p><div className="about-panel"><img src="/bowl.svg" alt="Illustrated garden bowl"/><div><h2>Food for real life.</h2><p>Our small recipe collection uses everyday ingredients, clear instructions and short preparation times. No complicated techniques, just food worth sharing.</p><Link to="/" className="primary inline-flex">Explore recipes</Link></div></div></main>
}

function Favourites({ favorites, toggle }: { favorites: string[]; toggle: (id: string) => void }) {
  const saved = recipes.filter(recipe => favorites.includes(recipe.id))
  return <main className="inner-page"><span className="eyebrow">Your collection</span><h1>Your favourites.</h1><p className="intro">Keep the recipes you love in one place for this visit.</p>{saved.length ? <div className="recipe-grid">{saved.map(recipe => <RecipeCard key={recipe.id} recipe={recipe} saved onToggle={() => toggle(recipe.id)} />)}</div> : <div className="empty"><p>No saved recipes yet.</p><Link to="/" className="text-link">Find a recipe →</Link></div>}</main>
}

export default function App() {
  const [favorites, setFavorites] = useState<string[]>([])
  const toggle = (id: string) => setFavorites(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id])
  return (
    <div className="shell">
      <header className="header"><Link className="brand" to="/"><img src="/logo.svg" alt="" width="38" height="38"/><span>harvest<span className="brand-accent">table.</span></span></Link><nav aria-label="Main navigation"><NavLink to="/" end>Recipes</NavLink><NavLink to="/about">About</NavLink><NavLink to="/favourites">Favourites <span className="count">{favorites.length}</span></NavLink></nav></header>
      <Routes><Route path="/" element={<Home favorites={favorites} toggle={toggle} />} /><Route path="/about" element={<About />} /><Route path="/favourites" element={<Favourites favorites={favorites} toggle={toggle} />} /><Route path="*" element={<main className="inner-page"><h1>Page not found.</h1><Link to="/" className="text-link">Back to recipes</Link></main>} /></Routes>
      <footer><span>Harvest Table © 2026</span><span>Made for the joy of cooking.</span><Link to="/about">About us ↗</Link></footer>
    </div>
  )
}
