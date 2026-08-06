import {
  BadgeIndianRupee,
  ChefHat,
  CirclePlus,
  Edit3,
  Home,
  LogIn,
  LogOut,
  Minus,
  ShoppingCart,
  Trash2,
  Utensils
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, clearSession, getStoredUser, setSession } from "./api.js";

const emptyFood = { name: "", description: "", price: "", category: "", image: "" };
const seedFoods = [
  {
    _id: "demo-1",
    name: "Margherita Pizza",
    description: "Stone-baked pizza with fresh mozzarella, basil and tomato sauce.",
    price: 299,
    category: "Pizza",
    image: "https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?auto=format&fit=crop&w=900&q=80"
  },
  {
    _id: "demo-2",
    name: "Paneer Tikka Bowl",
    description: "Smoky paneer, saffron rice, salad crunch and mint yoghurt.",
    price: 249,
    category: "Indian",
    image: "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=900&q=80"
  },
  {
    _id: "demo-3",
    name: "Classic Veg Burger",
    description: "Crispy vegetable patty with cheddar, lettuce and house sauce.",
    price: 179,
    category: "Burger",
    image: "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=80"
  }
];

function currency(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem("food_cart")) || [];
  } catch {
    return [];
  }
}

export default function App() {
  const [user, setUser] = useState(getStoredUser());
  const [view, setView] = useState("home");
  const [foods, setFoods] = useState([]);
  const [cart, setCart] = useState(loadCart());
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [foodForm, setFoodForm] = useState(emptyFood);
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const visibleFoods = foods.length ? foods : seedFoods;

  useEffect(() => {
    localStorage.setItem("food_cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    loadFoods();
  }, []);

  async function loadFoods() {
    setLoading(true);
    try {
      const data = await api("/foods");
      setFoods(data.foods || []);
    } catch (error) {
      setMessage("Using demo menu until the API is connected.");
    } finally {
      setLoading(false);
    }
  }

  async function submitAuth(mode, event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const payload = mode === "register" ? authForm : { email: authForm.email, password: authForm.password };
      const data = await api(`/auth/${mode}`, { method: "POST", body: JSON.stringify(payload) });
      setSession(data.token, data.user);
      setUser(data.user);
      setAuthForm({ name: "", email: "", password: "" });
      setView("home");
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    clearSession();
    setUser(null);
    setView("home");
    setMessage("Logged out successfully");
  }

  function requireLogin(nextView) {
    if (!user) {
      setMessage("Please login first.");
      setView("login");
      return;
    }

    setView(nextView);
  }

  async function submitFood(event) {
    event.preventDefault();
    setMessage("");

    try {
      const endpoint = editingId ? `/foods/${editingId}` : "/foods";
      const method = editingId ? "PUT" : "POST";
      const data = await api(endpoint, { method, body: JSON.stringify(foodForm) });
      setMessage(data.message);
      setFoodForm(emptyFood);
      setEditingId("");
      await loadFoods();
      setView("menu");
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function deleteFood(id) {
    if (id.startsWith("demo-")) {
      setMessage("Demo items cannot be deleted. Add your own item after logging in.");
      return;
    }

    try {
      const data = await api(`/foods/${id}`, { method: "DELETE" });
      setMessage(data.message);
      await loadFoods();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function editFood(food) {
    if (food._id.startsWith("demo-")) {
      setMessage("Demo items are read-only. Add a new item to test editing.");
      return;
    }

    setEditingId(food._id);
    setFoodForm({
      name: food.name,
      description: food.description,
      price: String(food.price),
      category: food.category,
      image: food.image
    });
    requireLogin("add");
  }

  function addToCart(food) {
    setCart((items) => {
      const existing = items.find((item) => item._id === food._id);
      if (existing) {
        return items.map((item) => item._id === food._id ? { ...item, quantity: item.quantity + 1 } : item);
      }

      return [...items, { ...food, quantity: 1 }];
    });
    setMessage(`${food.name} added to cart`);
  }

  function changeQuantity(id, delta) {
    setCart((items) => items
      .map((item) => item._id === id ? { ...item, quantity: item.quantity + delta } : item)
      .filter((item) => item.quantity > 0));
  }

  const page = useMemo(() => {
    if (view === "login") return <Auth title="Login" mode="login" form={authForm} setForm={setAuthForm} onSubmit={submitAuth} loading={loading} />;
    if (view === "register") return <Auth title="Create account" mode="register" form={authForm} setForm={setAuthForm} onSubmit={submitAuth} loading={loading} />;
    if (view === "menu") return <Menu foods={visibleFoods} addToCart={addToCart} editFood={editFood} deleteFood={deleteFood} user={user} />;
    if (view === "add") return <FoodForm foodForm={foodForm} setFoodForm={setFoodForm} onSubmit={submitFood} editing={Boolean(editingId)} />;
    if (view === "cart") return <Cart items={cart} total={totalPrice} changeQuantity={changeQuantity} remove={(id) => setCart(cart.filter((item) => item._id !== id))} clear={() => setCart([])} />;
    return <HomePage setView={setView} requireLogin={requireLogin} featured={visibleFoods.slice(0, 3)} addToCart={addToCart} />;
  }, [view, authForm, foodForm, editingId, visibleFoods, cart, totalPrice, loading, user]);

  return (
    <main>
      <nav className="navbar">
        <button className="brand" onClick={() => setView("home")}><ChefHat size={28} /> QuickBite</button>
        <div className="nav-links">
          <button onClick={() => setView("home")}><Home size={18} /> Home</button>
          <button onClick={() => setView("menu")}><Utensils size={18} /> Menu</button>
          <button onClick={() => requireLogin("add")}><CirclePlus size={18} /> Add Food</button>
          <button onClick={() => setView("cart")}><ShoppingCart size={18} /> Cart <span>{totalItems}</span></button>
          {user ? (
            <>
              <strong>Hi, {user.name}</strong>
              <button onClick={logout}><LogOut size={18} /> Logout</button>
            </>
          ) : (
            <>
              <button onClick={() => setView("login")}><LogIn size={18} /> Login</button>
              <button className="register" onClick={() => setView("register")}>Register</button>
            </>
          )}
        </div>
      </nav>

      {message && <p className="notice">{message}</p>}
      {loading && <p className="notice muted">Loading fresh menu data...</p>}
      {page}
    </main>
  );
}

function HomePage({ setView, requireLogin, featured, addToCart }) {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Food Delivery Web Application</p>
          <h1>Fresh meals, smooth ordering, and menu control in one MERN app.</h1>
          <p>Browse chef-picked dishes, manage food records securely, and keep a persistent cart ready for checkout workflows.</p>
          <div className="hero-actions">
            <button className="primary" onClick={() => setView("menu")}>View Menu</button>
            <button className="secondary" onClick={() => requireLogin("add")}>Add Food</button>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="section-title">
          <p className="eyebrow">Popular now</p>
          <h2>Featured dishes</h2>
        </div>
        <div className="food-grid">
          {featured.map((food) => <FoodCard key={food._id} food={food} addToCart={addToCart} compact />)}
        </div>
      </section>
    </>
  );
}

function Auth({ title, mode, form, setForm, onSubmit, loading }) {
  return (
    <section className="auth-shell">
      <form className="panel form-panel" onSubmit={(event) => onSubmit(mode, event)}>
        <p className="eyebrow">Secure access</p>
        <h1>{title}</h1>
        {mode === "register" && (
          <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
        )}
        <label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
        <label>Password<input type="password" minLength="6" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>
        <button className="primary" disabled={loading}>{loading ? "Please wait..." : title}</button>
      </form>
    </section>
  );
}

function Menu({ foods, addToCart, editFood, deleteFood, user }) {
  return (
    <section className="section">
      <div className="section-title">
        <p className="eyebrow">Menu</p>
        <h1>Explore food items</h1>
      </div>
      <div className="food-grid">
        {foods.map((food) => (
          <FoodCard key={food._id} food={food} addToCart={addToCart} editFood={editFood} deleteFood={deleteFood} user={user} />
        ))}
      </div>
    </section>
  );
}

function FoodCard({ food, addToCart, editFood, deleteFood, user, compact = false }) {
  return (
    <article className="food-card">
      <img src={food.image} alt={food.name} />
      <div className="food-body">
        <span className="category">{food.category}</span>
        <h3>{food.name}</h3>
        <p>{food.description}</p>
        <div className="card-footer">
          <strong>{currency(food.price)}</strong>
          <button className="green" onClick={() => addToCart(food)}><ShoppingCart size={17} /> Add</button>
        </div>
        {!compact && user && (
          <div className="admin-actions">
            <button className="blue" onClick={() => editFood(food)}><Edit3 size={16} /> Edit</button>
            <button className="red" onClick={() => deleteFood(food._id)}><Trash2 size={16} /> Delete</button>
          </div>
        )}
      </div>
    </article>
  );
}

function FoodForm({ foodForm, setFoodForm, onSubmit, editing }) {
  return (
    <section className="auth-shell">
      <form className="panel form-panel large" onSubmit={onSubmit}>
        <p className="eyebrow">Protected page</p>
        <h1>{editing ? "Edit food item" : "Add food item"}</h1>
        <label>Food Name<input value={foodForm.name} onChange={(event) => setFoodForm({ ...foodForm, name: event.target.value })} required /></label>
        <label>Description<textarea value={foodForm.description} onChange={(event) => setFoodForm({ ...foodForm, description: event.target.value })} required /></label>
        <div className="form-row">
          <label>Price<input type="number" min="0" value={foodForm.price} onChange={(event) => setFoodForm({ ...foodForm, price: event.target.value })} required /></label>
          <label>Category<input value={foodForm.category} onChange={(event) => setFoodForm({ ...foodForm, category: event.target.value })} required /></label>
        </div>
        <label>Image URL<input type="url" value={foodForm.image} onChange={(event) => setFoodForm({ ...foodForm, image: event.target.value })} required /></label>
        <button className="primary">{editing ? "Update food" : "Add food"}</button>
      </form>
    </section>
  );
}

function Cart({ items, total, changeQuantity, remove, clear }) {
  return (
    <section className="section cart-section">
      <div className="section-title">
        <p className="eyebrow">Cart</p>
        <h1>Your order</h1>
      </div>
      <div className="cart-layout">
        <div className="cart-list">
          {items.map((item) => (
            <article className="cart-item" key={item._id}>
              <img src={item.image} alt={item.name} />
              <div>
                <h3>{item.name}</h3>
                <p>{currency(item.price)}</p>
              </div>
              <div className="quantity">
                <button onClick={() => changeQuantity(item._id, -1)}><Minus size={16} /></button>
                <strong>{item.quantity}</strong>
                <button onClick={() => changeQuantity(item._id, 1)}><CirclePlus size={16} /></button>
              </div>
              <button className="red icon" onClick={() => remove(item._id)}><Trash2 size={16} /></button>
            </article>
          ))}
          {!items.length && <p className="empty">Your cart is empty.</p>}
        </div>
        <aside className="panel summary">
          <BadgeIndianRupee size={28} />
          <span>Total Price</span>
          <strong>{currency(total)}</strong>
          <button className="red" onClick={clear} disabled={!items.length}>Clear Cart</button>
        </aside>
      </div>
    </section>
  );
}
