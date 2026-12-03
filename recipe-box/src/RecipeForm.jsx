import { useEffect, useRef, useState } from 'react';

/** Splits a textarea into clean lines, dropping list markers like "- " or "1. ". */
export function toLines(text) {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
}

/** Create form when `recipe` is undefined, edit form otherwise. */
export default function RecipeForm({ recipe, onSubmit, onCancel }) {
  const isEdit = Boolean(recipe);
  const [name, setName] = useState(recipe?.name ?? '');
  const [ingredients, setIngredients] = useState(recipe ? recipe.ingredients.join('\n') : '');
  const [directions, setDirections] = useState(recipe ? recipe.directions.join('\n') : '');
  const [errors, setErrors] = useState({});
  const nameRef = useRef(null);
  const ingredientsRef = useRef(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    const data = {
      name: name.trim().replace(/\s+/g, ' '),
      ingredients: toLines(ingredients),
      directions: toLines(directions),
    };

    const nextErrors = {};
    if (!data.name) nextErrors.name = 'Please give your recipe a name.';
    if (data.ingredients.length === 0) nextErrors.ingredients = 'Please add at least one ingredient.';
    setErrors(nextErrors);

    if (nextErrors.name) nameRef.current.focus();
    else if (nextErrors.ingredients) ingredientsRef.current.focus();
    else onSubmit(data);
  }

  return (
    <section className="form-page" aria-labelledby="form-title">
      <a className="back-link" href={isEdit ? `#/recipes/${recipe.id}` : '#/'}>
        ← {isEdit ? 'Back to recipe' : 'All recipes'}
      </a>
      <h1 id="form-title">{isEdit ? `Edit “${recipe.name}”` : 'New recipe'}</h1>

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="recipe-name">Recipe name</label>
          <input
            id="recipe-name"
            ref={nameRef}
            value={name}
            maxLength={120}
            autoComplete="off"
            placeholder="e.g. Grandma’s apple pie"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'name-error' : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          {errors.name && (
            <p className="field__error" id="name-error">
              {errors.name}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="recipe-ingredients">Ingredients</label>
          <p className="field__hint" id="ingredients-hint">
            One ingredient per line.
          </p>
          <textarea
            id="recipe-ingredients"
            ref={ingredientsRef}
            rows={8}
            value={ingredients}
            placeholder={'2 cups flour\n1 tsp salt\n3 eggs'}
            aria-invalid={Boolean(errors.ingredients)}
            aria-describedby={errors.ingredients ? 'ingredients-hint ingredients-error' : 'ingredients-hint'}
            onChange={(event) => setIngredients(event.target.value)}
          />
          {errors.ingredients && (
            <p className="field__error" id="ingredients-error">
              {errors.ingredients}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="recipe-directions">
            Directions <span className="optional">(optional)</span>
          </label>
          <p className="field__hint" id="directions-hint">
            One step per line.
          </p>
          <textarea
            id="recipe-directions"
            rows={7}
            value={directions}
            placeholder={'Mix the dry ingredients.\nWhisk in the eggs.'}
            aria-describedby="directions-hint"
            onChange={(event) => setDirections(event.target.value)}
          />
        </div>

        <div className="form__actions">
          <button type="button" className="button button--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="button">
            {isEdit ? 'Save changes' : 'Add recipe'}
          </button>
        </div>
      </form>
    </section>
  );
}
