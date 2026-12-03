import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from './ConfirmDialog.jsx';
import RecipeForm from './RecipeForm.jsx';
import RecipeIndex from './RecipeIndex.jsx';
import RecipeView from './RecipeView.jsx';
import { createId, loadRecipes, saveRecipes, STORAGE_KEY } from './storage.js';
import { navigate, useHashRoute } from './useHashRoute.js';

const TOAST_MS = 6000;

export default function App() {
  const [recipes, setRecipes] = useState(loadRecipes);
  const [storageWorks, setStorageWorks] = useState(true);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [toast, setToast] = useState(null); // { id, text, undo?: { recipe, index } }
  const route = useHashRoute();

  // Persist every change (this also stores the samples on a first visit).
  useEffect(() => {
    setStorageWorks(saveRecipes(recipes));
  }, [recipes]);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === STORAGE_KEY) setRecipes(loadRecipes());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.name, route.id]);

  const sortedRecipes = useMemo(
    () => [...recipes].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })),
    [recipes],
  );

  const showToast = (text, undo) => setToast({ id: Date.now(), text, undo });

  function addRecipe(data) {
    const recipe = { id: createId(), ...data };
    setRecipes((list) => [...list, recipe]);
    navigate(`/recipes/${recipe.id}`);
    showToast(`“${recipe.name}” was added to your recipe box.`);
  }

  function updateRecipe(id, data) {
    setRecipes((list) => list.map((recipe) => (recipe.id === id ? { ...recipe, ...data } : recipe)));
    navigate(`/recipes/${id}`);
    showToast('Your changes were saved.');
  }

  function deleteRecipe(recipe) {
    const index = recipes.findIndex((item) => item.id === recipe.id);
    setRecipes((list) => list.filter((item) => item.id !== recipe.id));
    setPendingDelete(null);
    navigate('/');
    showToast(`“${recipe.name}” was deleted.`, { recipe, index });
  }

  function undoDelete({ recipe, index }) {
    setRecipes((list) => {
      if (list.some((item) => item.id === recipe.id)) return list;
      const next = [...list];
      next.splice(Math.min(index, next.length), 0, recipe);
      return next;
    });
    setToast(null);
  }

  const current = route.id ? recipes.find((recipe) => recipe.id === route.id) : null;
  let page;
  if (route.name === 'new') {
    page = <RecipeForm key="new" onSubmit={addRecipe} onCancel={() => navigate('/')} />;
  } else if (route.name === 'edit' && current) {
    page = (
      <RecipeForm
        key={`edit-${current.id}`}
        recipe={current}
        onSubmit={(data) => updateRecipe(current.id, data)}
        onCancel={() => navigate(`/recipes/${current.id}`)}
      />
    );
  } else if (route.name === 'view' && current) {
    page = <RecipeView key={current.id} recipe={current} onDelete={() => setPendingDelete(current)} />;
  } else if (route.name === 'view' || route.name === 'edit') {
    page = <NotFound />;
  } else {
    page = <RecipeIndex recipes={sortedRecipes} />;
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar__inner">
          <a className="brand" href="#/">
            <BrandMark />
            <span>Recipe Box</span>
          </a>
          <a className="button" href="#/new">
            <span aria-hidden="true">+</span> New recipe
          </a>
        </div>
      </header>

      <main className="page">
        {!storageWorks && (
          <p className="warning" role="alert">
            Your browser is blocking local storage, so changes will be lost when you leave this page.
          </p>
        )}
        {page}
      </main>

      <footer className="footer">
        Recipes are saved in this browser’s local storage. Built by{' '}
        <a href="https://github.com/luckyume">Jonathan Lucky Yap</a>.
      </footer>

      {pendingDelete && (
        <ConfirmDialog
          title="Delete this recipe?"
          message={`“${pendingDelete.name}” will be removed from your recipe box.`}
          confirmLabel="Delete recipe"
          onConfirm={() => deleteRecipe(pendingDelete)}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.text}</span>
            {toast.undo && (
              <button type="button" className="toast__action" onClick={() => undoDelete(toast.undo)}>
                Undo
              </button>
            )}
            <button type="button" className="toast__close" aria-label="Dismiss" onClick={() => setToast(null)}>
              ×
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function NotFound() {
  return (
    <div className="empty card">
      <h1>Recipe not found</h1>
      <p>It may have been deleted, or the link is out of date.</p>
      <a className="button" href="#/">
        Back to all recipes
      </a>
    </div>
  );
}

function BrandMark() {
  return (
    <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#c8553d" />
      <path d="M8 15h16a8 8 0 0 1-16 0Z" fill="#fff6ec" />
      <path d="M12 11c0-2 2-2 2-4M16 11c0-2 2-2 2-4M20 11c0-2 2-2 2-4" stroke="#fff6ec" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
