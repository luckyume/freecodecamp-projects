import { useState } from 'react';
import { describe } from './RecipeIndex.jsx';

/** Detail view for one recipe, with edit and delete actions. */
export default function RecipeView({ recipe, onDelete }) {
  // Lets the cook tick off ingredients while cooking (not saved).
  const [checked, setChecked] = useState(() => new Set());

  const toggle = (index) =>
    setChecked((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  return (
    <article className="recipe">
      <a className="back-link" href="#/">
        ← All recipes
      </a>

      <header className="recipe__header">
        <div>
          <h1>{recipe.name}</h1>
          <p className="lead">{describe(recipe)}</p>
        </div>
        <div className="recipe__actions">
          <a className="button button--secondary" href={`#/recipes/${recipe.id}/edit`}>
            Edit
          </a>
          <button type="button" className="button button--danger" onClick={onDelete}>
            Delete
          </button>
        </div>
      </header>

      <div className="recipe__body">
        <section className="card" aria-labelledby="ingredients-title">
          <h2 id="ingredients-title">Ingredients</h2>
          <ul className="checklist">
            {recipe.ingredients.map((item, index) => (
              <li key={index}>
                <label className={checked.has(index) ? 'is-done' : undefined}>
                  <input type="checkbox" checked={checked.has(index)} onChange={() => toggle(index)} />
                  <span>{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section className="card" aria-labelledby="directions-title">
          <h2 id="directions-title">Directions</h2>
          {recipe.directions.length > 0 ? (
            <ol className="steps">
              {recipe.directions.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          ) : (
            <p className="muted">
              No directions yet. <a href={`#/recipes/${recipe.id}/edit`}>Add some</a>.
            </p>
          )}
        </section>
      </div>
    </article>
  );
}
