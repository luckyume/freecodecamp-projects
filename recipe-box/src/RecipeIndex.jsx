import { useState } from 'react';

/** Index view: every recipe name, searchable by name or ingredient. */
export default function RecipeIndex({ recipes }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? recipes.filter(
        (recipe) =>
          recipe.name.toLowerCase().includes(needle) ||
          recipe.ingredients.some((item) => item.toLowerCase().includes(needle)),
      )
    : recipes;

  return (
    <section aria-labelledby="index-title">
      <div className="index-head">
        <div>
          <h1 id="index-title">
            All recipes <span className="pill">{recipes.length}</span>
          </h1>
          <p className="lead">Pick a recipe to see its ingredients and steps.</p>
        </div>
        {recipes.length > 0 && (
          <label className="search">
            <span className="sr-only">Search recipes</span>
            <SearchIcon />
            <input
              type="search"
              placeholder="Search name or ingredient"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        )}
      </div>

      {recipes.length === 0 && (
        <div className="empty card">
          <h2>Your recipe box is empty</h2>
          <p>Add your first recipe and it will be saved in this browser.</p>
          <a className="button" href="#/new">
            Add a recipe
          </a>
        </div>
      )}

      {recipes.length > 0 && visible.length === 0 && (
        <p className="no-results">No recipes match “{query.trim()}”.</p>
      )}

      {visible.length > 0 && (
        <ul className="recipe-grid">
          {visible.map((recipe) => (
            <li key={recipe.id}>
              <a className="recipe-card" href={`#/recipes/${recipe.id}`}>
                <span className="recipe-card__badge" style={{ '--hue': hueFor(recipe.name) }} aria-hidden="true">
                  {recipe.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="recipe-card__text">
                  <span className="recipe-card__name">{recipe.name}</span>
                  <span className="recipe-card__meta">{describe(recipe)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function describe(recipe) {
  const parts = [plural(recipe.ingredients.length, 'ingredient')];
  if (recipe.directions.length) parts.push(plural(recipe.directions.length, 'step'));
  return parts.join(' · ');
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function hueFor(text) {
  let hash = 0;
  for (const char of text) hash = (hash * 33 + char.charCodeAt(0)) | 0;
  return Math.abs(hash) % 360;
}

function SearchIcon() {
  return (
    <svg className="search__icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
